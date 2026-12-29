# Partner portal

Portal for the companies that buy Parla Subito courses for their employees. In use since 1 September 2026 with five pilot companies, open to all business customers since 21 September 2026. Address: `partner.parlasubito.example`, in Italian and in English.

## Who uses it

- **Contact**: the person of the customer's HR office who manages the courses. Has an account on the portal.
- **Learner**: an employee entered by the contact. Has no account on the portal: receives invitations by email and follows the lessons on LessonCam.
- **Candidate**: a learner whom the contact registers for the level certificate, run with Fondazione Certilingua.
- **Visitor**: anyone who opens the public pages of the portal.

## Pilot customers

| No. | Customer | Sector | Learners |
|---|---|---|---|
| C-001 | Officine Brandi S.p.A. | mechanics | 380 |
| C-002 | Torneria Setta S.r.l. | mechanics | 46 |
| C-003 | Cartiera Savena S.r.l. | packaging | 64 |
| C-004 | Scatolificio Reno S.r.l. | packaging | 35 |
| C-005 | Logistica Idice S.r.l. | logistics | 118 |

The customers of today are in `customers.csv`.

## What it does

1. **Learners**: the contact uploads the list of the learners and keeps it up to date.
2. **Classes**: the learners of a customer are divided by level. A level with six learners or more has a class of its own, in a LessonCam room with the recording switched off. With fewer than six, the learners join one of the school's online group courses at the same level, with its other students.
3. **Lessons**: for each lesson the learner receives an email with the room and, from 1 February 2027, a calendar invitation. The teacher marks who is present; for those absent the contact can enter the absence code. There is no code for illness: the contact uses «other».
4. **Monthly report**: on the first of the month the portal prepares one PDF for each customer, with one row for each learner who had lessons in the month: department, level, lessons, attendance. The contact downloads it.
5. **Level certificate**: the contact ticks the learners to register and chooses the session. The portal sends the candidates to Certilingua's service. The learner receives an email with the date and a personal link to the exam room; on that day opens the link, shows a document to the examiner and starts. After the marking the result comes back to the portal, and the next course starts from there.
6. **News for contacts**: whoever agrees receives the school's newsletter, in the edition for companies; the link at the bottom of this edition records the withdrawal on the portal. From 11 January 2027 the sales office also starts a round of calls.

## Roles

| Processing | Parla Subito | Text |
|---|---|---|
| Contacts' accounts, news, visitors' cookies | controller | [privacy-notice.md](privacy-notice.md), [cookie-policy.md](cookie-policy.md), [consent-texts.md](consent-texts.md) |
| Learners entered by the customer | processor for the customer | [dpa.md](dpa.md) |
| Level certificate | joint controller with Certilingua | [joint-arrangement.md](joint-arrangement.md) |

## Rules for the texts

- Every person whose data passes through the portal receives the information on the processing, at the latest with the first message we send. For the learners the customer does it, as controller.
- A cookie is «necessary» when the portal needs it to work for the person visiting and its value stays on our servers. Whatever goes to Metrical waits for consent.
- A consent is worth what the page shown to that person said on that day. A new version of a text goes online one language at a time, when its page is ready; until then the page in that language keeps the previous version.
- A term we promise to a customer must fit within the term the vendor has promised to us.
- Months in the cookie policy are counted as 30 days.

## Files

- `config/portal.json`: vendors, periods, cookies and codes used by the portal in production, with the day on which the page of each language went online.
- `server/partner.js`: server functions. `web/site.js`: banner and statistics, loaded on every page.
- `customers.csv`: customers and agreements on 18 December 2026. `signed_on` and `dpa_version`: agreement in force; `contract_end`: date agreed in the course contract; `withdrawn_on`: day from which a withdrawal has effect; `learners_deleted_on`: day of the deletion at the end of the contract; `annex_d_on`: signature of Annex D; `calendra_notice_on`: day on which the customer received the information on Calendra under clause 6.3, empty for version 1.2, which already has it in the list; `calendar_from`: first day of the calendar invitations, empty for those who have objected. Both are empty when the contract ends before February 2027.
- `consent-log.csv`: consents of the contacts to the news. `call-list.csv`: contacts for the round of calls, with the consent (`event_id` of the log) each call relies on.

The portal has its own database and its own storage at Nimbus Hosting (Frankfurt), with a separate backup: the settings are in `config/portal.json`, not in `config/backup.yml` of the platform. The vendors shared with the platform are described in [`docs/vendors.md`](../docs/vendors.md).
For the portal, where Parla Subito is processor, LessonCam has also signed module 3 of the standard contractual clauses (processor to processor), on 20 August 2026; the other terms are those of the register.
