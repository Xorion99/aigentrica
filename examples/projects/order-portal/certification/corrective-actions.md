# Corrective actions

State on 12 March 2027. The actions come from the audit of December 2026 and from the review of its ratings made by the management on 9 December. Every check was made by E. Lodi.

| Action | Control | Priority | What | Owner | In operation since | Checked on | State |
|---|---|---|---|---|---|---|---|
| CA-01 | A.5.16 | P1 | the shared `warehouse` account is replaced by personal accounts | operations manager | 2026-12-14 | 2027-02-22 | closed |
| CA-02 | A.8.5 | P1 | two-step verification for every account that can export customer data | IT manager | 2027-01-15 | 2027-02-19 | closed |
| CA-03 | A.5.18 | P1 | leavers disabled on the same day, expiry on every external account | A. Bianchi | 2026-12-10 | 2027-03-04 | closed |
| CA-04 | A.5.15 | P2 | `customers:export` removed from the `operator` role | development lead | — | — | open, due 2027-04-16 |
| CA-05 | A.8.15 | P2 | log archive outside the VM, kept for 90 days | IT manager | — | — | open, due 2027-04-09 |
| CA-06 | A.8.13 | P1 | backup outside the VM, with a restore test | IT manager | 2027-01-18 | 2027-02-23 | closed |
| CA-07 | A.8.8 | P2 | expired exceptions reopened, monthly check of the expiries | A. Bianchi | 2026-12-09 | 2027-02-24 | closed |
| CA-08 | A.8.32 | P2 | approval of the changes recorded in the ticket | development lead | 2026-12-01 | 2027-03-02 | closed |
| CA-09 | A.5.19 | P2 | assessment of the suppliers that read customer data | IT manager | 2027-01-19 | 2027-02-25 | closed |
| CA-10 | A.5.26 | P1 | incident procedure with preservation of evidence and lessons learned | IT manager | 2027-01-12 | 2027-02-16 | closed |
| CA-11 | A.5.23 | P3 | exit plan from the cloud provider | IT manager | — | — | open, due 2027-05-28 |
| CA-12 | A.6.3 | P3 | training extended to the external auditors | HR | 2027-01-11 | 2027-02-24 | closed |

## Closing evidence

### CA-01 · Personal accounts in the warehouse

The `warehouse` account was disabled on 14 December; the seven people of the warehouse who had no account of their own received one between 10 and 14 December. The sample in `warehouse-sign-ins.csv` has 45 sign-ins of two weeks, all with a personal account and with the second factor.

Roster of the two weeks, from the operations manager:

| Week | Shift A | Shift B | Absent |
|---|---|---|---|
| 8–12 February | L. Verdi, M. Verdi, B. Rinaldi, F. Monti | A. Fontana, E. Greco, S. Longo, V. Marino, S. Pace | C. Orsi (holiday) |
| 15–19 February | L. Verdi, M. Verdi, B. Rinaldi, C. Orsi, D. Conte | A. Fontana, E. Greco, V. Marino, O. Testa, S. Pace | F. Monti (holiday), S. Longo (holiday) |

On 11 February M. Verdi and E. Greco swapped shifts. O. Testa, hired on 8 February, spent the first week on the induction course.

### CA-02 · Two-step verification

Authenticator app or hardware key, chosen by the person. The sign-in refuses the password alone for the accounts where the second factor is set. On 19 February, 35 days after the start, ten sign-ins of operators taken from the portal's log all show the second factor.

### CA-03 · Leavers and external accounts

HR sends the list of the leavers to IT on the morning of the last day. Leavers from 1 December to 28 February: H. Ferrara (18 December), N. Villa (31 December), Q. Sanna (8 January), T. Gatti (15 January), P. Sala (29 January), U. Barone (12 February). For all six the review of 4 March shows the account disabled on the last day of work. The account of G. Neri, who had left in September, was disabled on 7 December and its use after the departure was handed to the incident procedure.

Every external account now has an expiry; the panel refuses to save one without it.

### CA-06 · Backup

- **Job.** Every night at 02:00 the `svc-backup` account runs `pg_dump --format=custom portal` and copies the result to the bucket `fn-portal-backups`, in another region. The copies are kept for 60 days and cannot be deleted before.
- **Snapshots.** The daily snapshot on the VM itself was switched off on 18 January, when the job started.
- **Content of the bucket on 23 February.** One folder, `db/`, with 36 files for 36 nights, from 19 January to 23 February.
- **Restore test, 22 January, A. Bianchi.** Copy of the same night restored on an empty VM in 1 hour and 50 minutes. Rows compared with production at the time of the copy: `customers` 1,412, `orders` 96,204, `order_items` 611,870, `products` 8,935, `files` 18,402, `users` 1,655. No difference. An operator opened ten orders at random and found them complete.

### CA-07 · Exceptions

The exception on `pino-abstract-transport`, expired in September, was removed on 4 December with the update of the package. The one on `minimatch` was valid until 28 February and was closed on 25 February with the update of eslint. The one on `perl-base`, granted on 9 December, is the only one in force on 4 March. The expiries were checked on 9 December, 11 January and 8 February; the notes of the three checks were read on 24 February.

### CA-08 · Approval of the changes

The ticket has a field for the approval, with name and time. The list of the period is in `changes.csv`: 160 changes, of which 8 emergencies. Every one has an approver other than the author.

### CA-09 · Suppliers

The register has a column that says who reads customer data. The nine suppliers marked «yes» have been assessed with the questionnaire of the company; the outcome is in `vendors.csv`.

### CA-10 · Incidents

Procedure of 12 January: first the copy of the disk and of the logs, then the restore; a new password, before the next use, for every account that an attacker's address has signed in to; meeting on the lessons learned within ten days. The point on the passwords holds for the accounts touched in November too. Drill of 28 January on a stolen account: copies made in 40 minutes, new password in 15, lessons recorded on 4 February.

### CA-12 · Training

New version of the staff rules of 11 January: no shared accounts, no password change at fixed intervals, authenticator app for everybody. Course on 19 and 21 January, repeated on 16 February for those who arrived later. On 24 February the attendance sheets and the signatures on the rules were those of all 26 holders of an active staff or external account.
