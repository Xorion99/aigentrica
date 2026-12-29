const assert = require("node:assert/strict");
const { once } = require("node:events");
const { mock } = require("node:test");
const express = require("express");
const db = require("../../../server/db");

const users = {
  shop: { id: 1, role: "shop", customer_id: 12 },
  warehouse: { id: 2, role: "warehouse", customer_id: null },
  admin: { id: 3, role: "admin", customer_id: null },
};

// The same rows as the migration.
const warehouses = {
  BO: { code: "BO", open_saturday: true },
  MO: { code: "MO", open_saturday: true },
  PR: { code: "PR", open_saturday: false },
};

const newState = () => ({
  products: [
    { id: 1, price: 0.9, stock: 420 },
    { id: 2, price: 5, stock: 120 },
    { id: 3, price: 30, stock: 500 },
    { id: 4, price: 50, stock: 400 },
  ],
  warehouseStock: [
    { warehouse_code: "BO", product_id: 1, quantity: 300, min_quantity: 60 },
    { warehouse_code: "MO", product_id: 1, quantity: 120, min_quantity: 20 },
    { warehouse_code: "BO", product_id: 2, quantity: 80, min_quantity: null },
    { warehouse_code: "PR", product_id: 2, quantity: 40, min_quantity: 10 },
    { warehouse_code: "BO", product_id: 3, quantity: 500, min_quantity: 100 },
    { warehouse_code: "BO", product_id: 4, quantity: 400, min_quantity: 50 },
  ],
  transfers: [],
  lines: [],
  events: [],
});

const stockRow = (state, code, productId) => state.warehouseStock.find((r) => r.warehouse_code === code && r.product_id === productId);
const linesOf = (state, id) => state.lines.filter((l) => l.transfer_id === Number(id)).sort((a, b) => a.product_id - b.product_id);
const travelling = (state, productId) => state.lines
  .filter((l) => l.product_id === productId && state.transfers.some((t) => t.id === l.transfer_id && t.status === "dispatched"))
  .reduce((sum, l) => sum + l.quantity, 0);
const inWarehouses = (state, productId) => state.warehouseStock.filter((r) => r.product_id === productId).reduce((sum, r) => sum + r.quantity, 0);
const change = (state, id, fields) => void Object.assign(state.transfers.find((t) => t.id === id), fields);

// Start of the statement -> what it does to the state and the rows it returns.
const handlers = [
  ["SELECT id, from_code, to_code, kind, status, expected_on", (s) => [...s.transfers].reverse()],
  ["SELECT id FROM transfers WHERE idempotency_key", (s, [key]) => s.transfers.filter((t) => t.idempotency_key === key)],
  ["SELECT * FROM transfers WHERE id", (s, [id]) => s.transfers.filter((t) => t.id === Number(id))],
  ["SELECT product_id, quantity, missing FROM transfer_lines", (s, [id]) => linesOf(s, id)],
  ["SELECT code, open_saturday FROM warehouses", (s, codes) => codes.map((c) => warehouses[c])],
  ["SELECT p.id, p.sku, p.name, p.stock", (s) => s.products
    .map(({ id, stock }) => ({ id, stock, in_warehouses: inWarehouses(s, id), travelling: travelling(s, id) }))
    .filter((p) => p.stock !== p.in_warehouses + p.travelling)],
  ["SELECT sum(l.quantity * p.price)", (s, [id]) => {
    const value = linesOf(s, id).reduce((sum, l) => sum + l.quantity * s.products.find((p) => p.id === l.product_id).price, 0);
    return [{ value: value.toFixed(2) }]; // numeric: a string, as pg gives it
  }],
  ["INSERT INTO transfers", (s, [key, from, to, kind]) => {
    const row = { id: s.transfers.length + 1, idempotency_key: key, from_code: from, to_code: to, kind, status: "draft", version: 1, approved_by: null, expected_on: null };
    s.transfers.push(row);
    return [{ id: row.id }];
  }],
  ["INSERT INTO transfer_lines", (s, [id, product, quantity]) => void s.lines.push({ transfer_id: id, product_id: product, quantity, missing: null })],
  ["DELETE FROM transfer_lines", (s, [id]) => void (s.lines = s.lines.filter((l) => l.transfer_id !== id))],
  ["INSERT INTO transfer_events", (s, [id, status, user]) => void s.events.push({ transfer_id: id, status, user_id: user })],
  ["UPDATE warehouse_stock SET quantity = quantity - $3", (s, [code, product, pieces]) => {
    const row = stockRow(s, code, product);
    if (!row || !(row.quantity - pieces >= row.min_quantity)) return [];
    row.quantity -= pieces;
    return [{ quantity: row.quantity }];
  }],
  ["UPDATE warehouse_stock SET quantity = quantity + $3", (s, [code, product, difference]) => {
    const row = stockRow(s, code, product);
    if (!row || row.quantity + difference < 0) return [];
    row.quantity += difference;
    return [{ quantity: row.quantity }];
  }],
  ["INSERT INTO warehouse_stock", (s, [code, product, pieces]) => {
    const row = stockRow(s, code, product);
    if (row) row.quantity += pieces;
    else s.warehouseStock.push({ warehouse_code: code, product_id: product, quantity: pieces, min_quantity: null });
  }],
  ["UPDATE transfer_lines SET missing", (s, [missing, id, product]) => void (linesOf(s, id).find((l) => l.product_id === product).missing = missing)],
  ["UPDATE transfers SET version", (s, [id]) => change(s, id, { version: s.transfers.find((t) => t.id === id).version + 1, approved_by: null })],
  ["UPDATE transfers SET approved_by", (s, [user, id]) => change(s, id, { approved_by: user })],
  ["UPDATE transfers SET status = 'dispatched'", (s, [arrival, id]) => change(s, id, { status: "dispatched", expected_on: arrival })],
  ["UPDATE transfers SET status = 'received'", (s, [id]) => change(s, id, { status: "received" })],
  ["UPDATE transfers SET status = 'cancelled'", (s, [id]) => change(s, id, { status: "cancelled" })],
];

// In-memory database behind server/db.js. BEGIN takes a copy of the state, ROLLBACK puts it back.
function installDb(state) {
  let saved;
  const connection = {
    async query(sql, params = []) {
      const statement = sql.replace(/\s+/g, " ").trim();
      if (statement === "BEGIN") saved = structuredClone(state);
      if (statement === "ROLLBACK") Object.assign(state, saved);
      if (["BEGIN", "COMMIT", "ROLLBACK"].includes(statement)) return { rows: [] };
      const handler = handlers.find(([start]) => statement.startsWith(start));
      if (!handler) throw new Error(`statement not simulated: ${statement}`);
      return { rows: handler[1](state, params) ?? [] };
    },
    release() {},
  };
  mock.restoreAll();
  mock.method(db, "query", connection.query);
  mock.method(db.pool, "connect", async () => connection);
}

// The routes on a free port, with the user of the test in place of requireUser.
async function startApi() {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = users[req.get("x-test-user")];
    next();
  });
  app.use("/api/transfers", require("../server/transfers"));
  app.use((err, req, res, next) => res.status(500).json({ error: err.message }));
  const server = app.listen(0);
  await once(server, "listening");
  const base = `http://localhost:${server.address().port}/api/transfers`;

  async function call(user, method, url, body, headers = {}) {
    const res = await fetch(base + url, {
      method,
      headers: { "content-type": "application/json", "x-test-user": user, ...headers },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  }
  const close = () => {
    server.closeAllConnections();
    server.close();
  };
  return { call, close };
}

module.exports = { installDb, newState, startApi, users, warehouses };
