# The November sheet

`transfers-2026-11.csv` is the shared sheet on which the three warehouses wrote the transfers of November 2026, with those that left at the end of October. One row for each transfer, in the order of departure. It was exported on 1 December, at 08:30.

| Column | What it holds |
|---|---|
| `id` | number of the transfer, given when it is written |
| `from_code`, `to_code` | the two warehouses |
| `kind` | `goods`, or `empties` for the empty crates going back |
| `status` | `received` when the shuttle has been unloaded or sent back, `cancelled` if it never left, `dispatched` if it is still travelling |
| `dispatched_at`, `received_at` | moment of the departure and of the count at the gate, in UTC |
| `dispatched` | pieces on the shuttle |
| `missing` | pieces that the warehouse did not take in |

The sheet has no status for a load turned back at the gate (wrong pallet, temperature too high). Nobody received it: the warehouse writes all its pieces as missing, the shuttle takes them home and they travel again with a new number.
