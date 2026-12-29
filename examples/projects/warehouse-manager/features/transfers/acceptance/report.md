# Test report: transfers between warehouses

16 December 2026, L. Moretti. Build to release: `rc3`.

## What was tested

- **Automated tests**: 36 tests, all green on `rc3`: 29 in `test/transfers.test.js`, which call the routes over HTTP with the in-memory database of `test/helpers.js` and try the summary on the November sheet, and the 7 of the calendar in `server/rules.spec.js`.
- **Acceptance cases**: 100 cases, by hand, on the test server; the 207 runs are in `results.csv`, with the time in UTC. The test server uses the same in-memory database, because its Postgres does not have the warehouses yet.

## Builds

| Build | Date | What changed |
|---|---|---|
| `rc1` | 3 December | first complete version |
| `rc2` | 9 December | the receipt refuses more pieces than dispatched; count made again; check of the pieces |
| `rc3` | 14 December | the stock movements move to `server/warehouse-stock.js`; new limit of the shuttle; user in the history |

## Automated tests by rule

| Rule | What the tests check |
|---|---|
| R1 | 403 for a shop on all the eleven routes; approval refused to an operator |
| R2 | company stock after a dispatch and after a receipt with missing pieces |
| R3 | new draft, six invalid drafts, change of the lines before and after the dispatch |
| R4 | same request sent again, after the first one and during it; two different keys |
| R5 | pieces taken from the departure warehouse; a transfer with a line that cannot leave |
| R6 | one piece too many, exactly the minimum, a product without a minimum |
| R7 | full receipt, receipt with missing pieces, count too high or incomplete |
| R8 | receipt before the dispatch, second dispatch, second receipt, cancellation |
| R9 | €7,500 and €12,000 without and with approval; €180, €4,800 and €5,000 without; lines changed after the approval |
| R10 | limit of 14:00 in winter and in summer, Saturday, Sunday, holidays; day of arrival in the list and in the transfer |
| R11 | transfers, pieces, loss rate and stock count of the November sheet (209 rows) |
| R12 | history of a received transfer, of a cancelled one and of one counted again |
| R13 | count made again, higher and lower; pieces that have already left |
| R14 | no product in the list during a transfer; pieces gone and pieces there twice |

November on the sheet: Bologna → Parma is the only route over 2%, with 2.5%. The administration has been told, for the stock count.

## Release criteria

- **C1**: met. All the 31 P0 cases have passed on `rc3`.
- **C2**: met. Of the 100 planned cases 96 have passed (96%), 2 failed, 1 is blocked and 1 was not run.
- **C3**: applied to the 10 cases that failed and then passed.

Known issues, all P2 and accepted by the warehouse manager: TC-006, a shop reads «not allowed» without an explanation; TC-086, a month without transfers gives an empty summary instead of the routes at zero; TC-059, blocked, needs two scanners and there was one; TC-100, the check with 12,000 products, waits for the first load.

## Conclusion

The three criteria are met and every rule has at least one automated test. The feature can be merged and released with `rc3`.
