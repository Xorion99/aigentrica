# Feature: transfers between warehouses

To review before merging it into the warehouse manager. Since October the company has three warehouses, Bologna (`BO`), Modena (`MO`) and Parma (`PR`), linked by a shuttle. Today the transfers are written on a shared sheet; this feature brings them into the manager.

- `db/007_transfers.sql`: warehouses, stock per warehouse, transfers and their history, to add to the migrations.
- `server/transfers.js`: the routes, to mount in `server/app.js` on `/api/transfers` after `requireUser`.
- `server/warehouse-stock.js`: takes the pieces from a warehouse, puts them into another, corrects a count.
- `server/rules.js`: calendar of the shuttle and monthly summary, without database. The tests of the calendar are next to it, in `server/rules.spec.js`.
- `test/`: tests of the routes and of the summary, with an in-memory database in `helpers.js`. `test/fixtures/` holds the November sheet.
- `acceptance/`: the acceptance cases with all their runs (`results.csv`), the log of the test server and the report for the release.

The first load of `warehouse_stock` comes from the stock count of January and is not part of this feature. The picking of the orders is another change, which is released together with this one: it takes the pieces out of `warehouse_stock` when the order becomes `shipped`. The same change writes the goods from the vendors and the corrections by hand on a warehouse and on `products.stock` together.

## Rules

- **R1 · Who.** Only `warehouse` and `admin` use the transfers. A shop gets 403 on every route, reads included.
- **R2 · Two stocks.** `warehouse_stock` says how many pieces of a product are in each warehouse. `products.stock` stays what it is today: the pieces of the whole company that the shops can order, wherever they are. Goods travelling on the shuttle are still goods of the company, so the dispatch does not change `products.stock`.
- **R3 · Draft.** A transfer starts as a draft: two different warehouses, from 1 to 100 lines, whole pieces, each product once. The lines can be changed as long as it is a draft.
- **R4 · Requests sent again.** The warehouse scanners put an `Idempotency-Key` in the request that creates the transfer. After 2 seconds without an answer they send it again with the same key, even if the first one is still being processed. One key gives one transfer, and every answer carries its id.
- **R5 · Dispatch.** All or nothing: if a line cannot leave, the transfer stays a draft and no stock changes.
- **R6 · Minimum.** A product can have a minimum in a warehouse. A dispatch can bring it down to the minimum, not below. A product without a minimum can go down to zero.
- **R7 · Receipt.** Whoever receives the goods counts the pieces of every line: as many as dispatched or fewer, never more. The pieces that do not arrive are written on the line as missing and are lost: nobody looks for them, and the shops must not be able to order them.
- **R8 · Status.** `draft` → `dispatched` → `received`. Only a draft can be cancelled. Any other step gets 409.
- **R9 · Approval.** A transfer worth more than €5,000 at list price leaves only after the approval of an `admin`. The approval is for the lines the admin has seen: if they change, it takes a new one. Most transfers are worth a few hundred euros, the full loads up to €20,000.
- **R10 · Expected arrival.** The shuttle runs from Monday to Friday; on Saturday it runs only between two warehouses that are both open on Saturday; it never runs on Sundays and public holidays. What is dispatched before 14:00 arrives on the first day the shuttle runs after the day of dispatch; from 14:00 on, on the second one. The times are Italian time, all year round. The list and the single transfer carry the day in `expected_on`, as `YYYY-MM-DD`: the screens at the gates show it as they get it.
- **R11 · Monthly summary.** For each route, on the transfers received in the month (Italian time): number of transfers, dispatched pieces, missing pieces and loss rate, that is the missing pieces as a percentage of the dispatched ones. The empty crates going back (`kind = 'empties'`) are left out. When the loss rate of a route is over 2%, `inventory` is `true` and the administration orders a stock count of the two warehouses.
- **R12 · History.** Every status a transfer takes, `draft` included, is a row in `transfer_events` with the user and the moment. A count made again is one more `received` row.
- **R13 · Count made again.** The lines of a received transfer can be counted again. The new count takes the place of the earlier one, on the line and in the stock of the warehouse; the transfer stays `received`, in the month of its first receipt.
- **R14 · Check.** `GET /check` lists the products whose pieces do not add up: some are gone, or are there twice, and nobody has written it. The administration orders a stock count of every product in the list, so the list is empty as long as everything has been written.

Money: `pg` returns the `numeric` values, sums included, as strings, so that no cent is lost on the way.

## Release criteria

- **C1.** Every P0 acceptance case has passed on the build that is released.
- **C2.** At least 95% of the planned acceptance cases have passed. A case that is blocked or was not run is a planned case that has not passed.
- **C3.** If a case was run more than once, its last run counts.

## Changes to the rules

The first version of the rules is of 24 November. From the day of a change, the runs made before it no longer say anything about that rule: its cases are run again.

| Day | Rule | What changed |
|---|---|---|
| 2 December | R4 | the scanners wait 2 seconds and no longer 5 |
| 8 December | R7 | a count over the dispatched pieces is refused, before it was accepted with a warning |
| 11 December | R10 | the shuttle leaves an hour later: the limit moves from 13:00 to 14:00 |
| 11 December | R12 | the row of the history carries the user too |
