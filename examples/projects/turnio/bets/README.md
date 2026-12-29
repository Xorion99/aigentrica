# Product bets 2027: discovery round

After the shift swap Turnio has room for one new product bet in 2027. Between 14 September and 13 November 2026 co-founder 2 and the product manager ran a round of discovery on four ideas that came from support tickets and sales calls. This folder holds the rules, the raw data and the choice, to be confirmed by the founders on 25 November 2026.

Concepts A, B and C of [innovation/concepts.md](../innovation/concepts.md) follow their own path (PRD, business case, portfolio) and are not part of this round.

## The four bets

| Bet | In one line | Goal of the [roadmap](../roadmap/roadmap.md) |
|---|---|---|
| N1 · Shift by link | Employees without the app get their shifts through a personal link, with nothing to install | O1 |
| N2 · Tip split | The evening's tips divided by hours worked, with a printout for the staff | O3 |
| N3 · Draft week | Turnio proposes next week's shifts from the previous weeks and the availability | O3 |
| N4 · Opening checklists | Opening and closing checklists filled in by the staff at the venue | O3 |

## Files

| File | Content |
|---|---|
| [hypotheses.md](hypotheses.md) | One card for each bet: target, riskiest assumption, test and threshold. Written on 11 September, before the first interview |
| [interviews.csv](interviews.csv) | 36 interviews, one row each, with the profile of the venue |
| [experiments.md](experiments.md) | How each test was run and what was recorded |
| [draft-week-clicks.csv](draft-week-clicks.csv) | Log of the «Prepare next week» button (N3) |
| [draft-week-pilot.csv](draft-week-pilot.csv) | Minutes spent on the shifts in the pilot venues (N3) |
| [tip-split-offers.csv](tip-split-offers.csv) | The 130 offers of Tip split and the advance orders (N2). `collected_eur` is what the payment provider collected, VAT included |
| [checklists.csv](checklists.csv) | Log of the opening checklists (N4) |
| [feasibility.md](feasibility.md) | Estimates of the development teams, requirements and number of venues |
| [scoring.md](scoring.md) | The score of each bet |
| [choice-memo.md](choice-memo.md) | The proposal to the founders |

## Rules of the round

**Interviews.** Each interview has two halves: first the venue talks about its week, then the interviewer shows the four concepts. In `interviews.csv` every problem has one of three values: `before` (raised in the first half), `after` (raised in the second half) or `no`. A problem is confirmed when at least 40% of the interviewed venues of the segment raise it on their own, without having seen the concept. The segment is the one of the [market summary](../market/market-summary.md#segment). Interviews outside it are kept in the file and left out of every count.

**Tests in the web panel.** The unit is the venue: whoever clicks three times counts once. Support often opens a customer's panel to help on the phone; those sessions are recorded with the user `support` and are not customer behaviour, so they are not counted.

**Pilots.** Eight venues for two weeks are enough to decide whether to go on, not to promise a result to customers. A week in which a venue was open fewer than five days is not valid, and a venue enters the averages only with two valid weeks before and two with the new function. A pilot speaks for a plan only if at least two venues of that plan are in the averages.

**Confidence.** It depends on the strongest kind of evidence that reached its threshold on the riskiest assumption of the bet:

| Evidence | Confidence |
|---|---|
| Words: interviews, survey, opinions | 20% |
| Requests or clicks | 50% |
| Use in a pilot | 80% |
| Payment | 100% |

**Score.** Reach × impact × confidence / effort, where:

- **reach** is the number of customer venues, on the base of 31 October 2026, that match the target of the card;
- **impact** is 2 if the bet acts on one of the first two problems of the [survey](../market/survey-2026.md) or on the first churn reason, 1 otherwise;
- **effort** is in team weeks, the unit of the roadmap.

**Choice.** The founders fund the bet with the highest score among those with a confirmed problem and a test above its threshold. A bet enters a quarter only if the team has the weeks for it.
