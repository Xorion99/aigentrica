# Consent texts

Texts shown on the portal, with their versions. Kept by the front office; last update 18 December 2026.

## 1. Texts

### CT-1 · Cookie banner

| Version | From | Text |
|---|---|---|
| CT-1/1 | 1 September 2026 | «We use the cookies needed to make the portal work and, only if you agree, Metrical's cookies for statistics on its use. Closing this notice with ✕ is the same as Reject. You can change your mind at any time from Cookie choices, at the bottom of every page.» |
| CT-1/2 | 1 December 2026 | «We use the cookies needed to make the portal work and, only if you agree, Metrical's cookies for statistics on its use and to record your visit to the public pages (movements of the pointer and clicks). Closing this notice with ✕ is the same as Reject. You can change your mind at any time from Cookie choices, at the bottom of every page.» |

Under the text: the link to the cookie policy and the buttons [Reject] [Accept] [✕]. Since the portal opened, the choice has been saved in the browser with the name of the text, `CT-1`, and the time.

### CT-2 · News for the contacts

Box not ticked, separate from the account and from the terms of use. The portal works in the same way for those who do not tick it.

| Version | From | Text |
|---|---|---|
| CT-2/1 | 1 September 2026 | «I would like to receive news and offers about Parla Subito's courses by email. I can withdraw my consent at any time from the link at the bottom of every email.» |
| CT-2/2 | 2 November 2026 | «I would like to receive news and offers about Parla Subito's courses by email and by telephone, from a Parla Subito operator. I can withdraw my consent at any time: from the link at the bottom of every email, by telling the operator or by writing to privacy@parlasubito.example.» |

## 2. How a consent is recorded

Every event goes into [consent-log.csv](consent-log.csv) with the contact, the language of the page, the date and the text.

- After ticking the box, the contact receives an email with a link to confirm. A consent without `confirmed_on` does not count, and leaves the previous situation as it was.
- A withdrawal ends every consent given before it, on every channel. It needs no confirmation.
- If the same contact has given consent more than once, the last confirmed one counts, and the contact is counted once.

The log is the proof of the consent (art. 7(1)): a row is never changed or deleted, apart from writing in it the date of the confirmation.

## 3. Situation on 18 December 2026

- Contacts who have ticked the box at least once: 152.
- Contacts with a valid consent, after removing the unconfirmed ones and the withdrawals: 125. They receive the news by email.
- Of these, contacts whose last confirmed consent is on a text that names the telephone: 78. They are in [call-list.csv](call-list.csv), for the calls from 11 January 2027.

## 4. What does not need a consent

Messages on the running of the courses (a changed lesson, a report ready, a new password) are not news: they go to every contact, and there is nothing to tick.
