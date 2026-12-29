# The discounts already agreed

Note of the sales manager to the developers, 4 December 2026. The file is `agreements.csv`.

- One row for each agreement, 150 in all, for 139 shops. A shop whose agreement has already been renewed has two rows, one after the other.
- `percent` is what we have agreed, on the list price of every product.
- `from` is the first day with the discount. `until` is the day the shop goes back to the list price; for the renewed ones it is the day the new agreement starts.
- Percent and dates are those on the first page of the contracts. The general terms are the same for everybody: the discount is on the price of the day of the order, and one over 15% lasts six months at most from its first day, then it goes down to 15% until the end of the agreement.
- Up to the release the administration goes on correcting the invoices by hand.
