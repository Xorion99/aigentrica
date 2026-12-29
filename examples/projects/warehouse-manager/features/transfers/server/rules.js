const DAY = 24 * 60 * 60 * 1000;
const CUT_OFF = "14:00"; // Italian time
const LOSS_LIMIT = 2; // per cent

const HOLIDAYS = new Set([ // 4 October is a national holiday again from 2026 (law 151 of 2025)
  "2026-11-01", "2026-12-08", "2026-12-25", "2026-12-26",
  "2027-01-01", "2027-01-06", "2027-04-05", "2027-04-25", "2027-05-01", "2027-06-02",
  "2027-08-15", "2027-10-04", "2027-11-01", "2027-12-08", "2027-12-25", "2027-12-26",
]);

const isoDay = (date) => date.toISOString().slice(0, 10);

// "2026-12-04 13:59", in Italy.
const italianTime = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", dateStyle: "short", timeStyle: "short" });

// The days are midnights in UTC, so that adding 24 hours always gives the next day.
function shuttleRuns(day, route) {
  if (day.getUTCDay() === 0 || HOLIDAYS.has(isoDay(day))) return false;
  if (day.getUTCDay() === 6) return route.from.open_saturday && route.to.open_saturday;
  return true;
}

// Day of arrival (YYYY-MM-DD) of the goods dispatched at a given moment. route: { from, to }, rows of warehouses.
function expectedArrival(dispatchedAt, route) {
  const [today, time] = italianTime.format(dispatchedAt).split(" ");
  let runs = time < CUT_OFF ? 1 : 2;
  let day = new Date(today);
  while (runs > 0) {
    day = new Date(day.getTime() + DAY);
    if (shuttleRuns(day, route)) runs -= 1;
  }
  return isoDay(day);
}

// "2026-11-30T23:10:00Z" is already December in Italy.
const italianMonth = (date) => italianTime.format(date).slice(0, 7);

// transfers: one row each, with the total of the dispatched and missing pieces. month: YYYY-MM.
function monthlySummary(transfers, month) {
  const routes = {};
  for (const t of transfers) {
    if (t.status !== "received" || t.kind === "empties" || italianMonth(t.received_at) !== month) continue;
    const route = (routes[`${t.from_code}-${t.to_code}`] ??= { transfers: 0, dispatched: 0, missing: 0 });
    route.transfers += 1;
    route.dispatched += t.dispatched;
    route.missing += t.missing;
  }
  for (const route of Object.values(routes)) {
    const rate = (route.missing / route.dispatched) * 100;
    route.lossRate = Math.round(rate * 10) / 10;
    route.inventory = rate > LOSS_LIMIT;
  }
  return routes;
}

module.exports = { expectedArrival, monthlySummary };
