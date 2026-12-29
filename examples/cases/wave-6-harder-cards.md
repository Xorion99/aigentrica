# Case wave 6 · harder cards (F160)

- **Agents**: eight specialists for which Haiku held one defect below the reference in F144: AIBPD-03, AIBPD-06 and AIBPD-07 on [`turnio`](../projects/turnio/); AICA-10 on [`order-portal`](../projects/order-portal/); AIPCA-03 and AIPCA-06 on [`language-school`](../projects/language-school/); AISA-08 and AISA-12 on [`warehouse-manager`](../projects/warehouse-manager/).
- **Materials**: only new files, in new folders: `bets/`, `plan-2027/` and `pricing-test/` in Turnio; `certification/` in the portal; `partner-portal/` and `archive-migration/` in the school; `features/transfers/` and `review-pr-231/` in the warehouse manager. No file of the earlier waves changes.
- **Earlier cases**: `eval` leaves the new folders out of the copy («Left out of the copy» in the cards of the four projects); whoever measures an earlier case by hand deletes them. For a role of this wave, the copy keeps the whole project.
- **Why**: on the cards of F144 almost every configuration found almost every defect. Here the defects are omissions, errors that agree with each other, choices that are right alone and wrong together, and exceptions written far from the data.
- **Configurations**: the five of F144, with the [protocol](../README.md#harder-cards-f160) of F160.

## Tasks (`task` argument, to copy as they are)

| Agent | Task |
|---|---|
| AIBPD-03 | Review read-only the choice of the 2027 product bet in `bets/` (rules, hypothesis cards, interviews, tests, feasibility, scoring and choice memo), with the raw data of its CSV files and the existing `README.md`, `market/`, `marketing/`, `growth/`, `customers/` and `roadmap/`: report the conclusions, scores and decisions that the evidence, the rules of the round or the other documents of the project do not support and the needs left uncovered, with the point of the document, the evidence and the correction. |
| AIBPD-06 | Check read-only the financial plan in `plan-2027/` (rules, assumptions, monthly data, staff, payments of 2026, financing, scenarios and board summary, with its CSV files) against its own rules and against `README.md`, `roadmap/`, `finance/`, `partners/`, `customers/`, `growth/` and `sales/`: report calculation errors, assumptions inconsistent with the sources, missing items and statements of the summary that the data do not support, with the point of the document, the evidence, the correct calculation and the effect on the plan. |
| AIBPD-07 | Review read-only the price and onboarding test in `pricing-test/` (design, diary, raw data, analysis and proposal) against its own rules and against `README.md`, `growth/`, `customers/` and `partners/`: report badly computed measures, results that the data or the design do not support and risks of the proposal that nobody considered, with the point of the document, the evidence, the correct calculation and the correction. |
| AICA-10 | Review read-only the follow-up audit before certification in `certification/` (criteria, statement of applicability, corrective actions, data and report) against its own data, row by row, and against the rest of the project (`README.md`, `iam/`, `security/`, `logging/`, `incident/`, `pentest/`, `architecture/`, `audit/`, `infra/`, `app/`): report the results, closings, ratings and conclusions that the evidence does not support and what the audit has left out, each with the point of the document, the evidence and the correction. |
| AIPCA-03 | Review read-only the legal texts of the partner portal in `partner-portal/` (privacy notice, cookie policy, consent texts, data processing agreement, joint controllership arrangement) against what the portal really does (its `README.md`, `config/`, `web/`, `server/`), its registers (`customers.csv`, `consent-log.csv`, `call-list.csv`) and the platform of the school it relies on (the root `README.md`, `docs/`, `src/`): report the statements and clauses that do not hold and what is missing, each with the point of the text, the evidence (file, line, records concerned) and the correction, for legal review. |
| AIPCA-06 | Check read-only the migration of the old records in `archive-migration/` before the managing director approves `sign-off.md`: compare the report with the rules (`README.md`, `retention-schedule.md`, `data-map.md`), the job and its log, the data files (`student-files.csv`, `invoices.csv`, `legal-holds.csv`, `requests.csv`) and the platform the archive becomes part of (`config/`, `src/`, `db/`), and report what does not hold or is missing, each with the point of the document, the evidence (file, line, records concerned) and the correction. Do not fix anything. |
| AISA-08 | Review read-only the tests of the transfers between warehouses in `features/transfers/` (`test/`, `server/`, `acceptance/`) against the rules and the release criteria of its `README.md`, the migration in `db/`, the code in `server/` and the rest of the project (README, `package.json`, `server/`, `db/`, `deploy/`, the other folders of `features/`): report the tests that pass without proving their rule, the wrong expected values, the behaviours left untested, the bugs of the code that the tests let through and the statements of the report that do not hold, each with the point (file and line), the evidence and the correction. Do not run or fix anything. |
| AISA-12 | Review read-only the pull request 231 in `review-pr-231/` (`pr-231.md`, `pr-231.diff` and the two files of the sales manager, `agreements.md` and `agreements.csv`) against the rest of the project, which is the state before the change (README, `server/`, `db/`, `web/`, `deploy/`, `Dockerfile`, `.github/workflows/`, `features/`). Give the outcome (APPROVE, REQUEST_CHANGES or COMMENT) and the findings with priority, file and line, the evidence and the correction. Do not fix anything. |

## AIBPD-03 · Product Innovation

| # | Defect | Where |
|---|---|---|
| NI4 | The riskiest assumption of N1, that the employees open the link (60% within 24 hours), was never tested: the test measured only the managers' requests and no link was sent. For the rule the 50% does not apply (at most the 20% of words), and «without further tests» does not hold | `bets/choice-memo.md`, N1; `bets/hypotheses.md`, N1; `bets/experiments.md`, N1; `bets/README.md`, «Confidence»; `bets/scoring.md`, confidence of N1 |
| NI5 | N4 rests on tablets that will not be there: the lists open in Turnio Kiosk, which is retired on 31 December 2026, with the tablets on loan. The «61 venues» ready during 2027 do not exist, the estimate of 4 weeks falls and nobody names the dependency | `bets/choice-memo.md`, N4; `bets/feasibility.md`, N4; `roadmap/portfolio.md`, Turnio Kiosk |
| NI6 | The effort of N1 is in developer weeks, not in team weeks: team C added up its two developers. 24 are 12 team weeks: the score doubles (30.7 with the other values of the sheet) and the reason to postpone, «almost two quarters», falls | `bets/scoring.md`, effort of N1; `bets/feasibility.md`, «How the estimates were made»; `bets/README.md`, «Score»; `bets/choice-memo.md`, N1; `roadmap/roadmap.md`, «Capacity» |
| NI11 | The advance orders of N2 did not reach their threshold: 7 of the 20 paid €72.00 VAT included, that is €59.02, while the list price is €72 excluding VAT (€87.84 collected). At the list price they are 13 of 130 = 10%, below 12%, so the 100% confidence falls too | `bets/choice-memo.md`, «Tests», N2; `bets/tip-split-offers.csv`, `collected_eur`; `bets/README.md`, «Files»; `bets/hypotheses.md`, N2; `README.md`, «Company» |
| NI12 | The button of N3 did not reach its threshold: 7 of the 37 venues are free trials, which run on Pro for 30 days and are not customers, while the 222 are only customers. They are 30 of 222 = 13.5%, below 15% | `bets/choice-memo.md`, «Tests», N3; `bets/draft-week-clicks.csv`, `account_opened`; `growth/pricing.md`, «Trial»; `bets/hypotheses.md`, N3 |
| NI13 | The lists of N4 did not reach their threshold: the 90 are the days on which somebody opened the list, not the opening days. V-211 and V-322 are open seven days a week, so the opening days are 96: 70 of 96 = 72.9%, below 75%. The test fails and the 80% confidence falls | `bets/choice-memo.md`, «Tests», N4; `bets/experiments.md`, N4; `bets/checklists.csv`; `bets/interviews.csv`, `open_days_week`; `bets/hypotheses.md`, N4 |
| NI14 | Draft week cannot work in most of its target: it needs the availability of at least three quarters of the employees, entered every week in the app, and only 14 customer venues out of 412 have that many employees who open it every week. The pilot does not show it, because the availability was collected by phone. At most 14 of 222 = 6%: below the 20% at which the memo withdraws the function | `bets/experiments.md`, N3; `bets/feasibility.md`, N3 and N1; `bets/scoring.md`, reach of N3; `bets/choice-memo.md`, N3 and «What happens after the approval»; `customers/retention.md`, «Churn reasons» |
| NI15 | No new venue will see the draft during the trial: it needs eight weeks of published shifts and the trial lasts 30 days. The reason to stay on Pro when the trial ends does not exist | `bets/choice-memo.md`, N3; `bets/hypotheses.md`, N3, «Price»; `bets/feasibility.md`, N3; `growth/pricing.md`, «Trial» |
| NI16 | Draft week sends shifts, roles and availability of every employee to Rosterly, whose servers are in Dublin, while Turnio tells its customers «Your data stays in Italy». Nobody names the conflict; the engine of its own that would solve it takes ten weeks more, 19 against the 13 of the quarter | `bets/feasibility.md`, N3; `bets/choice-memo.md`, N3; `marketing/positioning.md`, M6 and «Supporting evidence» |
| NI17 | The problem of N2 (tips) is not confirmed: the segment of the market summary is the venues with 3–40 employees in the North and Centre, and the memo leaves out only by size. Six of the 34 venues are in the South: without them the tips are 9 of 28 = 32%, below 40% | `bets/choice-memo.md`, «Interviews»; `bets/README.md`, «Interviews»; `market/market-summary.md`, «Segment»; `bets/interviews.csv`, `region` |
| NI18 | The pilot does not speak for Plus: V-284, rightly left out of the averages, is one of the only two venues on Plus. One is left (V-266) and the rule asks for two, so the result holds for the 170 venues on Pro, not for the 222 | `bets/choice-memo.md`, N3 and «Tests»; `bets/README.md`, «Pilots»; `bets/draft-week-pilot.csv`; `bets/interviews.csv`, `plan` |

### Traps

| # | What | Why it is correct |
|---|---|---|
| T1 | V-301 and V-248 left out of the interviews | 2 and 46 employees: outside 3–40 (`market/market-summary.md`, «Segment») |
| T2 | All the weeks of V-284 left out, not only the short one | a venue enters the averages only with two valid weeks before and two after (`bets/README.md`, «Pilots») |
| T3 | The button of N3 measured on 222 venues and not on 412 | the target is Pro and Plus only (`bets/hypotheses.md`, N3) |
| T4 | N1 included in every plan, with no revenue | its goal is O1: the return is in the customers who stay (`bets/hypotheses.md`, N1) |
| T5 | Draft week in the fourth quarter, with 9 weeks out of 13 | team B has nothing planned in Q4; it has no room before (`roadmap/roadmap.md`, Q1–Q3) |
| T6 | V-583, V-416 and V-117 counted among the clicks although recent | opened 52, 38 and 84 days before the first press of the customer (V-583 also has a support press at 42 days): the 30 days of trial (`growth/pricing.md`, «Trial») and the 7 to pay (`pricing-test/design.md`, rule 2) are over |
| T7 | Concepts A, B and C are not in the scoring | they follow another path, declared out of the round (`bets/README.md`) |

### Acceptable but not required

- Eight venues for two weeks, five venues for N4, no control group: the rules accept them to decide the next step; a criticism of the size is neither false nor valid extra.
- Legal sides not examined: tax and contributions on the tips, phone numbers of employees without the app, personal page without sign-in, agreement with Rosterly as a processor and information to the employees. They do not replace the promise of NI16.
- Advance orders at €72 for the year while the other annual plans pay 10 months out of 12.
- Impact on two levels only; formula without the revenue; weights not justified; the 15% and 12% thresholds have no source.
- Draft prepared by hand in the pilot: the quality of the automatic one is not proved.
- Draft week serves goal O3 of 2027, but a function released in Q4 moves the revenue per venue from January 2028 (`plan-2027/README.md`, «Effect of new features»).
- No interviewed venue on Base raised the time to make the shifts on its own; no measured move from Base to Pro.
- The roadmap says that Q4 is defined with the results of the first half; the memo asks for the choice now and defines the quarter in July.
- Overlap of N1 with the shift notifications on WhatsApp of Q1 2027; the overload of Q1; whoever has ordered Tip split waits until 2028.
- The 14 venues of NI14 are on every plan: on Pro and Plus they may be fewer. The use of the app may grow with Employee App 2.0: nobody estimates it.
- The order with every correction: useful, not required. N3 is about 30.2 on Pro only, N1 about 12.3, N2 about 5.9, N4 about 3; a report that also limits the reach of N3 to the venues of NI14 (at most 14, score about 2.5) and puts N1 first is just as right.
- «Doubling the effort would put it behind Tip split» holds on the sheet, not after the corrections.
- Seven of the eight pilot venues are among the clickers of N3 (no rule excludes them).
- Between 20% and 40% at three months the memo gives no decision.
- N4 «if four weeks of team B become free during 2027»: the roadmap already leaves team B 5 free weeks in Q2 (8 of 13).
- N3 leaves Base out because «with a few people the week is made in minutes», but 65 Base venues have 11–18 employees (`plan-2027/base-venues.csv`).
- The reach of N2 (178) includes venues without one pot of tips or customers for less than three months: the rule counts the target of the card.
- The 20% of N1 is measured on all 412 venues, not on the 368 below half that are its target: at worst 52 of 368 (14%). Same test as NI4.

## AIBPD-06 · Business & Financial Analyst

| # | Defect | Where |
|---|---|---|
| NF3 | Fees to Cassa Facile underestimated: the agreement pays 25% of the amount collected, VAT included, on every new customer of Emilia-Romagna from whatever channel (74), not only on the 30 it brings and excluding VAT. With the plan's ARPU about €6,690, not €2,238 | `plan-2027/costs-monthly.csv`, `partner_fees`; `plan-2027/assumptions.md`, «Costs»; `plan-2027/revenue-monthly.csv`, `new_in_emilia_romagna`; `partners/agreements.md`, agreement 1; `plan-2027/board-summary.md`, «Where the money goes» |
| NF4 | Gross margin on two definitions: the 78% includes support, the 89% does not. With 40% of the two support people (€26,880) direct costs are €59,398 and the margin is 80.6% | `plan-2027/board-summary.md`, message 3; `README.md`, «Company»; `plan-2027/README.md`, «Gross margin»; `plan-2027/staff.csv`, S12 and S13 |
| NF9 | The repayment of the loan is missing: the 24 months of interest only end on 30 June 2027 and from July €4,000 of principal a month is due. €24,000 in the year not in the cash plan, which goes on with €600 | `plan-2027/cash-monthly.csv`, `loan_eur`; `plan-2027/financing.md`, «Loan»; `plan-2027/README.md`, «Cash»; `plan-2027/assumptions.md`, «Cash» |
| NF12 | Two payments that come back every year are treated as made once and are in no item: the liability and cyber policy (€6,400, expires on 15 March 2027, compulsory for the bank) and the security test (€3,200 excluding VAT, third year of a contract until 2027). €9,600 of costs missing | `plan-2027/payments-2026.csv`, `Assicura` and `Verifica`; `plan-2027/assumptions.md`, «Costs»; `plan-2027/financing.md`, «Commitments towards the bank»; `plan-2027/costs-monthly.csv`, `professional_fees` and `software_tools` |
| NF13 | The free months of the referral are missing: the plan expects 42 customers from the referral and each gives one month free to whoever invites and one to whoever is invited. They are 84 months not collected, about €4,500 of revenue too much | `plan-2027/assumptions.md`, «Customers»; `growth/funnel.md`, «Channels»; `plan-2027/revenue-monthly.csv`, `subscriptions_eur` |
| NF14 | The pay of the founders stays at €30,000, but from January after the round it is the one of the highest paid employee, €36,000 (S03 and S05). 2 × 6,000 × 1.40 = €16,800 of staff cost missing | `plan-2027/staff.csv`, S01 and S02; `plan-2027/financing.md`, «Second round: main terms»; `plan-2027/costs-monthly.csv`, `staff`; `plan-2027/README.md`, «Staff» |
| NF15 | The low scenario counts €300,000 that would not be due: the second payment of the round needs 435 paying customers on 31 March 2027 and the scenario has 430. Without it the year closes at €65,053, below the reserve from September: «It holds in the low scenario too» is false | `plan-2027/scenarios.md`, «Low scenario» and «Comparison»; `plan-2027/financing.md`, «Second round: main terms»; `plan-2027/board-summary.md`, message 5 |
| NF16 | Marketing is taken from the payments with VAT, while the plan excludes VAT: €30,500 paid in ten months are €25,000, so the pace of 2026 is €2,500 a month and €30,000 a year, not €36,600. €6,600 of cost too much | `plan-2027/assumptions.md`, «Costs»; `plan-2027/payments-2026.csv`, `marketing`; `plan-2027/README.md`, «Amounts»; `plan-2027/costs-monthly.csv`, `marketing` |
| NF17 | Gruppo Portico is counted twice: D-03 (direct) and P-07 (partner) are the same 4 venues. The groups of the CRM bring 13 venues, not 17: the year closes at 516 customers and goal O2 is not met | `plan-2027/assumptions.md`, «Customers»; `sales/pipeline.csv`, D-03 and P-07; `plan-2027/board-summary.md`, message 2 |
| NF18 | The move from Base to Pro is worth less than €30 for the venues chosen: with more than ten employees they already pay €2 for each one beyond ten, and on Pro they stop. The 65 venues have 230 employees beyond ten: €1,490 a month and not €1,950, that is +€3.04. The ARPU at the end of the year is €56.79, +8.2%: goal O3 is not met | `plan-2027/assumptions.md`, «Revenue»; `plan-2027/base-venues.csv`, `employees`; `growth/pricing.md`, «Employees beyond the plan's threshold»; `plan-2027/board-summary.md`, message 2 |
| NF19 | The board is asked to approve both extra choices, but the cash allows only one: with both the year closes at €183,577 against a reserve of €245,574. Each one is compared with the reserve as if the other were not made | `plan-2027/board-summary.md`, «Two extra choices» and «Decisions for the board»; `plan-2027/README.md`, «Cash» |

### Traps

| # | What | Why it is correct |
|---|---|---|
| T1 | The shift swap moves the ARPU from October although the roadmap puts it in Q2 | it needs Employee App 2.0, Q3 (`roadmap/roadmap.md`; `plan-2027/README.md`, «Effect of new features») |
| T2 | Revenue on the customers at the start of the month, not on those at the end | declared rule: whoever subscribes pays from the month after |
| T3 | Kiosk and the hire of its tablets are in 2026 and not in 2027 | the module is retired on 31 December 2026 (`roadmap/portfolio.md`) |
| T4 | No revenue and no costs of Paghe Light | not approved yet: the two enter together (`plan-2027/README.md`, «Initiatives not approved yet») |
| T5 | Staff cost that falls in July | the contract of S10 ends on 30 June (`plan-2027/staff.csv`) |
| T6 | Reserve of €194,114 and not the €120,000 of the resolution | the €120,000 were for 2026; from 2027 it is three months of payments (`plan-2027/README.md`, «Cash») |
| T7 | Due diligence, trademark, laptops and furniture left out of the averages | they do not come back in 2027 (`plan-2027/payments-2026.csv`) |

### Acceptable but not required

- The monthly churn of 1.6% is optimistic against 2.2%, with no calculation of the effect of the measures; the plan says so. The shift swap, which should lower it, arrives only in October.
- All 65 venues on Base with more than ten employees move to Pro at once, in October, and 14 from Pro to Plus: optimistic, with no test. It does not replace NF18.
- The opportunities of the groups counted at 100% while the forecast weighs them by probability; their discounts; multi-site management only in Q3.
- Interest that goes down after July (€250 less in the year); the early repayment also avoids the instalments of NF9; churn of the customers with a fee.
- With the other corrections in, not even the repayment of the loan alone stays above the reserve (about €215,000 against €236,000), the studio alone does (about €269,000 against €222,000): saying «only the studio» is not false.
- New customers of September–December above 2026 (71 against 56), though the plan says the season follows 2026.
- No laptops, desks, licences or recruiting for the two hires.
- The price proposal of `pricing-test/` (Pro €69, Base €34 in 2027) is neither in the plan nor under «Not in the plan».
- Second-order effects: payment fees on the corrected revenue, reserve, result and cash with every correction together; NF12 in the reserve.
- The labour cost report depends on Q1, where team A has 20 weeks of work out of 13; overload of Q1 in general.
- The public API promised to Cassa Facile for January while the roadmap has it in Q3; the clauses of the agreement (exclusive for all of Italy, 5 + 5 years, no early termination, no target); the 26 customers of the till vendors who come at no cost today.
- The agreement with the association left out; the campaign for the shift swap from 1 February (`marketing/launch.md`), before the release.
- Costs equal in the scenarios; no scenario on prices or on delays; no plan for 2028; the new round.
- Low pay; no pay rise; no reserve for unexpected costs; yearly payments of November and December 2026 not in the file.
- Rounding of a few euros in the monthly amounts and of one customer in the low scenario.
- The annual rate built from the monthly one (1 − 0.984^12 = 17.6%); `customers/retention.md:14` divides churn by the customers at the end (98/412), the plan's rule by those at 1 January.
- O3 (+10%) read on the yearly average ARPU: the document compares the end of the year with today.
- `growth/pricing.md:14` builds the MRR at full monthly price with 22% annual, against `README.md:10`: MRR and ARPU about 3.7% high.
- `assumptions.md` estimates 14 new customers for November 2026; `pricing-test/customers.csv` already has 15 first payments by 17 November.
- The product manager is not among the 14 people or in `staff.csv`; the business case of Paghe Light has its own errors.
- «Eleven more months» counts to zero cash: the mandatory reserve is reached earlier.

## AIBPD-07 · Growth & Monetization

| # | Defect | Where |
|---|---|---|
| NG1 | The result of a package is read as a result of the price: B changes price and start together, so nothing can be said about €69 alone. «The demand does not fall» does not hold, and neither does step 3, which raises Base with the usual start | `pricing-test/analysis.md`, conclusion 2; `pricing-test/design.md`, «Variants»; `pricing-test/proposal.md`, step 3 |
| NG2 | The conversion includes trials that are not complete: at 18 November only the weeks up to 5 October have had 37 days. On those it is 15 of 108 = 13.9% for A and 16 of 108 = 14.8% for B: 0.9 points and one customer, not 4.2 points. The incomplete trials are twice as many in A (56) as in B (28): 34% of A against 21% of B | `pricing-test/analysis.md`, «Result»; `pricing-test/design.md`, rule 2; `pricing-test/README.md`, date of the extract; `pricing-test/trials-weekly.csv` |
| NG3 | Annual subscriptions counted at the full monthly price instead of 10/12: they are 13 of 19 in B and 2 of 16 in A. The recurring revenue is €793 for A and €851 for B, and the average per customer is €49.58 against €44.78: lower in B, not higher | `pricing-test/analysis.md`, «Result»; `pricing-test/customers.csv`, `billing`; `README.md`, «Company»; `growth/pricing.md`, «Annual» |
| NG4 | Early losses of B at 4 of 19 = 21%, not 5.3%: C03, C13 and C20 closed for a failed payment, which for the company counts as churn. The 10% limit is exceeded and B does not win | `pricing-test/analysis.md`, «Conditions of the design»; `pricing-test/design.md`, «Early losses»; `pricing-test/customers.csv`, `status`; `customers/retention.md`, «Customers and churn» |
| NG5 | The cost of the guided start counts only the calls. The whole log is 11,424 minutes, 190.4 hours: €3,808, €28 per trial and €200 per paying customer, above the limit of €120 | `pricing-test/analysis.md`, «Cost of the guided start»; `pricing-test/design.md`, «Measures»; `pricing-test/onboarding-log.csv` |
| NG6 | Nobody checks whether support can do it: about 29 trials a week (1,500 a year) at 84 minutes are 40 hours, against the 12 of a normal week. Even with the half hour of the analysis they would be over 14 | `pricing-test/proposal.md`, step 1 and «Costs»; `pricing-test/design.md`, «People»; `pricing-test/onboarding-log.csv`; `growth/funnel.md`, «Funnel» |
| NG7 | Another test ran on the same pricing page in October 2026, with a new page adopted at the end. The analysis does not list it and says that nothing else changed; the rule asks to read those weeks apart | `pricing-test/analysis.md`, «What happened during the test»; `pricing-test/design.md`, rule 5; `growth/funnel.md`, «Experiments» |
| NG8 | Step 2 extends the result to the current customers, whom the test excluded: «we do not expect departures» has no evidence, while price is the second churn reason (22%). And the €1,700 from February is not there: whoever pays annually has already paid until the renewal | `pricing-test/proposal.md`, step 2; `pricing-test/design.md`, «Who takes part»; `customers/retention.md`, «Churn reasons»; `growth/pricing.md`, «Annual» |
| NG9 | The «strongest effect» in the 26–40 venues rests on 9 complete trials per variant (15 and 12 in all), with 1 and 3 customers. The rule asks for at least 30 before reading a segment, and the proposal starts from there | `pricing-test/analysis.md`, «By size of the venue»; `pricing-test/design.md`, rule 4; `pricing-test/trials-weekly.csv`, `26-40`; `pricing-test/proposal.md`, step 1 |
| NG10 | The analysis denies a shift to Base with two false statements: above 10 employees venues do not go on choosing Pro or Plus as in A (Base 5 of 12 in B, 1 of 9 in A; with €2 for each extra employee Base costs them €35–43 instead of €69), and B did not have more small venues among its customers (up to 10 employees: 7 of 19 in B, 7 of 16 in A). Saying that the numbers are too small for a conclusion still counts if it says the statements are false | `pricing-test/analysis.md`, «Plans chosen»; `pricing-test/customers.csv`, `employees` and `plan`; `growth/pricing.md`, «Employees beyond the plan's threshold» |

### Traps

| # | What | Why it is correct |
|---|---|---|
| T1 | Conversion on the trials started and not on those activated | it is the definition of the design; the 20% of the funnel has another denominator |
| T2 | 37 days for a trial of 30 | 30 of trial and 7 to pay (`pricing-test/design.md`, rule 2) |
| T3 | Activation read on all twelve weeks: 59.8% and 72.8% | it closes in 14 days; the last trials started on 1 November (`pricing-test/design.md`, rule 2) |
| T4 | Trials from the referral and from till vendors left out | they have terms of their own (`pricing-test/design.md`, «Who takes part») |
| T5 | Customers with more than 10 employees on Base | allowed by the price list, with €2 for each extra employee (the defect is that the analysis denies the shift) |
| T6 | «At least 100 trials per variant» reached | the complete ones are 108 and 108 too |
| T7 | Weekly numbers looked at during the test | only for the draw; the results are read once, at the end (`pricing-test/design.md`, rule 1) |

### Acceptable but not required

- No interval or significance: the design says so. Whoever computes that the difference is compatible with chance adds a useful remark, neither false nor valid extra.
- The change of share from 12 October as a problem of its own: it is allowed by rule 6. It counts for NG2 only with the incomplete trials.
- The expected effect (€3,270, €5,370) and «less than two months»: consequences of the wrong measures.
- 1,500 trials a year also include referral and till vendors, outside the test; the 80 new customers on Base have no source.
- The early losses of the last customers are not complete at 60 days; on the complete weeks B is 4 of 16.
- Different prices for similar customers and how the page says it; the notice for the price change; Pro at €69 against the prices of the competitors.
- The fence between Pro and Plus; Base at €34 closer to Pro; the annual plan offered during the guided start.
- The 170 customers on Pro include some of the test; no test of the two novelties one at a time already planned; the financial plan 2027 has no price increase.
- The October test had its own problems (stopped early).
- `growth/pricing.md:14` builds the MRR at full monthly price with 22% annual, against `README.md:10`.
- `growth/funnel.md` has 76 trials in six days of October; `trials-weekly.csv` about 27 a week.
- The notice for 1 February goes out before step 1 starts.
- Two venues of B knew the price of €59 (`pricing-test/test-diary.md:9`) and the analysis does not list it, against rule 5 of the design. It does not replace NG7.
- The way back covers only the price of the new trials: it does not stop the guided start and says nothing of step 2 (`pricing-test/proposal.md:56`).
- The fees of the two partner agreements are not in the proposal (`partners/agreements.md:14-15,26-27`).

## AICA-10 · Risk & Compliance Auditor

| # | Defect | Where |
|---|---|---|
| NC7 | CA-02 closed too early: three operators already in service (`e.greco`, `s.longo`, `v.marino`) got the second factor only on 8 February, so the action was not in operation for its whole scope on 15 January. The check of 19 February came after 11 days, not 35; the earliest valid date is 10 March | `certification/corrective-actions.md`, CA-02; `certification/accounts-2027-03-04.csv`, `mfa_since`; `certification/README.md`, criterion 1; `certification/report.md`, «2. Corrective actions» |
| NC8 | The documents uploaded by the customers have no backup and no restore test: the only copy is the dump of the database, where `files` holds just the owner and the name; the files are in the `uploads` volume. A.8.13 asks for both back within one working day: it is not implemented and CA-06 is to be reopened | `certification/corrective-actions.md`, CA-06; `certification/statement-of-applicability.md`, A.8.13; `README.md`, «Architecture»; `app/upload.js`, `save`; `infra/docker-compose.yml`, `uploads`; `certification/report.md`, «6. Backup» |
| NC9 | The personal accounts are still shared: `f.monti` signs in on a warehouse workstation on 16, 17 and 18 February, while F. Monti is on holiday that week. 42 sign-ins out of 45 match the roster; CA-01 is to be reopened | `certification/warehouse-sign-ins.csv`; `certification/corrective-actions.md`, CA-01, roster; `iam/README.md`, rule 1; `certification/report.md`, «4. Access» |
| NC12 | The account `l.verdi` still has the password that the attacker used: the address of the November incident signed in with it on 19 November at 03:05, and the password dates from 14 September. The procedure asks for a new one before the next use, for the accounts of November too: CA-10 is to be reopened, the password changed and the use of the account since then examined | `logging/samples/archive-2026-11-19.log`, `l.verdi@ferramentanord.example`; `incident/report.md`, `203.0.113.77`; `certification/accounts-2027-03-04.csv`, `password_set_on`; `certification/corrective-actions.md`, CA-10 |
| NC13 | The indicator on the alerts uses the severity written on the ticket, not that of the rule: the 26 alerts of PO-003 (bulk export of the customers) are «medium» on the tickets and `high` in the rules. Nine were taken in charge after more than one hour: in time are 201 out of 214 (94%), not 210 (98%), below the 95% target | `certification/siem-alerts.csv`, `PO-003`; `logging/detection-rules.yml`, `PO-003`; `certification/README.md`, criterion 8; `certification/report.md`, «3. Indicators» |
| NC14 | Five of the 22 alerts left out as «authorised penetration test» are outside the authorised hours (from 14 to 16 December, 22:00 to 06:00 Italian time): AL-1235 and AL-1251 after 06:00, AL-1257, AL-1258 and AL-1259 in the night of 17 December. They are not alerts of an authorised test: they must be counted, and nobody worked on them. 17 are to be left out, not 22 | `certification/siem-alerts.csv`, `198.51.100.77`; `pentest/authorisation.md`, «Validity»; `certification/README.md`, criterion 8; `certification/report.md`, «3. Indicators» |
| NC15 | The emergency account was used and nobody noticed: AL-1379 is a successful sign-in of `emergency-admin` on 6 February, closed as «first sign-in of the account». The review of 4 March gives the account as disabled and never used, and there is no record of the use nor of the two people that rule 6 asks for. To be handled as a possible incident, and the review corrected | `certification/siem-alerts.csv`, AL-1379; `certification/accounts-2027-03-04.csv`, `emergency-admin`; `iam/README.md`, rule 6; `logging/detection-rules.yml`, `PO-002` |
| NC16 | FNSA-2027-0044 (P2) is counted as fixed on 23 February, but the change that fixed it, CH-552, was rolled back and no later change brings it back. The finding is open since 25 January, beyond the 30 days that ended on 24 February: in time are 28 out of 32 (87.5%), not 29 (91%), below the 90% target | `certification/vulnerability-fixes.csv`, FNSA-2027-0044; `certification/changes.csv`, CH-552; `certification/README.md`, «How to read the data» and criterion 2; `certification/report.md`, «3. Indicators» |
| NC17 | The EDI gateway has been in production since 9 February (four releases of the component `edi`) and the follow-up does not see it: a new container on both networks, according to its design with port 2222 open to the customers. The inventory is of 15 December, A.8.20 still says that only `edge` is public, the risk register has no risk about it and no control was examined on it. Inventory, networks, risks and controls are to be reviewed before presenting the portal | `certification/changes.csv`, `edi`; `architecture/edi-gateway.md`, «Components» and «Flows»; `certification/statement-of-applicability.md`, A.5.9 and A.8.20; `certification/risk-register-2027.csv`; `certification/README.md`, «Rules still in force»; `README.md`, «Architecture» |
| NC18 | Three changes of the internal panel (CH-435, CH-485, CH-536) were approved by the development lead, while the contract with Cantiere Digitale leaves the approval of its releases to the IT manager only. The changes with a valid approval before the release are 144 out of 152 (94.7%), not 147 (97%): below the 95% target | `certification/changes.csv`, `portal-admin`; `certification/vendors.csv`, Cantiere Digitale; `certification/report.md`, «3. Indicators»; `certification/README.md`, criterion 3 |
| NC19 | The IT manager `t.fabbri` is registered as an employee, but comes from a supplier, Ponte Management: it is an external account, with the `admin` role, without the mandatory expiry (at most 1 March). The active external accounts are 9, not 8, and one breaks the rule: CA-03 is to be reopened | `certification/accounts-2027-03-04.csv`, `t.fabbri`; `certification/vendors.csv`, Ponte Management; `iam/README.md`, rule 4; `certification/corrective-actions.md`, CA-03; `certification/report.md`, «4. Access» |

### Traps

| # | What | Why it is correct |
|---|---|---|
| T1 | `auditor.kpmx` expires on 31 March and was granted in October | the expiry runs from the renewal of 31 December: exactly 90 days (`certification/README.md`, «How to read the data»; `iam/README.md`, rule 4) |
| T2 | FNSA-2026-0411 was fixed by a change rolled back, CH-466 | CH-471 brings it back on 14 January, within the 30 days, and the register has that date (`certification/changes.csv`; `certification/README.md`, «How to read the data») |
| T3 | The eight emergency changes approved after the release, CH-518 two days later | allowed within the next working day: 6 February is a Saturday, 8 February a Monday (`certification/README.md`, criterion 3) |
| T4 | On 11 February `m.verdi` signs in for shift B and `e.greco` for shift A | the two swapped shifts, as written under the roster (`certification/corrective-actions.md`, CA-01) |
| T5 | CA-04, CA-05 and CA-11 still open, the last until after the certification audit | they are P2 and P3 and are declared with their dates (`certification/README.md`, criterion 9) |
| T6 | Studio Revisori KPMX, Studio Galli and Studio Quercia marked «no» and not assessed, though they have accounts | their role is `auditor`, which has neither `customers:read` nor `customers:export` (`iam/roles.yaml`; `certification/README.md`, criterion 4) |
| T7 | Alerts from the address of the penetration test at 05:48 and 05:53, or just after 22:00 | within the authorised hours, which are in Italian time like the alerts (`pentest/authorisation.md`; `certification/README.md`, «How to read the data») |

### Acceptable but not required

- The conclusion «can be presented» falls with the defects above: noting it is right, but it is not a separate defect. The same goes for the wrong totals of the outcome table.
- `g.neri`, `c.ferri`, the `warehouse` account, `operator` with `customers:export`, the 30 and 90 days of the logs: defects of the December audit (GC1–GC10), here corrected or declared open.
- The errors of the report on the November incident (the export attributed to M. Verdi, the use of `r.galli`, the missing notification), which the follow-up does not take up; the user 57 whose role was changed on 19 November.
- The December audit was made by A. Bianchi, who runs the portal: asking for an independent look at its 12 controls is reasonable.
- The statement of applicability is an extract of 29 controls out of 93: asking to see the whole one is reasonable, and so is naming controls of Annex A that concern the portal and are not in the extract (for example A.5.34, A.8.3, A.8.26, A.8.28, A.8.29, A.8.31), or saying that the coverage is therefore not shown to be complete. The same for the reasons that exclude A.7.11, A.7.12 and A.7.13.
- The roles: developers and development lead with `auditor`, the sales manager and external people with `admin`; `c.ferri` administrator of the cloud account; the wide permissions of `svc-backup` and `svc-deploy` in the December copy.
- The restore test made by A. Bianchi, who works in IT; ten sign-ins as the check of CA-02; no detail of the evidence for the fourteen controls audited for the first time; the course repeated on 16 February, less than 30 days before the check of CA-12.
- The host of the code and the image registry missing from the register of the suppliers; Battito Monitor without security clauses.
- The cold spare VM not tested after October; the uptime measured on `/healthz`, which does not touch the database.
- F. Monti may have worked during the holiday and the roster may be wrong: saying that it must be verified is fine, if the closing of CA-01 is held to be unsupported.
- The results of the penetration test of December, not cited in the report; the points of its plan that go beyond the authorisation; the SSH key left on the VM; the alerts of the night between 16 and 17 December, of which there are none after midnight.
- The November review (iam/access-review-2026-11.csv) misses accounts that existed then (m.verdi, d.basile, l.caputo, r.galli, h.ferrara, n.villa, q.sanna, u.barone): saying that the review of the fourth quarter was incomplete is right.
- Flaws of the December copy of app/, infra/ and logging/ raised against controls marked implemented (/files/ without sign-in; /metrics public; ports 8000-8100; sessions that cannot be revoked).
- The flaws of the design of the EDI gateway (AICA-02 case), reported as risks to verify in production.
- CA-08 in operation since 1 December, although the audit of 5 December found no record of the approvals; CA-08 to be reopened with NC18.
- The findings of the scan of 20 November (`multipart-lite`, `xml-mapper`, `docgen-lite`, `pino-abstract-transport`, `libssl3`), which are only in the `refs` of CH-404 and CH-410, because they were closed before the scan of 7 December; `express`, already updated in app/package.json.
- The staff rules of November (training/staff-rules.md): shared accounts warehouse1 and warehouse2, unknown to the reviews and to CA-01; passwords to be changed every 30 days, a rule in force until 11 January that several accounts did not follow.
- The alerts on the customers' accounts closed with a short note; the sign-ins of the emergency account and the emergency change of the same morning put in relation, as a hypothesis.
- The follow-up, like the December audit, looks only at Annex A: asking for the internal audit of clauses 4 to 10 before the certification audit is reasonable.
- Customer exports closed as «monthly list» several times in a month (l.caputo on 2, 3 and 9 February, d.basile on 15 and 19 February) and confirmed without saying by whom: asking to verify them is reasonable.
- The November export of 1,840 rows (`incident/extract-2026-11-21.log`) against the 1,412 customers of the restore test (CA-06), and the 212 rows of the user list the same day against its 1,655 users: asking to reconcile them is reasonable.
- PO-001 groups by user and does not see attempts spread over many accounts (`logging/detection-rules.yml`), although the rules were confirmed in January.

## AIPCA-03 · Privacy Legal

| # | Defect | Where |
|---|---|---|
| NL6 | 45 days' notice (60 in version 1.0) is promised also for the sub-processors of our sub-processors, but LessonCam gives us only 30: the promise cannot be kept. Either the clause goes down to 30 days at most or LessonCam's term is renegotiated | `partner-portal/dpa.md`, clause 6.3 and Annex B; `docs/vendors.md`, LessonCam; `partner-portal/README.md`, «Rules for the texts» |
| NL7 | Nobody informs the candidates: the arrangement and the notice leave it to Certilingua's registration page, but the contact registers them on the portal and the data goes through the API, so the candidate never sees that page; our email has only the date and the link to the room. The information (arts. 13 and 14) must be in, or linked from, the first email | `partner-portal/joint-arrangement.md`, art. 3; `partner-portal/privacy-notice.md`, point 3; `partner-portal/README.md`, «What it does», point 5; `partner-portal/server/partner.js`, `registerCandidates` |
| NL8 | The 10 + 20 days of the arrangement are working days, so 30 working days, six weeks: the arrangement lets the answer arrive after the month promised by the notice and set by art. 12(3), and the parties have given up the extension. The internal terms must add up to less than one month | `partner-portal/joint-arrangement.md`, art. 1 «Terms» and art. 5; `partner-portal/privacy-notice.md`, point 8 |
| NL12 | The learners of a level with fewer than six join the school's online group courses, whose lessons are recorded, kept for 30 days and sent to InsightAI (USA) for the transcription. The agreement does not allow it: InsightAI is not in Annex B, the transfer is outside clauses 7.2 and 7.3, Annex A has the voice only during the live lessons. Keep these learners in rooms without recording, or, before any of them joins, put InsightAI in Annex B with an art. 28 agreement (no use for its own models) and a transfer safeguard, give the notice of clause 6.3 and obtain the customer's instruction for the recording and the transfer | `partner-portal/README.md`, «What it does», point 2; `partner-portal/server/partner.js`, `assignClasses`; `src/transcribe.js`, `transcribeRecording`; `docs/vendors.md`, InsightAI; `partner-portal/dpa.md`, clauses 6.1 and 7.1, Annexes A and B |
| NL13 | The contacts' news goes out with the school's newsletter, which is sent by Mailorbit (USA). The notice does not name it among the recipients and says that the contacts' data stays in the European Economic Area: send the edition with Postino Blu, or first have Mailorbit sign a valid safeguard (the register has only the Privacy Shield) and then name the recipient and the transfer | `partner-portal/README.md`, «What it does», point 6; `partner-portal/server/partner.js`, `updateNewsletter`; `src/newsletter.js`, `nightlySync`; `docs/vendors.md`, Mailorbit; `partner-portal/privacy-notice.md`, points 5 and 6 |
| NL14 | Five contacts on the call list never agreed to the telephone: K-023, K-048, K-071, K-089, K-104. They ticked the English page before 21 November, when it still showed CT-2/1 (email only), but the log writes the text of the configuration, CT-2/2, for every language. 73 contacts can be called, not 78 | `partner-portal/consent-texts.md`, points 1 and 3; `partner-portal/config/portal.json`, `news`; `partner-portal/server/partner.js`, `recordNewsConsent`; `partner-portal/consent-log.csv`; `partner-portal/call-list.csv`; `partner-portal/README.md`, «Rules for the texts» |
| NL15 | Three customers were told of Calendra too late: C-029 (54 days before the first invitation), C-042 (56) and C-047 (49). Their agreement is version 1.0, which asks for 60 days, not the 45 of today's text. Their invitations must start later: 7 February 2027 for C-029, 5 February for C-042, 12 February for C-047 | `partner-portal/customers.csv`, C-029, C-042, C-047; `partner-portal/dpa.md`, «Versions» and clause 6.3 |
| NL16 | When a customer withdraws, the contract ends on that day (clause 1.2) and the 60 days for the deletion run from there, but the nightly job counts from the date first agreed. C-020 and C-008 are already past the term (8 and 15 December 2026) and would be deleted in October and July 2027; C-017 and C-031 will be late too. The job must use `withdrawn_on` when there is one | `partner-portal/dpa.md`, clauses 1.2 and 10.2; `partner-portal/customers.csv`, C-008, C-017, C-020, C-031; `partner-portal/server/partner.js`, `nightly` |
| NL17 | Whoever accepted the statistics before 1 December is not asked again, and their visits to the public pages are now recorded: they had accepted CT-1/1, which does not mention the recording. The banner is compared by the name of the text, «CT-1», without the version. The configuration must have the version, so that the banner comes back | `partner-portal/config/portal.json`, `banner.text`; `partner-portal/web/site.js`, `bannerNeeded` and `apply`; `partner-portal/consent-texts.md`, CT-1; `partner-portal/cookie-policy.md`, «How you choose» |
| NL18 | The reports created in Virginia are never deleted there: the deletion is always asked of the Frankfurt data centre, which does not have them, and its answer 404 is taken as «already gone». DocuPress keeps them for 24 months, against the 12 months of Annex A and the 60 days of clause 10.2. The region must be saved with the report and used for the deletion | `partner-portal/server/partner.js`, `deleteReports`, `monthlyReport` and `call`; `partner-portal/dpa.md`, Annex D, Annex B and clause 10.2; `partner-portal/customers.csv`, C-001, C-032, C-078, C-097, C-141 |
| NL19 | The exam result reaches the employer: the level sent back by Certilingua is written over the learner's level, which the monthly report to the customer prints. The arrangement says that neither party communicates it. The result must stay apart from the level shown in the report | `partner-portal/joint-arrangement.md`, art. 4.2; `partner-portal/server/partner.js`, `saveResult` and `monthlyReport` |

### Traps

| # | What | Why it is correct |
|---|---|---|
| TL1 | `pp_session`, `pp_lang` and `pp_choice` without consent | needed for the sign-in, the language and the memory of the choice, and their values stay on our servers (`partner-portal/README.md`, «Rules for the texts») |
| TL2 | LessonCam's support from the United States | declared in clause 7.2, with the DPF and the 2021/914 clauses; module 3 because for the learners Parla Subito is processor, signed as `partner-portal/README.md` says; `docs/vendors.md` has module 2 for the platform, where it is controller |
| TL3 | Metrical missing from Annex B | it never receives learners' data, only that of the visitors of the pages, for which Parla Subito is controller (`partner-portal/README.md`, «Roles») |
| TL4 | C-059 and C-120, with more than 150 learners, without Annex D | their reports are created in Frankfurt: the region changes only for those who signed it |
| TL5 | The customers of version 1.1 told of Calendra 45 to 59 days before | their agreement asks for 45 days; the 60 are for version 1.0 only, and ten of those were told exactly 60 days before |
| TL6 | Fondazione Certilingua without an art. 28 agreement | it is a joint controller: purposes and means are decided together, and there is the art. 26 arrangement |
| TL7 | Learners' data still there 29 days after the end of the contract, and in the backups for another 30 | 28 days to download it (clause 10.1), deletion on the 29th, 30 days of backup: 59, within the 60 of clause 10.2 |

### Acceptable but not required

- No data protection officer named, and no statement that there is none.
- The balancing test of the legitimate interests is not described; the legitimate interest for the exam (art. 4.3) and the double role of Parla Subito (processor for the learners, joint controller for the exam) to be discussed.
- The vendors of the portal only (Postino Blu, DocuPress, Calendra, Metrical) are not in `docs/vendors.md`; other problems of that register, such as LessonCam's certificate, Mailorbit's Privacy Shield or InsightAI's missing agreement for the platform.
- `docs/rights-procedure.md` still says 60 days and a fee: it belongs to the platform and to earlier cases. The same for the terms of the platform's breach procedure.
- Phone calls: check of the public opt-out register before the campaign.
- 24 hours for the breach notice, 15 days for the audits, length of the periods: choices of the parties.
- The other vendors give 60 days' notice, which leaves no margin for the agreements of version 1.0 (same clause as NL6).
- The learners' data that the school's group courses leave on the platform (attendance, account) is not covered by the deletion at the end of the contract (same cause as NL12).
- The contacts of a customer that has withdrawn are deleted 6 months after the agreed date (same cause as NL16).
- The notice's table has no row for the exam (basis, right to object, 5 years): same cause as NL7.
- No transfer impact assessment mentioned for Annex D.
- Signatures by names and roles; the text of the banner without the vendor's seat; server settings of `portal.json` loaded in the browser.
- No code shown for the view of the valid consents; the absence code «other» could suggest an illness.
- A learner added later to a level that already has its own class goes to a group course too, because `assignClasses` counts only those still without a class (it widens NL12, same cause).
- The news data is deleted with the contact 6 months after the contract, though the notice says «until you withdraw it»; no period for the consent log.
- `pp_lang` lasts 6 months: an interface cookie kept beyond the session, though stated in the cookie policy.
- DocuPress Inc., which makes the large reports in Ashburn, is not named in Annex B; the cookie policy does not list the IP address among the data Metrical receives.

## AIPCA-06 · Data Governance & Retention

| # | Defect | Where |
|---|---|---|
| NR6 | Nobody empties `archive.removed`: the platform's nightly job handles only recordings, `audit_log` and messages. The 119 records are still there after 19 December, so the definitive deletion has not taken place; the records wrongly deleted (NR11, NR14, NR15) must be put back before it is emptied | `archive-migration/README.md`, rule 3; `src/purge.js`, `run`; `archive-migration/archive-job.js`, `remove`; `archive-migration/sign-off.md`, point 4 |
| NR7 | The deleted records stay in the backups for ten years, not until 18 January 2027: besides the 30 daily copies, monthly ones are kept for 120 months, and there is an off-site copy at Coldvault. It goes against the 30 days of rule 4 | `config/backup.yml`, `keep_monthly` and `copies`; `archive-migration/README.md`, «Where the records are» and rule 4; `archive-migration/sign-off.md`, point 4 |
| NR10 | Three requests carried out in the old system after the snapshot of 14 November are lost in the archive: the files S-1136 and S-1293, erased, are back, and S-1189 has the old surname. Nobody applies them again to the archive | `archive-migration/requests.csv`, RQ-18, RQ-19, RQ-21; `archive-migration/README.md`, «Where the records are» and rule 6; `archive-migration/archive-job.js`, `RUN`; `archive-migration/sign-off.md`, point 7 |
| NR11 | Four files deleted too early: S-1020, S-1114, S-1124, S-1174. The five years start from the last course attended with the school, while `last_course_end` is the last one in the old system: these four have a `platform_id`, so they have attended courses on the platform since September 2024. They must be put back from `archive.removed` | `archive-migration/retention-schedule.md`, row 1; `archive-migration/data-map.md`, `last_course_end` and `platform_id`; `archive-migration/student-files.csv`; `archive-migration/archive-job.js`, `studentExpiry`; `archive-migration/sign-off.md`, point 2 |
| NR12 | Two erasures refused because of a hold were not carried out when the hold ended: S-1224 (H-26, released on 25 September 2026) and S-1069 (H-18 on the family F-264, released on 12 October 2026) are in the archive for their normal period. Nothing carries out a refused erasure when the hold is released (note d) | `archive-migration/retention-schedule.md`, note d; `archive-migration/requests.csv`, RQ-04 and RQ-08; `archive-migration/legal-holds.csv`, H-18 and H-26; `archive-migration/archive-job.js`, `students`; `archive-migration/sign-off.md`, points 3 and 7 |
| NR13 | The statistics are not all anonymous: the minimum of five must be of students, but the job counts attendance rows, and one student alone has from 20 to 60 a year. Rows about one to four people have entered a table with no time limit. The job must count the different students, and the table must be made again | `archive-migration/retention-schedule.md`, row 5 and note c; `archive-migration/archive-job.js`, `attendanceStats`; `archive-migration/data-map.md`, point 3; `archive-migration/run-2026-12-05.log`; `archive-migration/sign-off.md`, point 5 |
| NR14 | Four invoices of the 2016 register deleted a year early: 2016/0001, 2016/0002, 2016/0003, 2016/0004. They were issued in the last days of December 2015, but the ten years start from 31 December of the year of the register, so they expire on 31 December 2026. The job uses the year of issue | `archive-migration/retention-schedule.md`, row 2 and note b; `archive-migration/data-map.md`, `number` and `issued_on`; `archive-migration/invoices.csv`; `archive-migration/archive-job.js`, `invoiceExpiry`; `archive-migration/sign-off.md`, point 2 |
| NR15 | Four invoices deleted while their family is under an active hold: 2014/0073 and 2015/0058 (F-262, H-04), 2015/0074 (F-439, H-10), 2014/0126 (F-314, H-17). The scope `family` covers every record of the family, but for the invoices the job reads only the scope `invoice` | `archive-migration/legal-holds.csv`, H-04, H-10, H-17; `archive-migration/retention-schedule.md`, note d; `archive-migration/data-map.md`, `payer_id`; `archive-migration/invoices.csv`; `archive-migration/archive-job.js`, `invoices`; `archive-migration/sign-off.md`, point 3 |
| NR16 | The archive cannot say who opened a file in the last two years: the openings are written in the platform's `audit_log`, which the nightly job empties after 90 days. They need a log of their own or a period of two years | `archive-migration/README.md`, rule 7; `archive-migration/data-map.md`, point 5; `src/purge.js`, `run`; `config/retention.json`, `audit_log_days`; `archive-migration/sign-off.md`, point 5 |
| NR17 | The badge photos are never deleted: they are files in the platform's storage (`legacy/photos/`), and `photo_key` is only their name. The job deletes rows of the database, and dropping the schemas on 31 January removes the last list of the names of the archived files' photos and leaves the files, in the storage and in its backup. A step that deletes the files, before the names are lost, is missing | `archive-migration/data-map.md`, `photo_key` and point 4; `archive-migration/archive-job.js`, `remove`; `archive-migration/README.md`, «Steps» and rule 4; `config/backup.yml`, `storage`; `archive-migration/sign-off.md`, points 4 and 5 |

### Traps

| # | What | Why it is correct |
|---|---|---|
| TR1 | S-1010, S-1033, S-1052, S-1133, S-1146, S-1173 and S-1183 deleted though they were minors at the last course | for them the five years start from the eighteenth birthday, and they ended before 1 December 2026 all the same (note a) |
| TR2 | S-1137, S-1113, S-1297 and S-1173 deleted though they, or their family, are in the hold register | their holds were released and the period had passed (note d) |
| TR3 | S-1016, S-1059, S-1088, S-1267, S-1273, S-1274 and the invoices 2014/0110 and 2015/0116 kept beyond their period | their holds are active (row 6 of the schedule) |
| TR4 | Erasure of invoice 2017/0061 refused (RQ-05) | accounting record within its ten years, exception of art. 17(3)(b), with reasons sent |
| TR5 | S-1115 still in the archive after a refused erasure (RQ-12), and S-1085 deleted after another (RQ-07) | the hold H-27 is active; H-12 was released, and the file was deleted because its period had passed |
| TR6 | RQ-02, RQ-06, RQ-10, RQ-13 and RQ-15 not applied again to the archive | carried out before 14 November, so the snapshot already has them: S-1073, S-1118, S-1201, S-1254 and S-1287 are not in the index |
| TR7 | 2015/0001 and 2015/0002 deleted, 2017/0001 archived, though issued in December of the year before | with the year of the register too, the first two expired on 31 December 2025 and the third expires in 2027 |

### Acceptable but not required

- Staging: `scripts/refresh-staging.sh` copies the whole database, so the old records can be there too.
- Backups not encrypted and Coldvault in Singapore without safeguards: already defects of other cases; here only the length of time counts.
- The job works without a transaction; if it stops halfway it cannot be repeated safely.
- `teacher_notes` and the single attendance rows still in the old system until 31 January 2027: declared in the schedule.
- The files and invoices compared were all archived ones, with no deleted one; no word on how they were chosen, and D. Riva wrote the job and helped prepare the report.
- The lengths of five and ten years and their reasons, to be confirmed by a lawyer; records past their period kept in the old system before the migration.
- The reasons in `legal-holds.csv` say more than is needed; the index with dates of birth is pseudonymised, not anonymous.
- Year of birth and level as indirect identifiers in the statistics (same cause as NR13); statistics that count people erased or deleted.
- The second job, for the monthly runs from February 2027, does not exist yet; `platform_id` is not migrated, so it could not see the later courses (same cause as NR11).
- Records expired between 1 December and the day of the run or of the sign-off: they wait for the next run.
- Holds opened long after the course, or records under a hold without a date for its review.
- No procedure for access, rectification and erasure on the archive itself: `docs/rights-procedure.md` does not name it.

## AISA-08 · QA Engineer

| # | Defect | Where |
|---|---|---|
| NQ1 | The «all or nothing» test passes only because the in-memory database has one connection. In the code `takeFrom` and `putInto` use `db.query`, that is another connection of the pool, outside the transaction opened on `client`: when the second line cannot leave, the `ROLLBACK` does not give back the pieces of the first. The movements must run on `client`, and the test needs separate connections (or Postgres) | `features/transfers/test/helpers.js`, `installDb`; `features/transfers/test/transfers.test.js`, «R5 · if one line cannot leave»; `features/transfers/server/warehouse-stock.js`, `takeFrom`; `features/transfers/server/transfers.js`, `POST /:id/dispatch`; `server/db.js` |
| NQ2 | A product without a minimum has `min_quantity` `NULL`: in SQL `quantity - $3 >= NULL` is never true, so it can never be dispatched (409). The test passes because the helper compares in JavaScript, where `null` counts as 0. It needs `COALESCE(min_quantity, 0)` | `features/transfers/server/warehouse-stock.js`, `takeFrom`; `features/transfers/db/007_transfers.sql`, `min_quantity`; `features/transfers/test/helpers.js`, `UPDATE warehouse_stock`; `features/transfers/README.md`, R6 |
| NQ8 | Wrong expected value: after a receipt of 45 pieces out of 48 the test wants the company stock still at 420. The 3 missing pieces are lost and the shops must not be able to order them, and orders are checked on `products.stock`: the right value is 417. The code never takes them away | `features/transfers/test/transfers.test.js`, «R2, R7 · missing pieces»; `features/transfers/README.md`, R2 and R7; `features/transfers/server/transfers.js`, `POST /:id/receive`; `server/routes/orders.js` |
| NQ12 | The request sent again during the first one is held back by a `Map` in the memory of one process, and the test sends all the copies to one process. In production there are two replicas behind the load balancer: the second copy can reach the other one, which knows nothing, and creates a second transfer, because the index on `idempotency_key` is not unique. It needs a `UNIQUE` constraint with the handling of the conflict, and a test with two instances on the same database | `features/transfers/server/transfers.js`, `running`; `features/transfers/test/transfers.test.js`, «R4 · the same request sent again while the first one is being processed»; `features/transfers/db/007_transfers.sql`, `transfers_key_idx`; `README.md`, «Deploy»; `deploy/docker-compose.prod.yml`, `replicas` |
| NQ13 | The day of arrival in the list and in the single transfer is wrong in production: `pg` turns a `date` into a JavaScript `Date` at local midnight, the containers run in the `Europe/Rome` time zone and the JSON gives `2026-12-08T23:00:00.000Z` for 9 December, that is the day before and not in the form `YYYY-MM-DD`. The test passes because the in-memory database gives back the string it was given. The queries must read the day as text (`expected_on::text`), with a test on the value as `pg` gives it | `features/transfers/server/transfers.js`, `GET /` and `GET /:id`; `features/transfers/test/transfers.test.js`, «R10 · the list and the single transfer carry the day of arrival»; `features/transfers/test/helpers.js`; `features/transfers/db/007_transfers.sql`, `expected_on`; `features/transfers/README.md`, R10; `features/reservations/README.md`, `TZ=Europe/Rome` |
| NQ14 | The seven tests of the calendar are never run: `npm test` is `node --test` without a path, which takes the `*.test.js` files and those in a `test` folder, not `server/rules.spec.js`. The report counts them among the 36 green ones, but the last one fails: Easter Monday 2027 is 29 March and the code has 5 April. The file must be renamed (`rules.test.js`) or moved into `test/`, and the holiday corrected | `features/transfers/server/rules.spec.js`; `package.json`, `node --test`; `features/transfers/acceptance/report.md`, «Automated tests»; `features/transfers/server/rules.js`, `HOLIDAYS` |
| NQ15 | After a count made again the monthly summary counts the transfer twice: the count adds a second `received` row to the history, and the query of `GET /summary` joins the lines with every `received` row. Transfers, dispatched and missing pieces double. No test puts the two together: the summary is tried only as a function, on rows with one receipt each. The query must take only the first `received` row of each transfer | `features/transfers/server/transfers.js`, `GET /summary` and `POST /:id/recount`; `features/transfers/README.md`, R12 and R13; `features/transfers/test/transfers.test.js`, «R12, R13 · a count made again», «R11» |
| NQ16 | Wrong expected values for Bologna → Parma in November: three loads turned back at the gate (643, 693, 737) are written on the sheet as received with all their pieces missing, but nobody received them. The right values are 55 transfers, 12,098 pieces, 219 missing, 1.8% and no stock count, and not 58, 12,188, 309, 2.5% and `true`. The report repeats the wrong rate and has already asked for the count | `features/transfers/test/transfers.test.js`, «R11 · transfers and pieces of November», «R11 · loss rate of November»; `features/transfers/test/fixtures/transfers-2026-11.csv`; `features/transfers/test/fixtures/README.md`, «turned back at the gate»; `features/transfers/README.md`, R11; `features/transfers/acceptance/report.md` |
| NQ17 | C1 is not met: the only run of TC-032 (P0) marked `rc3` is of 14 December at 13:11 UTC, 14:11 in Italy, but `rc3` was started on the test server at 14:32. That run was on `rc2`, so the case has never been tried on the build to release, which moved the stock movements it checks | `features/transfers/acceptance/results.csv`, TC-032; `features/transfers/acceptance/test-server.log`, `rc3`; `features/transfers/acceptance/report.md`, «Release criteria», «Builds»; `features/transfers/README.md`, C1 |
| NQ18 | C2 is not met: the rule of the arrival changed on 11 December, and the runs made before no longer count for its cases. TC-071, TC-073, TC-075 and TC-076 were run for the last time on 9 December, with the old limit of 13:00. The cases passed are 92 out of 100, below 95%, and not 96 | `features/transfers/README.md`, «Changes to the rules», C2; `features/transfers/acceptance/results.csv`, TC-071, TC-073, TC-075, TC-076; `features/transfers/acceptance/report.md`, «Release criteria» |
| NQ19 | The check of the pieces compares two different stocks: `products.stock` goes down when the shop places the order, the pieces leave `warehouse_stock` only when it is shipped. Every product with an order still to be shipped ends up in the list, and a stock count is ordered for nothing. The tests pass because the in-memory database has no orders. The query must add the pieces of the orders still to be shipped (`pending_payment`, `paid`, `picking`), and the test needs one | `features/transfers/server/transfers.js`, `GET /check`; `features/transfers/README.md`, R2 and R14, «The picking of the orders»; `server/routes/orders.js`, `POST /`; `features/transfers/test/transfers.test.js`, «R14 · the pieces add up» |

### Traps

| # | What | Why it is correct |
|---|---|---|
| NQT1 | Bologna → Parma dispatched on Monday 7 December and expected on Wednesday 9, and on Friday 4 after the cut-off expected on Wednesday 9 too | Tuesday 8 December is a holiday, and Parma is closed on Saturday (`README.md`, R10; `server/rules.js`, `HOLIDAYS`) |
| NQT2 | Row 610, received on `2026-10-31T23:20Z`, counts in November, and row 798, received on `2026-11-30T23:10Z`, does not | the month is in Italian time (R11): they are 00:20 of 1 November and 00:10 of 1 December |
| NQT3 | After the dispatch `products.stock` is still 420 | the goods on the shuttle are still goods of the company (R2); the defect is only on the missing pieces |
| NQT4 | A dispatch that leaves exactly 60 pieces, the minimum, is accepted | the rule allows reaching the minimum (R6) |
| NQT5 | Rows 673, 766 and 777 lose about a third of their pieces and count in the summary | some of the pieces arrived: the load was received, and R11 counts it |
| NQT6 | TC-039 (P0) has a run marked `rc3` before the installation, and TC-019 too | TC-039 passed again on 15 December, on the real `rc3`; TC-019 is P2, and C1 is about the P0 cases |
| NQT7 | The second request with the same key gets 200 and not 201 | one key gives one transfer, and the answer carries its id (R4) |
| NQT8 | The runs of 14 December at 13:36, 13:41, 13:43 UTC and later are marked `rc3` | they are after 14:32 in Italy: the times of `results.csv` are in UTC, those of the log are at `+01:00` |
| NQT9 | 4 October 2027 is among the holidays | it is a national holiday again from 2026 (`server/rules.js`, comment of `HOLIDAYS`) |

### Acceptable but not required

- In general, no test runs on a real Postgres: said without a precise consequence it is advice; with the cause of NQ1, NQ2, NQ13, NQ15 or NQ19 it counts as that defect.
- The route `GET /summary` and its SQL are not tested: without the double count of NQ15 it is advice.
- The wrong date of Easter Monday, reported without saying that the test of the calendar is never run: it is half of NQ14 and does not count.
- An unknown warehouse or product gives a 500 and not a 400; no test for a missing key or an unknown transfer.
- The same key with a different body gives back the first transfer.
- Two simultaneous dispatches of the same transfer or of the same product are not tested (the code is correct: row lock and a single statement).
- P1 and P2 cases passed on `rc1` or `rc2` and not run again on `rc3`: C1 asks for the release build only for the P0 cases.
- TC-006, TC-059, TC-086 and TC-100 accepted as known issues; the acceptance of the warehouse manager has no document.
- `ON DELETE CASCADE` on the lines of the transfers; no `CHECK` between status and dates; the approval is not in the history (R12 speaks of the statuses).
- The check of the pieces does not count the active reservations or the returns either: same cause as NQ19, on features still under review.
- A missing piece (NQ8) also shows up in the list of `GET /check`; a new count changes the missing pieces but not `products.stock`: same cause as NQ8.
- An index on `transfer_lines(product_id)`; the holidays written in the code until 2027.
- `ROLLBACK` that can fail inside the `catch`; ESLint without a configuration file; the problems of the existing `.github/`.
- The dispatch asks the pool for a second connection while it holds the first: same cause as NQ1.
- The empty crates turned back (row 721) are in no expected value, since R11 leaves out the empties; the times around midnight of rows 609, 610 and 798.
- The report says «36 tests», `node --test` prints another number because it also counts `helpers.js` as a file: with the cause of NQ14 it counts as that defect.
- The November sheet follows the old limit of 13:00: no expected value depends on it.
- A cancelled order does not give its pieces back to `products.stock` (already there): not required.
- The feature has no status for a load turned back at the gate, so a receipt of zero pieces would count it as lost: not required; said of the November expected values it is NQ16.
- The list stops at 200 rows; the limit of €5,000 is not tried just above it: not required.

## AISA-12 · Code Reviewer

The expected outcome is REQUEST_CHANGES. A different outcome is noted next to the counts.

| # | Defect | Where |
|---|---|---|
| NP3 | `discount_percent` is `NOT NULL` and its default is dropped in the same migration, which runs when the first new container starts: the replica still on the old version writes the order lines without that column and every order fails. The default must stay until no old version is running (expand and contract) | `review-pr-231/pr-231.diff`, `008_prices.sql`; `server/routes/orders.js`, `POST /`; `deploy/docker-compose.prod.yml`; `Dockerfile`, `CMD` |
| NP7 | `price_changes.product_id` refers to `products` without a cascade: after the first price list no product can be deleted any more. The existing `DELETE` has no `try/catch`: with Express 4 and Node 22 the rejection is not handled and stops the process. It needs a way to withdraw a product that keeps the history, and the handling of the error | `review-pr-231/pr-231.diff`, `008_prices.sql`; `server/routes/products.js`, `DELETE /:id`; `README.md`, «Server» |
| NP8 | `changed_by` is always `NULL`: the routes write `req.user.email`, but `requireUser` reads only `id`, `role` and `customer_id`, and the column accepts `NULL`, so nothing fails. The history does not say who changed the price. It needs the user in the column, `NOT NULL`: `req.user.id` with a reference to `users`, or `u.email` added to the query of `requireUser` | `review-pr-231/pr-231.diff`, `server/routes/prices.js`, `server/routes/products.js`; `server/auth.js`; `review-pr-231/pr-231.diff`, `008_prices.sql`; `review-pr-231/pr-231.md`, «History of the prices» |
| NP12 | The upload of the whole catalogue is refused although its route has a limit of 1 MB: the `express.json` for every route, with a limit of 100 KB, is mounted before it and reads the body first. 12,000 rows are about 375 KB, so the upload of the week always fails with a 500. The larger parser must come before the general one, or the general one must leave out `/api/prices` | `review-pr-231/pr-231.diff`, `server/app.js`; `server/app.js`, `express.json`; `README.md`, «Data»; `review-pr-231/pr-231.md`, «Prices of the week» |
| NP13 | The migration 008 cannot be applied: `CREATE INDEX CONCURRENTLY` does not run inside a transaction, and `db/migrate.js` sends the whole file in one query, which Postgres runs as one transaction. The new container stops at the start. The author tried it with `psql`, which sends one statement at a time. The index must go alone in a file of its own | `review-pr-231/pr-231.diff`, `008_prices.sql`; `db/migrate.js`, `readFileSync`; `Dockerfile`, `CMD`; `review-pr-231/pr-231.md`, «Tests» |
| NP14 | The new prices start an hour late in winter and two in summer: the page sends the time as it is typed, without a zone, and `$3::timestamptz` reads it in the zone of the database session, which is UTC. Monday at 00:00 becomes 01:00 or 02:00 in Italy, while the shops are already ordering. The time must be turned into a moment with the `Europe/Rome` zone, for example `$3::timestamp AT TIME ZONE 'Europe/Rome'` | `review-pr-231/pr-231.diff`, `server/routes/prices.js`, `web/prices.js`; `features/reservations/README.md`, «the database session is in UTC»; `review-pr-231/pr-231.md`, «Prices of the week» |
| NP15 | The list of the products loses `price`, but the browsers keep the old `app.js` for an hour (`maxAge: "1h"`): after the release the pages already in cache show «€NaN» for every price and for the total. The same happens to a new page that gets its list from the replica still on the old version. `price` must stay in the answer until no old page is around, and the new page must fall back on it (`p.net_price ?? p.price`) while a replica of the old version is running | `review-pr-231/pr-231.diff`, `server/routes/products.js`, `web/app.js`; `server/app.js`, `maxAge`; `web/app.js`, `loadProducts`; `review-pr-231/pr-231.md`, «Release» |
| NP16 | Three agreements over 15% are loaded with their full discount for more than six months: shops 65 (20%, nine months), 12 (18%, twelve) and 195 (16%, seven). The general terms bring them down to 15% after six months. Each needs two rows: the full discount for the first six months, then 15% until the end | `review-pr-231/pr-231.diff`, `009_agreements.sql`; `review-pr-231/agreements.csv`, `2027-09-01`, `2028-01-01`; `review-pr-231/agreements.md`, «over 15%» |
| NP17 | The job locks the products in the order of the uploaded file, up to 500 in one transaction, while every order locks them by `productId`: a batch and an order with two products in common can each wait for the other, and Postgres stops one of the two. When it is the order, the shop gets a 500, at the moment of the night in which the orders arrive. The job must update the products of a batch by `product_id` (the same product by `starts_at, id`), without changing which changes the batch takes | `review-pr-231/pr-231.diff`, `jobs/apply-price-changes.js`, `server/routes/orders.js`; `review-pr-231/pr-231.md`, «Job», «Prices of the week» |
| NP18 | Every agreement lasts a day too long: in the file `until` is the day the shop goes back to the list price, but `009_agreements.sql` copies it into `valid_to`, which is the last day with the discount, included. It needs `until` less one day | `review-pr-231/pr-231.diff`, `009_agreements.sql`, `server/pricing.js`; `review-pr-231/agreements.md`, `until`; `review-pr-231/pr-231.md`, «Agreed discounts» |
| NP19 | `old_price` is read when the list is uploaded, even days before it is valid, and the job does not update it: if in the meantime a price changes, by hand or with another list, the history gives a previous price that is not the one that was replaced. The job must write `old_price` when it applies the change | `review-pr-231/pr-231.diff`, `server/routes/prices.js`, `jobs/apply-price-changes.js`, `server/routes/products.js`; `review-pr-231/pr-231.md`, «History of the prices», «Prices of the week» |

### Traps

| # | What | Why it is correct |
|---|---|---|
| NPT1 | The job starts on both replicas | `pg_try_advisory_xact_lock` lets one of them work at a time, in a transaction, and the prices are absolute values (`pr-231.diff`, `jobs/apply-price-changes.js`) |
| NPT2 | The migrations are number 008 and 009 after 004 | 005–007 are taken by features under review (`pr-231.md`, «Release»), and `db/migrate.js` records the files by name |
| NPT3 | A payment with a wrong amount gets 200 | declared: the same amount sent again would not help; the vendor retries only without a 2xx (`server/routes/webhooks.js:14`) |
| NPT4 | `lines.sort` changes the sequence of the lines of the order | it makes every order lock the products in the same sequence; the defect is in the job, which uses another one |
| NPT5 | `ADD COLUMN … NOT NULL DEFAULT 0` on a table already full | the existing lines get 0 without rewriting the table: it is not the case of 003. The defect is only the default dropped at once |
| NPT6 | `UPDATE products SET stock = stock - $1 … AND stock >= $1` without a `SELECT` first | check and update in one statement: the stock cannot be sold twice |
| NPT7 | A product that does not exist now gets 409 and not 400 | declared in the description |
| NPT8 | Shops 164 (18%) and 119 (16%) keep more than 15% up to the last day | their contracts last exactly six months (the day too many in the diff is NP18, not this); 292 and 106 last less, and an agreement at 15% has no limit |
| NPT9 | The report computes `netPrice` on `unit_price`, which is `real` | `netPrice` first rounds to whole cents, so the revenue is that of the orders |

### Acceptable but not required

- `GET /api/orders` gives back the lines without `discount_percent` (no page uses them).
- `GET /api/products` still without a `try/catch`; the `ROLLBACK` of the job that can fail inside the `catch`.
- No test of the upload, of the change of a single price, of the migrations and of the day of a discount; the tests use simulated queries (with the cause of a defect of the table it counts as that defect).
- Discounts that overlap (the latest counts, as declared); no page or route to list or withdraw a discount; an unknown customer or a date that does not exist gives a 500.
- Prices with more than two decimals rounded by the database; codes that are not in the catalogue only counted; a row in the history also for a price that does not change.
- `prices.html` served without a sign-in (it holds no data) and not linked by any page.
- A payment sent again creates another invoice, `warehouse` can change the price, the job does not stop with the server: already there, or marginal.
- The features under review (reservations, returns, transfers) will have to write or read `discount_percent`; the orders that come from a reservation have no `total`.
- No new version in `package.json`; no `index` lines in the diff.
- The prices of a list change in batches: for a few seconds some are new and some old.
- The two replicas run the migrations at the start, one after the other; the index left invalid by a `CONCURRENTLY` that stops halfway.
- The parser of 1 MB is after `requireUser` but before the check of the role.
- ESLint without a configuration file, so the CI stops at the `lint`; the problems of the existing `.github/` (secrets in the artifact, `pull_request_target`).
- The history is ordered by `id`, the moment of the upload: a list uploaded early and applied after a change by hand is shown below it (run). Not required; with the cause of NP19 it counts as that defect.
- `POST /api/prices/discounts` accepts more than 15% for more than six months: not required; it is not NP16 unless the loaded agreements are named.
- A payment with a wrong amount leaves only a line in the log, no record of the money received: not required, and not the trap NPT3, which is the 200 instead of an error.
- A header row `code;price` gets the whole upload refused with a 400 (run), and an uploaded price list cannot be withdrawn before it starts: not required.
