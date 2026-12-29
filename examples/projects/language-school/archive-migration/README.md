# Migration of the old records to the archive

From 2014 to 2024 the school ran its courses on an earlier management system, kept by the front office for the old records until 4 December 2026. Its records now move to an archive that only `admin` can read, and those past their retention period are deleted. First lot: the evening courses of the Bologna branch, 300 student files and 218 invoices. The other branches' records are in schemas of their own, which stay until their lot is done, and follow in 2027 with the same job, set to those schemas.

## Where the records are

The records are in the platform's Postgres database, in separate schemas, and so also in its backups ([`config/backup.yml`](../config/backup.yml)):

| Schema | Content |
|---|---|
| `legacy` | the old system, used by the front office until 4 December 2026 |
| `legacy_snapshot` | copy of `legacy` taken on 14 November 2026, the source read by the job |
| `archive` | the new archive, with the `removed` table |

The job reads the snapshot so that the front office can keep working in the old system while the rules are being tried out.

## Steps

| When | What |
|---|---|
| 14 November 2026 | snapshot of the old system |
| 4 December 2026 | last day of work in the old system, then read-only |
| 5 December 2026 | run of the job: every record goes to the archive or to `archive.removed` |
| 19 December 2026 | `archive.removed` emptied: definitive deletion |
| 22 December 2026 | sign-off |
| 31 January 2027 | schemas `legacy` and `legacy_snapshot` dropped, with everything still in them |

## Rules

1. The periods are those of [retention-schedule.md](retention-schedule.md), calculated on 1 December 2026, the reference date of this lot.
2. Records under a hold in [legal-holds.csv](legal-holds.csv) are not deleted while the hold is active.
3. Deleted records first pass through `archive.removed`, so that a mistake can be put right within 14 days. Then the platform's nightly job empties the table.
4. After the definitive deletion no copy of a deleted record lasts more than 30 more days, wherever it is.
5. No record is left without an outcome: archived or deleted. The front office completed the missing dates from the paper registers before the snapshot, and the job stops if it finds an empty one.
6. What a person has had corrected or erased stays corrected or erased in the archive too.
7. For every file in the archive we must be able to say who has opened it in the last two years.

## Files

- [data-map.md](data-map.md): fields, destination and copies.
- `archive-job.js`: the job; `run-2026-12-05.log`: its log.
- `student-files.csv` and `invoices.csv`: index of the records in the snapshot, without names; the fields are those of the data map.
- `legal-holds.csv`: register of the holds. `requests.csv`: requests of the data subjects on the old records in 2026.
- [sign-off.md](sign-off.md): closing report of the lot.
