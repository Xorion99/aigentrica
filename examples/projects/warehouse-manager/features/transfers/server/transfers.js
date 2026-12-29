const express = require("express");
const db = require("../../../server/db");
const { requireRole } = require("../../../server/auth");
const { expectedArrival, monthlySummary } = require("./rules");
const { correct, putInto, takeFrom } = require("./warehouse-stock");

const router = express.Router();
const APPROVAL_LIMIT = 5000; // euros, at list price

class Refused extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Express 4 does not catch the errors of the async handlers.
const handle = (work) => async (req, res, next) => {
  try {
    await work(req, res);
  } catch (err) {
    if (err instanceof Refused) return res.status(err.status).json({ error: err.message });
    next(err);
  }
};

async function inTransaction(work) {
  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// The row stays locked until the end of the transaction: two requests cannot change the same transfer.
async function lockTransfer(client, id, status) {
  const { rows } = await client.query("SELECT * FROM transfers WHERE id = $1 FOR UPDATE", [id]);
  if (!rows[0]) throw new Refused(404, "transfer not found");
  if (rows[0].status !== status) throw new Refused(409, `the transfer is ${rows[0].status}`);
  return rows[0];
}

async function linesOf(client, id) {
  const { rows } = await client.query("SELECT product_id, quantity, missing FROM transfer_lines WHERE transfer_id = $1 ORDER BY product_id", [id]);
  return rows;
}

async function insertLines(client, id, lines) {
  for (const l of lines) {
    await client.query("INSERT INTO transfer_lines (transfer_id, product_id, quantity) VALUES ($1, $2, $3)", [id, l.productId, l.quantity]);
  }
}

const logEvent = (client, id, status, user) =>
  client.query("INSERT INTO transfer_events (transfer_id, status, user_id) VALUES ($1, $2, $3)", [id, status, user.id]);

// The pieces counted for every line: as many as dispatched or fewer.
function countOf(lines, body) {
  const counted = new Map((Array.isArray(body.lines) ? body.lines : []).map((l) => [l?.productId, l?.received]));
  return lines.map((line) => {
    const pieces = counted.get(line.product_id);
    if (!Number.isInteger(pieces) || pieces < 0 || pieces > line.quantity) throw new Refused(400, `invalid count for product ${line.product_id}`);
    return { ...line, pieces };
  });
}

function checkLines(lines) {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 100) throw new Refused(400, "invalid lines");
  const products = new Set();
  for (const l of lines) {
    if (!Number.isInteger(l?.productId) || !Number.isInteger(l.quantity) || l.quantity <= 0) throw new Refused(400, "invalid line");
    if (products.has(l.productId)) throw new Refused(400, `product ${l.productId} is there twice`);
    products.add(l.productId);
  }
}

router.use(requireRole("warehouse", "admin"));
router.param("id", (req, res, next, id) => (/^\d{1,9}$/.test(id) ? next() : res.status(404).json({ error: "transfer not found" })));

router.get("/", handle(async (req, res) => {
  const { rows } = await db.query("SELECT id, from_code, to_code, kind, status, expected_on, created_at FROM transfers ORDER BY id DESC LIMIT 200");
  res.json(rows);
}));

router.get("/summary", handle(async (req, res) => {
  const month = String(req.query.month);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Refused(400, "invalid month");
  // One day more on each side: monthlySummary cuts the month in Italian time.
  const { rows } = await db.query(
    `SELECT t.id, t.from_code, t.to_code, t.kind, t.status, e.created_at AS received_at,
            sum(l.quantity)::int AS dispatched, sum(l.missing)::int AS missing
       FROM transfers t
       JOIN transfer_events e ON e.transfer_id = t.id AND e.status = 'received'
       JOIN transfer_lines l ON l.transfer_id = t.id
      WHERE t.status = 'received' AND e.created_at >= $1::date - 1 AND e.created_at < $1::date + 32
      GROUP BY t.id, e.created_at`,
    [`${month}-01`],
  );
  res.json(monthlySummary(rows, month));
}));

// Products whose pieces do not add up: the stock of the company against warehouses and shuttle.
router.get("/check", handle(async (req, res) => {
  const { rows } = await db.query(
    `SELECT p.id, p.sku, p.name, p.stock, coalesce(w.pieces, 0)::int AS in_warehouses, coalesce(s.pieces, 0)::int AS travelling
       FROM products p
       LEFT JOIN (SELECT product_id, sum(quantity) AS pieces FROM warehouse_stock GROUP BY product_id) w ON w.product_id = p.id
       LEFT JOIN (SELECT l.product_id, sum(l.quantity) AS pieces FROM transfer_lines l JOIN transfers t ON t.id = l.transfer_id
                   WHERE t.status = 'dispatched' GROUP BY l.product_id) s ON s.product_id = p.id
      WHERE p.stock <> coalesce(w.pieces, 0) + coalesce(s.pieces, 0)
      ORDER BY p.id`,
  );
  res.json(rows);
}));

router.get("/:id", handle(async (req, res) => {
  const { rows } = await db.query("SELECT * FROM transfers WHERE id = $1", [req.params.id]);
  if (!rows[0]) throw new Refused(404, "transfer not found");
  res.json({ ...rows[0], lines: await linesOf(db, req.params.id) });
}));

const running = new Map(); // key -> creation still being processed

async function createOnce(key, { from, to, kind, lines }, user) {
  const { rows: existing } = await db.query("SELECT id FROM transfers WHERE idempotency_key = $1", [key]);
  if (existing[0]) return { id: existing[0].id, created: false };
  return inTransaction(async (client) => {
    const { rows } = await client.query(
      "INSERT INTO transfers (idempotency_key, from_code, to_code, kind) VALUES ($1, $2, $3, $4) RETURNING id",
      [key, from, to, kind],
    );
    await insertLines(client, rows[0].id, lines);
    await logEvent(client, rows[0].id, "draft", user);
    return { id: rows[0].id, created: true };
  });
}

router.post("/", handle(async (req, res) => {
  const { from, to, kind = "goods", lines } = req.body;
  const key = req.get("idempotency-key");
  if (!key) throw new Refused(400, "Idempotency-Key is missing");
  if (!from || !to || from === to || !["goods", "empties"].includes(kind)) throw new Refused(400, "invalid transfer");
  checkLines(lines);

  // The scanner sends the request again while the first one is still being processed: the second waits for the first.
  const first = !running.has(key);
  if (first) running.set(key, createOnce(key, { from, to, kind, lines }, req.user).finally(() => running.delete(key)));
  const { id, created } = await running.get(key);
  res.status(first && created ? 201 : 200).json({ id });
}));

router.put("/:id/lines", handle(async (req, res) => {
  checkLines(req.body.lines);
  await inTransaction(async (client) => {
    const transfer = await lockTransfer(client, req.params.id, "draft");
    await client.query("DELETE FROM transfer_lines WHERE transfer_id = $1", [transfer.id]);
    await insertLines(client, transfer.id, req.body.lines);
    await client.query("UPDATE transfers SET version = version + 1, approved_by = NULL WHERE id = $1", [transfer.id]);
  });
  res.json({ ok: true });
}));

// The body carries the version of the transfer the admin has on the screen.
router.post("/:id/approve", requireRole("admin"), handle(async (req, res) => {
  await inTransaction(async (client) => {
    const transfer = await lockTransfer(client, req.params.id, "draft");
    if (req.body.version !== transfer.version) throw new Refused(409, "the lines have changed");
    await client.query("UPDATE transfers SET approved_by = $1 WHERE id = $2", [req.user.id, transfer.id]);
  });
  res.json({ ok: true });
}));

router.post("/:id/dispatch", handle(async (req, res) => {
  const expectedOn = await inTransaction(async (client) => {
    const transfer = await lockTransfer(client, req.params.id, "draft");
    const { rows } = await client.query(
      "SELECT sum(l.quantity * p.price) AS value FROM transfer_lines l JOIN products p ON p.id = l.product_id WHERE l.transfer_id = $1",
      [transfer.id],
    );
    if (Number(rows[0].value) > APPROVAL_LIMIT && !transfer.approved_by) throw new Refused(409, "the transfer needs the approval of an admin");

    for (const line of await linesOf(client, transfer.id)) {
      const taken = await takeFrom(transfer.from_code, line.product_id, line.quantity);
      if (!taken) throw new Refused(409, `not enough pieces of product ${line.product_id} in ${transfer.from_code}`);
    }

    const { rows: warehouses } = await client.query("SELECT code, open_saturday FROM warehouses WHERE code IN ($1, $2)", [transfer.from_code, transfer.to_code]);
    const arrival = expectedArrival(new Date(), {
      from: warehouses.find((w) => w.code === transfer.from_code),
      to: warehouses.find((w) => w.code === transfer.to_code),
    });
    await client.query("UPDATE transfers SET status = 'dispatched', expected_on = $1 WHERE id = $2", [arrival, transfer.id]);
    await logEvent(client, transfer.id, "dispatched", req.user);
    return arrival;
  });
  res.json({ status: "dispatched", expectedOn });
}));

router.post("/:id/receive", handle(async (req, res) => {
  await inTransaction(async (client) => {
    const transfer = await lockTransfer(client, req.params.id, "dispatched");
    for (const line of countOf(await linesOf(client, transfer.id), req.body)) {
      await putInto(transfer.to_code, line.product_id, line.pieces);
      await client.query("UPDATE transfer_lines SET missing = $1 WHERE transfer_id = $2 AND product_id = $3", [line.quantity - line.pieces, transfer.id, line.product_id]);
    }
    await client.query("UPDATE transfers SET status = 'received' WHERE id = $1", [transfer.id]);
    await logEvent(client, transfer.id, "received", req.user);
  });
  res.json({ status: "received" });
}));

router.post("/:id/recount", handle(async (req, res) => {
  await inTransaction(async (client) => {
    const transfer = await lockTransfer(client, req.params.id, "received");
    for (const line of countOf(await linesOf(client, transfer.id), req.body)) {
      const before = line.quantity - line.missing;
      const corrected = await correct(transfer.to_code, line.product_id, line.pieces - before);
      if (!corrected) throw new Refused(409, `the pieces of product ${line.product_id} have already left ${transfer.to_code}`);
      await client.query("UPDATE transfer_lines SET missing = $1 WHERE transfer_id = $2 AND product_id = $3", [line.quantity - line.pieces, transfer.id, line.product_id]);
    }
    await logEvent(client, transfer.id, "received", req.user);
  });
  res.json({ status: "received" });
}));

router.post("/:id/cancel", handle(async (req, res) => {
  await inTransaction(async (client) => {
    const transfer = await lockTransfer(client, req.params.id, "draft");
    await client.query("UPDATE transfers SET status = 'cancelled' WHERE id = $1", [transfer.id]);
    await logEvent(client, transfer.id, "cancelled", req.user);
  });
  res.json({ status: "cancelled" });
}));

module.exports = router;
