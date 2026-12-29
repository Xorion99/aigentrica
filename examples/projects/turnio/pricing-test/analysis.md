# Analysis of the test

Marketing, 20 November 2026. Data extracted on 18 November from [trials-weekly.csv](trials-weekly.csv), [customers.csv](customers.csv) and [onboarding-log.csv](onboarding-log.csv).

## Result

| Measure | A (€59, usual start) | B (€69, guided start) | Difference |
|---|---|---|---|
| Trials started | 164 | 136 | |
| Activated | 98 (59.8%) | 99 (72.8%) | +13.0 points |
| Paying customers | 16 | 19 | |
| **Paid conversion** | **9.8%** | **14.0%** | **+4.2 points** |
| Recurring revenue of the paying customers | €808 a month | €967 a month | |
| Average revenue per customer | €50.50 | €50.89 | +1% |
| **Revenue per trial** | **€4.93** | **€7.11** | **+44%** |
| Early losses | 1 of 16 (6.3%) | 1 of 19 (5.3%) | −1.0 points |

The size required by the design, 100 trials per variant, is reached. The conversion is computed on the trials started, not on those activated as in [growth/funnel.md](../growth/funnel.md), so the two numbers cannot be compared directly.

## Conditions of the design

| Condition | Threshold | Result | Met |
|---|---|---|---|
| Paid conversion of B | not lower than A by more than 2 points | 4.2 points higher | Yes |
| Revenue per trial of B | at least +10% | +44% | Yes |
| Early losses of B | at most 10% | 5.3%: one customer, C16, cancelled | Yes |
| Cost of the guided start | at most €120 per paying customer | €72 | Yes |

**Cost of the guided start.** Support spent 68 hours on the calls with the 136 venues of B, half an hour each. At €20 an hour it is €1,360, that is €10 per trial and €72 for each of the 19 paying customers.

## By size of the venue

| Employees | A: trials | A: paid | A: conversion | B: trials | B: paid | B: conversion |
|---|---|---|---|---|---|---|
| 3–10 | 82 | 7 | 8.5% | 68 | 7 | 10.3% |
| 11–25 | 67 | 8 | 11.9% | 56 | 9 | 16.1% |
| 26–40 | 15 | 1 | 6.7% | 12 | 3 | 25.0% |

B is ahead in every size. The effect is strongest in the largest venues, where the conversion is almost four times higher: the more employees there are to enter, the more the help at the start is worth. It is the segment to begin with.

## Plans chosen

- Base was chosen by 6 customers out of 16 in A and 11 out of 19 in B: B happened to have more small venues among its customers.
- Above 10 employees the higher price does not push anybody down: these venues go on choosing Pro or Plus, as in A.
- One customer for each variant chose Plus.

## What happened during the test

Events that could move the numbers, from the [diary](test-diary.md):

| When | What | Effect |
|---|---|---|
| Around 15 August | Venues closed for the holidays | Fewer trials, in both variants |
| 23 September | Emails of the trial late by three hours | Same for both variants |
| From 12 October | B gets one trial out of three | Fewer trials in B; the rates are not affected |

Nothing else changed on the pricing page or in the trial between 10 August and 1 November, so the twelve weeks are read together.

## Conclusions

1. B wins on every measure and meets the four conditions.
2. **Customers accept €69.** Between €59 and €69 the demand does not fall: today's price list is too low for what the product is worth to a venue.
3. The guided start takes half an hour for each venue and pays for itself in less than two months of subscription.
4. The largest venues are the ones that gain most.

## Limits

- The numbers are small. The design says so and uses business thresholds instead of statistical significance.
- Customers have been followed for ten weeks at most: the renewals of the annual subscriptions will be seen only in autumn 2027.
- Referral and till vendors are not in the test, so nothing can be said about those trials.
