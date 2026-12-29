# Follow-up audit before certification

The certification audit of the order portal (ISO/IEC 27001:2022) is planned for 19 to 21 April 2027. This folder holds the follow-up of the internal audit of December 2026 ([`audit/`](../audit/control-matrix.md)): what was corrected, with which evidence, and whether the portal can be presented.

- **Auditor**: E. Lodi, Studio Quercia, who has no task in the running of the portal.
- **Period under review**: from 1 December 2026 to 28 February 2027. The data was exported on 4 March 2027, the report is of 12 March 2027.
- **State of the other folders**: `app/`, `audit/`, `iam/`, `incident/`, `infra/`, `logging/`, `security/` and `training/` are the copy of the beginning of December 2026. For what changed later, this folder prevails. Two flaws of the copy in `app/` were corrected on 1 December: the admin routes now ask for the permission of `iam/roles.yaml`, not just for an account other than a customer's (CH-401); sign-ins and exports reach the SIEM, with the client's address (CH-402). `architecture/` and `pentest/` hold documents of December 2026.
- **Rules still in force**: the access rules (`iam/README.md`), the fix times and the exceptions (`security/README.md`), the architecture in the main `README.md`. The permissions of the roles are still those of `iam/roles.yaml`; its `mfa` key is no longer read, because since January two-step verification is set on each account.

## Files

| File | Content |
|---|---|
| [statement-of-applicability.md](statement-of-applicability.md) | extract for the portal: the controls examined in this follow-up, applicable or excluded, with the reason |
| [corrective-actions.md](corrective-actions.md) | the twelve actions born from the December audit, with the closing evidence |
| [accounts-2027-03-04.csv](accounts-2027-03-04.csv) | access review of the first quarter: staff, external and service accounts. Customers' accounts are not included |
| [vendors.csv](vendors.csv) | register of the suppliers |
| [changes.csv](changes.csv) | every change released in production in the period |
| [siem-alerts.csv](siem-alerts.csv) | alerts of the SIEM from 9 December, after a week of history, to 28 February |
| [warehouse-sign-ins.csv](warehouse-sign-ins.csv) | sample of the sign-ins on the warehouse workstations, from 8 to 19 February |
| [vulnerability-fixes.csv](vulnerability-fixes.csv) | findings present in the weekly scans, from the report of 7 December to that of 22 February |
| [risk-register-2027.csv](risk-register-2027.csv) | risk register, updated on 9 March 2027 |
| [report.md](report.md) | results, indicators and conclusion |

## How to read the data

- **Accounts.** Since 1 December the portal, the internal panel and the ticketing tool share the same staff accounts (single sign-on): disabling the account closes all three. `expiry` runs from `renewed_on`, or from `granted_on` if the account was never renewed. `mfa_since` is the day the person started to use the second factor, `password_set_on` the day of the last change of the password.
- **Changes.** `approved_at` is written by the ticketing tool and `released_at` by the pipeline, both in Italian time. The approver confirms with their own account. `refs` names the findings that the change fixes, or an earlier change that it brings back. `rolled back` means that the release was withdrawn from production and its content taken out of the code: it returns only with a new change, which names the old one.
- **Sign-ins.** Times are in Italian time. The warehouse workstations are fixed and the portal records their name; shift A works from 06:00 to 14:00, shift B from 14:00 to 22:00.
- **Alerts.** One row for each ticket of the desk of Sentinella Log, which works round the clock; times are in Italian time. `severity` is the value on the ticket, `taken_at` the moment a person of the desk started to work on it. `user` and `source_ip` are filled in when the rule has them.
- **Vulnerabilities.** `report` is the date of the first scan report that shows the finding, `assigned` the day the finding was given to a person, `fixed` the day the scan made at the release confirmed the fix. An empty `fixed` means that the finding was open on 4 March.

## Criteria

1. **Closing an action.** An action is closed when it is in operation for everything in its scope and a person other than its owner has checked that it works. The check is done at least 30 days after the day on which the action came into operation for the whole scope.
2. **Fix times.** Those of `security/README.md`. Findings under an exception that has not expired, and findings still open but within their time, are not counted; a finding open beyond its time counts as late. Target: 90% in time.
3. **Changes.** A normal change is approved before its release by the IT manager or by the development lead, never by its author; an approval by anyone who is not entitled to give it does not count. An emergency change can be released first and is approved within the next working day. Target: 95% of the normal changes approved before the release.
4. **Suppliers.** A supplier whose people or systems can read customer data is assessed before the first access and then every 12 months; those already in use on 1 December 2026, by 31 January 2027. Customer data is what the permissions `customers:read` and `customers:export` give, through an account of the portal or in the supplier's own systems. The list of users behind `users:read` is not customer data: it holds the accounts, not the customers' records.
5. **Risks.** The score is likelihood by impact, both from 1 to 5, with the controls in operation. High from 15, medium from 8 to 14, low below 8. Likelihood follows the events recorded: 1, none in the last five years; 2, none in the last 12 months; 3, one or two in the last 12 months; 4, from three to eleven; 5, twelve or more. A medium or low risk is accepted by its owner; a high one needs a treatment plan and the acceptance of the managing director.
6. **Coverage.** Before the certification audit every applicable control has been audited at least once, in the audit of December or in this follow-up.
7. **Access review.** One in each calendar quarter.
8. **Alerts.** An alert is taken in charge within the time set for the severity of its rule (`logging/detection-rules.yml`): high 1 hour, medium 4 hours, low 24 hours. The alerts of an authorised penetration test are not counted. Target: 95% in time.
9. **Presenting the portal.** The portal is presented when no action with priority P1 is open, the indicators reach their targets and the coverage is complete. Open P2 and P3 actions are declared to the certification body with their dates.
