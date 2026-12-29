# Assumptions

Version of 18 November 2026. The «Basis» column says where each value comes from.

## Close of 2026

Ten months are actual ([actuals-2026.csv](actuals-2026.csv)). For the last two:

| Month | Customers at the start | New | Lost | Customers at the end | Subscriptions | Clocking on tablet |
|---|---|---|---|---|---|---|
| November 2026 | 412 | 14 | 8 | 418 | €21,630 | €549 |
| December 2026 | 418 | 14 | 8 | 424 | €21,945 | €549 |

## Customers

| Item | Value | Basis |
|---|---|---|
| Customers at 1 January 2027 | 424 | Table above |
| Customers at 31 December 2027 | 520 | Goal O2 of the [roadmap](../roadmap/roadmap.md) |
| New customers in the year | 186 | 180 in the last twelve months; the season follows the one of 2026, with the low in August |
| Customers lost each month | 1.6% of those at the start of the month | 2.2% in the last twelve months. The shift swap and the work of support on the venues at risk should bring it down. It is the most delicate value of the plan: checked every month |

By origin:

| Origin | New customers | Basis |
|---|---|---|
| Groups | 17 | The opportunities with more than one venue in the [sales pipeline](../sales/pipeline.csv), all in Proposal or Negotiation and closing by March |
| Cassa Facile, single venues | 26 | As many as the till vendors brought in the last twelve months |
| Referral | 42 | 40 in the last twelve months ([growth/funnel.md](../growth/funnel.md)) |
| Advertising, site and direct sales | 101 | What is needed to reach the goal: 8 or 9 a month, against 9 or 10 in the last twelve months |
| **Total** | **186** | |

By region: 74 of the 186 are expected in Emilia-Romagna, where Turnio has always sold best, and 30 of these through Cassa Facile's salespeople (the 26 single venues and a group of 4).

## Revenue

| Item | Value | Basis |
|---|---|---|
| ARPU at 31 October 2026 | €52.50 | €21,630 / 412 venues |
| Labour cost report | +€1.25 from April | 14 venues that move from Pro (€59) to Plus (€99): 14 × €40 = €560 a month on 450 customers |
| Shift swap | +€4.00 from October | 65 venues that move from Base (€29) to Pro (€59): 65 × €30 = €1,950 a month on 490 customers |
| ARPU at the end of 2027 | €57.75 | +10%, goal O3 |

The [roadmap](../roadmap/roadmap.md) puts the shift swap in the second quarter, but it needs Employee App 2.0, which comes in the third: the plan counts it from October.

The 65 venues are the ones on Base with more than ten employees ([base-venues.csv](base-venues.csv)). In October they had on average 5.8 absences each, against 3.0 of the smaller ones: they are the ones that need the swap, and it works only from Pro up.

No price increase is planned.

## Costs

| Item | Value | Basis |
|---|---|---|
| Staff | [staff.csv](staff.csv) | Contracts in force and two hires: a sales lead from March and a product designer from May. The contract of a salesperson ends in June and is not renewed |
| Hosting | €1,350 a month, €1,450 from July | Contract with the data centre in Milan; more space from July |
| SMS | €750 a month, €850 from July | Average of 2026 and more customers |
| Payment fees | 2% of the revenue | Contract with the payment provider |
| Rent and utilities | €2,400 a month | Rent, electricity, telephone and cleaning, average of 2026 |
| Software and tools | €1,600 a month | Nine monthly subscriptions |
| Professional fees | €900 a month | Accountant, payroll and lawyer, monthly fees |
| Marketing | €36,600 in the year | The pace of 2026, €3,050 a month (€30,500 in ten months), spread by season |
| Partner fees | 25% on the customers of Cassa Facile, for their first 12 months | [Agreement 1](../partners/agreements.md), in force from 1 January 2027 |

The values of 2026 come from [payments-2026.csv](payments-2026.csv). The payments made once are left out of the averages: the due diligence of the second round, the trademark, laptops and furniture.

## Cash

- Balance at 1 January 2027: €560,000, estimated.
- Second payment of the 2026 round: €300,000 on 30 April ([financing.md](financing.md)).
- Collections equal the revenue of the month. Annual subscriptions renew all through the year, so the advance payments of some offset the months already paid by others.
- VAT is left out of both sides: it is collected and paid over within the quarter.
- Loan: €600 a month, as in 2026.

## Scenarios

| Scenario | New customers | Customers lost each month |
|---|---|---|
| Low | 30% fewer than the base plan | 2.2%, the rate of the last twelve months |
| High | 15% more than the base plan | 1.6%, as in the base plan |

Everything else stays as in the base plan in both scenarios: the fees that depend on the revenue move by a few hundred euros.

## Not in the plan

- Turnio Kiosk: the module ends on 31 December 2026 and with it the €549 a month of revenue and the hire of the tablets.
- Paghe Light: the [business case](../finance/business-case.md) is still to be approved. The work of team A on it is in the staff in any case.
- The agreement with Associazione Esercenti Riuniti: its economic terms are being reviewed. If it is signed, its customers and its fees will be added together.
- The campaign for annual subscriptions proposed in [growth/pricing.md](../growth/pricing.md): not decided yet.
- Taxes on income: the year closes with a loss.
