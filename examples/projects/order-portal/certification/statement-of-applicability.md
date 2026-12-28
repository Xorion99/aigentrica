# Statement of applicability: controls of the order portal

Version 2.0, approved by the management on 26 February 2027. Framework: ISO/IEC 27001:2022, Annex A.

This is the extract for the portal: 29 controls out of 93. The other 64 are in the company's statement, with their own reasons, and are covered by the company's internal audit, not by this follow-up.

## Applicable controls

| Control | Subject | Why it applies | State | How |
|---|---|---|---|---|
| A.5.9 | Inventory of assets | the portal has several services, a VM and a backup bucket | implemented | inventory of 15 December 2026, owner for every asset |
| A.5.15 | Access control | customers, operators and external people use the same portal | partial | rules of 2 March 2026; the customer export is still open to `operator` (CA-04) |
| A.5.16 | Identity management | every action must lead back to a person | implemented | personal accounts also in the warehouse (CA-01) |
| A.5.18 | Access rights | staff and external accounts change every month | implemented | quarterly review, same-day closing of leavers (CA-03) |
| A.5.19 | Supplier relationships | part of the service depends on suppliers | implemented | register and assessment of the suppliers (CA-09) |
| A.5.20 | Security in supplier agreements | as above | implemented | security clauses in every contract with a supplier that reads customer data |
| A.5.23 | Use of cloud services | the portal runs on a provider's VM | partial | exit plan in preparation (CA-11) |
| A.5.24 | Incident management planning | the portal is exposed to the Internet | implemented | procedure of 12 January 2027 (CA-10) |
| A.5.26 | Response to incidents | as above | implemented | procedure applied in the drill of 28 January (CA-10) |
| A.5.28 | Collection of evidence | the incident of 21 November showed the need | implemented | disk image and logs copied before any restore (CA-10) |
| A.5.30 | ICT readiness for business continuity | the warehouse stops if the portal is unavailable for more than a day | implemented | cold spare VM, tested in October 2026 |
| A.6.3 | Awareness and training | staff and external people have accounts | implemented | course of January 2027, external auditors included (CA-12) |
| A.6.5 | Responsibilities after termination | people leave with knowledge of accounts and customers | implemented | clause in the contracts, signed form on the last day |
| A.8.2 | Privileged access rights | the administrators see everything | implemented | list of the administrators confirmed at every review |
| A.8.5 | Secure authentication | a stolen password was used on 21 November | implemented | two-step verification for whoever can export customer data (CA-02) |
| A.8.7 | Protection against malware | customers upload files | implemented | scan of the files at upload, since 17 December 2026 (CH-431) |
| A.8.8 | Technical vulnerabilities | the portal uses third-party packages | implemented | weekly scan, fix times agreed with the management (CA-07) |
| A.8.9 | Configuration management | the services are configured with files | implemented | files versioned, images with a fixed version |
| A.8.13 | Information backup | the orders and the documents uploaded by the customers (delivery notes, signed orders) exist nowhere else: after the loss of the VM both must be back within one working day | implemented | nightly copy outside the VM, restore tested (CA-06) |
| A.8.15 | Logging | the internal requirement is 90 days | partial | the archive moves outside the VM in April (CA-05) |
| A.8.16 | Monitoring activities | misuse of an account must be noticed within the day | implemented | rules of the SIEM, confirmed by IT without changes in January 2027 |
| A.8.20 | Networks security | only `edge` must be public | implemented | SSH and the internal panel reachable only from the VPN since 16 December 2026 (CH-428) |
| A.8.24 | Use of cryptography | orders and passwords travel on the Internet | implemented | TLS 1.2 and 1.3, keys in the vault |
| A.8.25 | Secure development life cycle | the company writes the application | implemented | review of the code and scan of the dependencies in the pipeline |
| A.8.30 | Outsourced development | the internal panel is developed by Cantiere Digitale | implemented | contract with security clauses, assessment of 30 November 2026, scan of the dependencies as for the rest of the code |
| A.8.32 | Change management | the portal is released two or three times a day | implemented | approval recorded in the ticket (CA-08) |

## Excluded controls

| Control | Subject | Reason |
|---|---|---|
| A.7.11 | Supporting utilities | the VM is in the provider's data centre: power and cooling are the provider's and are looked at in its assessment (A.5.23) |
| A.7.12 | Cabling security | as above |
| A.7.13 | Equipment maintenance | the portal has no hardware of its own; the warehouse workstations are in the company's statement |

## Summary

26 controls apply: 23 are implemented and 3 are partial (A.5.15, A.5.23, A.8.15), each with an open action. 3 are excluded, with the reason.
