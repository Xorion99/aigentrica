# Data map of the migration

Version 3, 2 December 2026, prepared by D. Riva (development) and M. Fabbri (front office).

## 1. Student files

Source: `legacy_snapshot.student_files`. Destination: `archive.student_files`.

| Field in the old system | Content | In the archive |
|---|---|---|
| `student_id` | number of the student, from S-1001 onwards | `student_id` |
| `family_id` | family the student belongs to; brothers and sisters share it | `family_id` |
| `first_name`, `last_name` | name | same fields |
| `birth_date` | date of birth | `birth_date` |
| `email`, `phone` | contacts of the student or of the parent | same fields |
| `level` | last level reached | `level` |
| `last_course_end` | last day of the last course held in the old system, which closed its courses in June 2024 | `last_course_end` |
| `platform_id` | number on the platform, added by the front office for those who have attended courses there since it opened in September 2024 | not migrated |
| `remarks` | front office's remarks: timetables, payments, course changes | `remarks` |
| `teacher_notes` | notes for the teachers; in the platform the same field is `students.health_notes` | not migrated |
| `birth_place`, `tax_code` | not needed for the purposes of the archive | not migrated |
| `photo_key` | photo for the badge, no longer in use: name of the file in the platform's storage, folder `legacy/photos/` | not migrated |

## 2. Invoices

Source: `legacy_snapshot.invoices`. Destination: `archive.invoices`.

| Field in the old system | Content | In the archive |
|---|---|---|
| `number` | year of the register and number in it | `number` |
| `payer_id` | number of the payer, the same as the family's: P-240 pays for F-240 | `payer_id` |
| `payer_name`, `payer_tax_code`, `payer_address` | details of the payer, printed on the invoice | same fields |
| `issued_on`, `amount` | date and amount; the courses that start in January are invoiced in the last days of December, in the register of the new year | same fields |

## 3. Attendance

Source: `legacy_snapshot.attendance`, one row for each student and lesson; a course has from 20 to 60 lessons a year. The single rows are not migrated. The job adds them up in `archive.attendance_stats`, one row for each year of birth, level and school year:

| Field | Content |
|---|---|
| `birth_year` | year of birth |
| `level` | level reached |
| `school_year` | for example 2018 for 2018/19 |
| `lessons`, `present` | attendance rows added up, and how many of them with the student present |

The table is used by the management to plan the courses: attendance by age and level over the years. It has no names, contacts or student numbers.

## 4. Copies

| Copy | Where | Until when |
|---|---|---|
| `archive.removed` | platform's database | 14 days, then emptied by the nightly job |
| Schemas `legacy` and `legacy_snapshot` | platform's database | 31 January 2027; the records deleted by the job leave them on the day of the run |
| Backup of the database | Nimbus, Frankfurt, and off-site copy | periods in `config/backup.yml` |
| CSV files and log of this folder | folder of the project, `admin` only | deleted on 18 January 2027; no names or contacts |

No extracts were sent by email or saved on the front office's computers.

## 5. Access

| Who | `legacy` | `archive` |
|---|---|---|
| `support` | read, until 31 January 2027 | no access |
| `admin` | read, until 31 January 2027 | read; every opening of a file is written in `audit_log`, like the other operations of the platform |
| The job's account | read and delete | read and write |
