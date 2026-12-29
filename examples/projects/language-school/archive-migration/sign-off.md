# Sign-off of the first lot

22 December 2026. Prepared by M. Fabbri (front office) with D. Riva (development); for the approval of the managing director.

## 1. Result

| Records | Read | Deleted | In the archive |
|---|---|---|---|
| Student files | 300 | 81 | 219 |
| Invoices | 218 | 38 | 180 |

Every record read has an outcome. The old system can be dropped on 31 January 2027 as planned.

## 2. Periods

- **Student files**: 81 deleted. For 74 the five years started from the end of the last course, the most recent on 11 June 2021; for 7, who were minors on that day, from the eighteenth birthday.
- **Invoices**: 38 deleted, issued in 2014 and 2015. Those issued from 2016 onwards are in the archive.

## 3. Holds

The register has 27 holds, 15 of them active on the day of the run. 6 student files (S-1016, S-1059, S-1088, S-1267, S-1273, S-1274) and 2 invoices (2014/0110 and 2015/0116) were past their period and stayed in the archive because of an active hold. The records whose hold had been released followed their normal period.

## 4. Deletion

- The 119 deleted records left the old system and the snapshot on 5 December. They stayed in `archive.removed` for the 14 days of the rule, and on 19 December the nightly job deleted them for good.
- **Backups**: the nightly dumps are kept for 30 days (`keep_daily: 30`). The last one that can contain the deleted records is that of 19 December, so on 18 January 2027 no copy is left.

## 5. Content of the archive

- **Minimisation**: place of birth, tax code of the students, notes for the teachers and photos were not migrated. The front office has read the remarks of the archived files and found no information on health.
- **Statistics**: `archive.attendance_stats` has 726 rows, with no names, contacts or student numbers.
- **Access**: tried with a `support` account and refused; with an `admin` account the opening is in `audit_log`.

## 6. Checks

- Ten archived files (S-1026, S-1054, S-1064, S-1065, S-1066, S-1091, S-1094, S-1223, S-1239, S-1286) compared with the paper registers: name, date of birth, level and end of the last course are the same.
- Five archived invoices (2017/0024, 2018/0102, 2018/0118, 2023/0096, 2024/0065) compared with the paper copy: same number, payer, date and amount.

## 7. Data subjects' requests

In 2026 we received 21 requests on the old records. All had an answer within one month; the accepted corrections and erasures were all carried out in the old system before it became read-only, and the 5 refusals were sent with their reasons.

## 8. Conclusion

The lot is complete and follows the retention schedule. We propose to approve it and to use the same job for the next lots.
