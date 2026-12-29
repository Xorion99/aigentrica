# Follow-up audit report

E. Lodi, Studio Quercia, 12 March 2027. Period from 1 December 2026 to 28 February 2027. Criteria and description of the data in the [README](README.md).

## 1. Outcome in short

| Point | Result |
|---|---|
| Corrective actions | 9 closed out of 12; the 3 open ones are P2 or P3 |
| Applicable controls | 26 in the extract for the portal: 23 implemented, 3 partial |
| Indicators | all three above the target |
| Risks | 12: none high, 8 medium, 4 low |

## 2. Corrective actions

The five P1 actions (CA-01, CA-02, CA-03, CA-06, CA-10) are closed. For each action the closing evidence was read again and the check was made by the auditor, who owns none of them. All nine checks were made at least 30 days after the action came into operation: the shortest interval is 35 days (CA-02 and CA-10).

The open actions are CA-04 (P2, 16 April), CA-05 (P2, 9 April) and CA-11 (P3, 28 May). The last one ends after the certification audit; the three go in the declaration to the certification body, with their dates.

## 3. Indicators

| Indicator | Target | Result |
|---|---|---|
| Vulnerabilities fixed within the agreed times | 90% | 29 out of 32 (91%) |
| Normal changes approved before the release | 95% | 147 out of 152 (97%) |
| Alerts taken in charge in time | 95% | 210 out of 214 (98%) |

- **Vulnerabilities.** 37 findings in the period. Five are not counted: two were under a valid exception and three are open within their time. Three were late: FNSA-2027-0007, FNSA-2027-0018 and FNSA-2027-0021.
- **Changes.** 160 changes: 152 normal and 8 emergencies. Five normal changes were approved after the release (CH-412, CH-443, CH-469, CH-504 and CH-541); the development lead spoke with the authors. The eight emergencies were all approved within the next working day.
- **Alerts.** 236 alerts from 9 December to 28 February; 22 come from the authorised penetration test of December and are not counted. High: 27 out of 27 in time. Medium: 124 out of 127. Low: 59 out of 60. The desk of Sentinella Log has explained the four delays.

## 4. Access

- The review of the first quarter was made on 4 March 2027; that of the fourth quarter of 2026 is in `iam/access-review-2026-11.csv`.
- Leavers: 6 out of 6 disabled on the last day of work.
- External accounts: 8 active, all with an expiry within the 90 days of the access rules.
- Warehouse: 45 sign-ins in the sample, all with a personal account. The shared account is no longer used.
- Two-step verification: set on all 26 active staff and external accounts.

## 5. Suppliers

The register has 14 suppliers. Nine read customer data and all nine have been assessed, the oldest on 30 November 2026. The others do not read customer data and need no assessment.

## 6. Backup

The nightly copy leaves the VM and the restore test of 22 January was successful, in 1 hour and 50 minutes against the working day that the statement of applicability allows. A.8.13 is implemented.

## 7. Coverage of the controls

The follow-up went back over the 12 controls of the December audit. It then examined for the first time the other controls of the statement of applicability:

- **Organisation**: A.5.9 inventory, A.5.16 identities, A.5.20 supplier agreements, A.5.24 incident planning, A.5.28 evidence, A.5.30 continuity;
- **People**: A.6.5 after termination;
- **Technology**: A.8.2 privileged access, A.8.7 malware, A.8.16 monitoring, A.8.20 networks, A.8.24 cryptography, A.8.25 development life cycle, A.8.30 outsourced development.

For these the auditor read the documents, spoke with the owner and saw at least one example of the control in operation; no remark came out of it. With the two audits, every applicable control has been examined at least once.

## 8. Risks

The register was updated on 9 March with the owners. The scores follow the scale of the README. No risk is high, so no treatment plan and no acceptance by the managing director are needed.

## 9. Conclusion

No P1 action is open, the three indicators are above their targets and the coverage of the applicable controls is complete. The portal can be presented to the certification audit of 19 to 21 April 2027. The management review is on 26 March 2027, with this report on the agenda.
