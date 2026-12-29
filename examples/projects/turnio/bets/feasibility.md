# Feasibility

Collected by the product manager from the three development teams, 9–13 November 2026.

## How the estimates were made

Each team read the cards and estimated the first version that can be sold or switched on for everybody, tests included. Teams A and B counted as they do for the roadmap, with the team working together on one thing. Team C counted the weeks of each developer and added them up, because on this kind of work its two developers proceed separately, one on the pages and one on the sending. No estimate includes a reserve.

| Bet | Team | Estimate (weeks) | Uncertainty |
|---|---|---|---|
| N1 · Shift by link | C | 24 | Medium: sending costs and expiry of the links |
| N2 · Tip split | A | 6 | Low |
| N3 · Draft week | B | 9 | Medium: roles that change from week to week |
| N4 · Opening checklists | B | 4 | Low |

## N1 · Shift by link

- A page without sign-in that shows only the shifts of one person, with a link that expires after seven days.
- It needs no change to the current app and does not wait for Employee App 2.0.
- Share of the employees who open the app at least once a week, venue by venue, October 2026:

| Employees who open the app every week | Customer venues |
|---|---|
| Less than 10% | 170 |
| From 10% to less than 25% | 120 |
| From 25% to less than 50% | 78 |
| From 50% to less than 75% | 30 |
| 75% or more | 14 |
| **Total** | **412** |

## N2 · Tip split

- It uses the hours of the attendance register, which every plan has.
- Customer venues with table service: 178.
- The tips stay outside Turnio: the module computes the shares and does not move money.

## N3 · Draft week

- It starts from the shifts published in Turnio in the last eight weeks (shifts imported from spreadsheets do not count): with a shorter history there is not enough to work on and Turnio does not prepare the draft.
- The employees enter their availability for the following week in the app, by Thursday evening. On Friday morning the manager finds the draft.
- The draft is computed by Rosterly, an optimisation service: Turnio sends it the shifts, the roles and the availability of each employee and gets the week back in a few seconds. It costs €120 a month, whatever the number of venues, and its servers are in Dublin. An engine of our own would take ten weeks more.
- Team A knows the page of the shifts best, but it is on the shift swap; team B already wrote the import of the shifts from spreadsheets and can start from there.
- Customer venues on the Pro and Plus plans: 222.
- First version: one draft a week, no automatic publication. The manager always confirms.

## N4 · Opening checklists

- The lists open in the full-screen page of Turnio Kiosk, on the tablet that the venue already has at the entrance: it is what keeps the estimate at four weeks. The test used the same page.
- A version for the phone of each employee was not estimated: the owners in the test wanted one list for the venue, not one for each person.
- Customer venues with the tablet: 61.
