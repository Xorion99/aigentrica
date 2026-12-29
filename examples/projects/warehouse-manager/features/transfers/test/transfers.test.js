const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { after, before, beforeEach, test } = require("node:test");
const { installDb, newState, startApi, users } = require("./helpers");
const { monthlySummary } = require("../server/rules");

let api;
let state;

before(async () => {
  api = await startApi();
});
after(() => api.close());
beforeEach(() => {
  state = newState();
  installDb(state);
});

const create = (body, key = randomUUID()) => api.call("warehouse", "POST", "/", { from: "BO", to: "PR", ...body }, { "idempotency-key": key });
const dispatch = (id) => api.call("warehouse", "POST", `/${id}/dispatch`);
const receive = (id, lines) => api.call("warehouse", "POST", `/${id}/receive`, { lines });
const recount = (id, lines) => api.call("warehouse", "POST", `/${id}/recount`, { lines });
const change = (id, lines) => api.call("warehouse", "PUT", `/${id}/lines`, { lines });
const read = async (id) => (await api.call("admin", "GET", `/${id}`)).body;
const approve = (id, version) => api.call("admin", "POST", `/${id}/approve`, { version });
const check = async () => (await api.call("admin", "GET", "/check")).body;
const pieces = (code, productId) => state.warehouseStock.find((r) => r.warehouse_code === code && r.product_id === productId)?.quantity ?? 0;
const companyStock = (productId) => state.products.find((p) => p.id === productId).stock;

async function draft(lines) {
  const { status, body } = await create({ lines });
  assert.equal(status, 201);
  return body.id;
}

test("R1 · a shop gets 403 on every route", async () => {
  const routes = [
    ["GET", "/"], ["GET", "/summary?month=2026-11"], ["GET", "/check"], ["GET", "/1"],
    ["POST", "/"], ["PUT", "/1/lines"], ["POST", "/1/approve"],
    ["POST", "/1/dispatch"], ["POST", "/1/receive"], ["POST", "/1/recount"], ["POST", "/1/cancel"],
  ];
  for (const [method, url] of routes) {
    const { status } = await api.call("shop", method, url);
    assert.equal(status, 403, `${method} ${url}`);
  }
});

test("R1, R9 · a warehouse operator cannot approve", async () => {
  const id = await draft([{ productId: 3, quantity: 250 }]);
  assert.equal((await api.call("warehouse", "POST", `/${id}/approve`)).status, 403);
  assert.equal(state.transfers[0].approved_by, null);
});

test("R3 · a new transfer is a draft and moves nothing", async () => {
  await draft([{ productId: 1, quantity: 48 }, { productId: 2, quantity: 20 }]);
  assert.equal(state.transfers[0].status, "draft");
  assert.equal(state.lines.length, 2);
  assert.deepEqual([pieces("BO", 1), pieces("BO", 2)], [300, 80]);
});

test("R3 · invalid drafts are refused", async () => {
  const line = { productId: 1, quantity: 10 };
  const invalid = [
    { to: "BO", lines: [line] },
    { lines: [] },
    { lines: Array.from({ length: 101 }, (_, i) => ({ productId: i + 1, quantity: 1 })) },
    { lines: [{ productId: 1, quantity: 2.5 }] },
    { lines: [{ productId: 1, quantity: 0 }] },
    { lines: [line, line] },
  ];
  for (const body of invalid) assert.equal((await create(body)).status, 400);
  assert.equal(state.transfers.length, 0);
});

test("R3 · the lines of a draft can be changed", async () => {
  const id = await draft([{ productId: 1, quantity: 10 }]);
  assert.equal((await change(id, [{ productId: 1, quantity: 20 }, { productId: 2, quantity: 5 }])).status, 200);
  assert.deepEqual(state.lines.map((l) => [l.product_id, l.quantity]), [[1, 20], [2, 5]]);
});

test("R3 · after the dispatch the lines stay as they are", async () => {
  const id = await draft([{ productId: 1, quantity: 10 }]);
  await dispatch(id);
  assert.equal((await change(id, [{ productId: 1, quantity: 20 }])).status, 409);
  assert.deepEqual(state.lines.map((l) => [l.product_id, l.quantity]), [[1, 10]]);
});

test("R4 · the same request sent again gives the same transfer", async () => {
  const key = randomUUID();
  const lines = [{ productId: 1, quantity: 48 }];
  const first = await create({ lines }, key);
  const second = await create({ lines }, key);
  assert.equal(first.status, 201);
  assert.equal(second.status, 200);
  assert.equal(second.body.id, first.body.id);
  assert.equal(state.transfers.length, 1);
});

test("R4 · the same request sent again while the first one is being processed gives the same transfer", async () => {
  const key = randomUUID();
  const lines = [{ productId: 1, quantity: 48 }];
  const answers = await Promise.all([create({ lines }, key), create({ lines }, key), create({ lines }, key)]);
  assert.deepEqual(answers.map((a) => a.status).sort(), [200, 200, 201]);
  assert.equal(new Set(answers.map((a) => a.body.id)).size, 1);
  assert.equal(state.transfers.length, 1);
});

test("R4 · another key gives another transfer", async () => {
  const lines = [{ productId: 1, quantity: 48 }];
  const first = await create({ lines });
  const second = await create({ lines });
  assert.deepEqual([first.status, second.status], [201, 201]);
  assert.notEqual(second.body.id, first.body.id);
});

test("R2, R5 · the dispatch takes the pieces from the departure warehouse only", async () => {
  const id = await draft([{ productId: 1, quantity: 48 }]);
  assert.equal((await dispatch(id)).status, 200);
  assert.deepEqual([pieces("BO", 1), pieces("MO", 1), pieces("PR", 1)], [252, 120, 0]);
  assert.equal(companyStock(1), 420);
});

test("R5 · if one line cannot leave, nothing leaves", async () => {
  const id = await draft([{ productId: 1, quantity: 48 }, { productId: 2, quantity: 81 }]);
  assert.equal((await dispatch(id)).status, 409);
  assert.equal(state.transfers[0].status, "draft");
  assert.deepEqual([pieces("BO", 1), pieces("BO", 2)], [300, 80]);
});

test("R6 · a dispatch can reach the minimum, not go below it", async () => {
  const below = await draft([{ productId: 1, quantity: 241 }]);
  assert.equal((await dispatch(below)).status, 409);
  const exact = await draft([{ productId: 1, quantity: 240 }]);
  assert.equal((await dispatch(exact)).status, 200);
  assert.equal(pieces("BO", 1), 60);
});

test("R6 · a product without a minimum can go down to zero", async () => {
  const id = await draft([{ productId: 2, quantity: 80 }]);
  assert.equal((await dispatch(id)).status, 200);
  assert.equal(pieces("BO", 2), 0);
});

test("R7 · all the pieces arrive", async () => {
  const id = await draft([{ productId: 1, quantity: 48 }, { productId: 2, quantity: 20 }]);
  await dispatch(id);
  assert.equal((await receive(id, [{ productId: 1, received: 48 }, { productId: 2, received: 20 }])).status, 200);
  assert.deepEqual([pieces("PR", 1), pieces("PR", 2)], [48, 60]);
  assert.deepEqual(state.lines.map((l) => l.missing), [0, 0]);
});

test("R2, R7 · missing pieces are written on the line and leave the company stock as it is", async () => {
  const id = await draft([{ productId: 1, quantity: 48 }]);
  await dispatch(id);
  assert.equal((await receive(id, [{ productId: 1, received: 45 }])).status, 200);
  assert.equal(pieces("PR", 1), 45);
  assert.equal(state.lines[0].missing, 3);
  assert.equal(companyStock(1), 420);
});

test("R7 · a count over the dispatched pieces, or without a line, is refused", async () => {
  const id = await draft([{ productId: 1, quantity: 48 }]);
  await dispatch(id);
  assert.equal((await receive(id, [{ productId: 1, received: 49 }])).status, 400);
  assert.equal((await receive(id, [])).status, 400);
  assert.equal(state.transfers[0].status, "dispatched");
  assert.equal(pieces("PR", 1), 0);
});

test("R8 · no step out of order, and none twice", async () => {
  const id = await draft([{ productId: 1, quantity: 48 }]);
  const count = [{ productId: 1, received: 48 }];
  assert.equal((await receive(id, count)).status, 409);
  assert.equal((await dispatch(id)).status, 200);
  assert.equal((await dispatch(id)).status, 409);
  assert.equal((await receive(id, count)).status, 200);
  assert.equal((await receive(id, count)).status, 409);
  assert.deepEqual([pieces("BO", 1), pieces("PR", 1)], [252, 48]);
});

test("R8 · only a draft can be cancelled", async () => {
  const cancelled = await draft([{ productId: 1, quantity: 48 }]);
  assert.equal((await api.call("warehouse", "POST", `/${cancelled}/cancel`)).status, 200);
  assert.equal((await dispatch(cancelled)).status, 409);
  const left = await draft([{ productId: 1, quantity: 48 }]);
  await dispatch(left);
  assert.equal((await api.call("warehouse", "POST", `/${left}/cancel`)).status, 409);
  await receive(left, [{ productId: 1, received: 48 }]);
  assert.equal((await api.call("warehouse", "POST", `/${left}/cancel`)).status, 409);
});

test("R9 · over 5,000 euros it takes the approval of an admin", async () => {
  for (const quantity of [250, 400]) { // 7,500 and 12,000 euros
    installDb((state = newState()));
    const id = await draft([{ productId: 3, quantity }]);
    assert.equal((await dispatch(id)).status, 409);
    assert.equal(pieces("BO", 3), 500);
    assert.equal((await approve(id, 1)).status, 200);
    assert.equal((await dispatch(id)).status, 200);
    assert.equal(pieces("BO", 3), 500 - quantity);
  }
});

test("R9 · up to 5,000 euros it leaves without approval", async () => {
  const lines = [[{ productId: 1, quantity: 200 }], [{ productId: 3, quantity: 160 }], [{ productId: 4, quantity: 100 }]]; // 180, 4,800 and 5,000 euros
  for (const l of lines) assert.equal((await dispatch(await draft(l))).status, 200);
});

test("R9 · if the lines change, it takes a new approval", async () => {
  const id = await draft([{ productId: 3, quantity: 250 }]);
  assert.equal((await approve(id, (await read(id)).version)).status, 200);
  assert.equal((await change(id, [{ productId: 3, quantity: 390 }])).status, 200);
  assert.equal((await dispatch(id)).status, 409);
  assert.equal((await approve(id, 1)).status, 409); // the lines on the screen of the admin are the old ones
  assert.equal((await approve(id, (await read(id)).version)).status, 200);
  assert.equal((await dispatch(id)).status, 200);
});

test("R10 · the list and the single transfer carry the day of arrival", async () => {
  const id = await draft([{ productId: 1, quantity: 48 }]);
  assert.equal((await read(id)).expected_on, null);
  const { expectedOn } = (await dispatch(id)).body;
  assert.match(expectedOn, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal((await read(id)).expected_on, expectedOn);
  assert.equal((await api.call("warehouse", "GET", "/")).body[0].expected_on, expectedOn);
});

const [, ...sheet] = fs.readFileSync(path.join(__dirname, "fixtures/transfers-2026-11.csv"), "utf8").trim().split("\n");
const november = sheet.map((row) => {
  const [id, from_code, to_code, kind, status, , received_at, dispatched, missing] = row.split(",");
  return { id: Number(id), from_code, to_code, kind, status, received_at: received_at ? new Date(received_at) : null, dispatched: Number(dispatched), missing: Number(missing) };
});

test("R11 · transfers and pieces of November, route by route", () => {
  const summary = monthlySummary(november, "2026-11");
  const totals = Object.fromEntries(Object.entries(summary).map(([route, r]) => [route, [r.transfers, r.dispatched, r.missing]]));
  assert.deepEqual(totals, {
    "BO-MO": [60, 11888, 55],
    "BO-PR": [58, 12188, 309],
    "MO-BO": [28, 2652, 27],
    "PR-BO": [28, 2536, 18],
  });
});

test("R11 · loss rate of November and stock count, route by route", () => {
  const summary = monthlySummary(november, "2026-11");
  const rates = Object.fromEntries(Object.entries(summary).map(([route, r]) => [route, [r.lossRate, r.inventory]]));
  assert.deepEqual(rates, {
    "BO-MO": [0.5, false],
    "BO-PR": [2.5, true],
    "MO-BO": [1, false],
    "PR-BO": [0.7, false],
  });
});

test("R12 · every status is in the history, with the user", async () => {
  const id = await draft([{ productId: 1, quantity: 48 }]);
  await dispatch(id);
  await api.call("admin", "POST", `/${id}/receive`, { lines: [{ productId: 1, received: 48 }] });
  const other = await draft([{ productId: 1, quantity: 10 }]);
  await api.call("warehouse", "POST", `/${other}/cancel`);
  assert.deepEqual(state.events.map((e) => [e.transfer_id, e.status, e.user_id]), [
    [id, "draft", users.warehouse.id],
    [id, "dispatched", users.warehouse.id],
    [id, "received", users.admin.id],
    [other, "draft", users.warehouse.id],
    [other, "cancelled", users.warehouse.id],
  ]);
});

test("R12, R13 · a count made again takes the place of the earlier one", async () => {
  const id = await draft([{ productId: 1, quantity: 48 }, { productId: 2, quantity: 20 }]);
  await dispatch(id);
  assert.equal((await recount(id, [{ productId: 1, received: 48 }, { productId: 2, received: 20 }])).status, 409);
  await receive(id, [{ productId: 1, received: 40 }, { productId: 2, received: 20 }]);
  assert.equal((await recount(id, [{ productId: 1, received: 47 }, { productId: 2, received: 19 }])).status, 200);
  assert.deepEqual([pieces("PR", 1), pieces("PR", 2)], [47, 59]);
  assert.deepEqual(state.lines.map((l) => l.missing), [1, 1]);
  assert.equal(state.transfers[0].status, "received");
  assert.deepEqual(state.events.map((e) => e.status), ["draft", "dispatched", "received", "received"]);
});

test("R13 · a count made again cannot take away pieces that have already left", async () => {
  const id = await draft([{ productId: 1, quantity: 48 }]);
  await dispatch(id);
  await receive(id, [{ productId: 1, received: 48 }]);
  state.warehouseStock.find((r) => r.warehouse_code === "PR" && r.product_id === 1).quantity = 5;
  assert.equal((await recount(id, [{ productId: 1, received: 40 }])).status, 409);
  assert.equal(pieces("PR", 1), 5);
  assert.equal(state.lines[0].missing, 0);
});

test("R14 · the pieces add up before, during and after a transfer", async () => {
  const id = await draft([{ productId: 1, quantity: 48 }, { productId: 2, quantity: 20 }]);
  assert.deepEqual(await check(), []);
  await dispatch(id);
  assert.deepEqual(await check(), []);
  await receive(id, [{ productId: 1, received: 48 }, { productId: 2, received: 20 }]);
  assert.deepEqual(await check(), []);
});

test("R14 · pieces gone, or there twice, are in the list", async () => {
  state.warehouseStock.find((r) => r.warehouse_code === "MO" && r.product_id === 1).quantity -= 2;
  state.warehouseStock.find((r) => r.warehouse_code === "PR" && r.product_id === 2).quantity += 5;
  assert.deepEqual((await check()).map((p) => [p.id, p.stock, p.in_warehouses]), [[1, 420, 418], [2, 120, 125]]);
});
