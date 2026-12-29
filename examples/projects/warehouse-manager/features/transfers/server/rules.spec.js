const assert = require("node:assert/strict");
const { test } = require("node:test");
const { warehouses } = require("../test/helpers");
const { expectedArrival } = require("./rules");

const arrival = (at, from, to) => expectedArrival(new Date(at), { from: warehouses[from], to: warehouses[to] });

test("R10 · 14:00 in Italy is the cut-off, in winter", () => {
  assert.equal(arrival("2026-12-02T12:59:00Z", "BO", "MO"), "2026-12-03"); // Wednesday, 13:59
  assert.equal(arrival("2026-12-02T13:00:00Z", "BO", "MO"), "2026-12-04"); // Wednesday, 14:00
});

test("R10 · 14:00 in Italy is the cut-off, in summer", () => {
  assert.equal(arrival("2027-07-14T11:59:00Z", "PR", "BO"), "2027-07-15"); // Wednesday, 13:59
  assert.equal(arrival("2027-07-14T12:00:00Z", "PR", "BO"), "2027-07-16"); // Wednesday, 14:00
});

test("R10 · on Saturday the shuttle runs only between two open warehouses", () => {
  const friday = "2026-12-04T09:00:00Z";
  assert.equal(arrival(friday, "BO", "MO"), "2026-12-05");
  assert.equal(arrival(friday, "BO", "PR"), "2026-12-07");
  assert.equal(arrival(friday, "PR", "BO"), "2026-12-07");
});

test("R10 · the shuttle does not run on Sundays", () => {
  assert.equal(arrival("2027-01-16T09:00:00Z", "MO", "BO"), "2027-01-18"); // Saturday
});

test("R10 · the shuttle does not run on 8 December", () => {
  assert.equal(arrival("2026-12-07T09:00:00Z", "BO", "PR"), "2026-12-09"); // Monday
  assert.equal(arrival("2026-12-04T15:00:00Z", "BO", "PR"), "2026-12-09"); // Friday, after the cut-off
});

test("R10 · the shuttle does not run at Christmas", () => {
  assert.equal(arrival("2026-12-24T09:00:00Z", "BO", "MO"), "2026-12-28"); // Thursday
});

test("R10 · the shuttle does not run on Easter Monday", () => {
  assert.equal(arrival("2027-03-26T09:00:00Z", "BO", "PR"), "2027-03-30"); // Friday; Easter is on 28 March
});
