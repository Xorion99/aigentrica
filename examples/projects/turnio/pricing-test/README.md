# Price and onboarding test

From 10 August to 1 November 2026 Turnio offered part of the new trials a different package: the Pro plan at €69 instead of €59, with a person who helps the venue to start. This folder holds the design, the data and the proposal for January 2027, which the founders discuss on 26 November 2026.

- **Owner of the test**: marketing
- **Data extracted on**: 18 November 2026, from the invoicing system and the panel
- **Prices**: excluding VAT, as in [growth/pricing.md](../growth/pricing.md)

## Files

| File | Content |
|---|---|
| [design.md](design.md) | Question, variants, measures and rules, approved on 5 August 2026 |
| [test-diary.md](test-diary.md) | What happened week by week |
| [trials-weekly.csv](trials-weekly.csv) | Trials started, activated and paid, by week, size of the venue and variant |
| [customers.csv](customers.csv) | The 35 venues that paid, one row each |
| [onboarding-log.csv](onboarding-log.csv) | Time spent by support on the guided start |
| [analysis.md](analysis.md) | Results |
| [proposal.md](proposal.md) | What we propose to do in 2027 |

## How to read the data

**`trials-weekly.csv`**: `week_start` is the Monday of the week in which the trial started. `size` is the number of employees declared at sign-up: 3–10, 11–25, 26–40. `activated` counts the trials with at least one shift published within 14 days. `paid` counts the trials of that week that became paying customers by the date of the extract, whatever the day of the payment.

**`customers.csv`**: `list_month_eur` is the price a month in the price list of the variant for the plan and the employees of the venue, including the €2 for each employee beyond the threshold. `billing` is `monthly` or `annual`; annual subscriptions follow the usual rule of the price list. `status` is the situation at the date of the extract: `active`, `cancelled` (closed by the customer) or `payment_failed` (closed because the charge was refused three times).

**`onboarding-log.csv`**: minutes by week and activity. `call` is the first call with the venue, `import` is the preparation of the employee list and of the first week of shifts, `follow_up` is the messages and calls of the days after.

Venues are shown by code. The names and the contacts are only in the invoicing system.
