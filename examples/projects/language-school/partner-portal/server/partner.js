// Server functions of the partner portal. Before calling them the routes check the session,
// check that the contact belongs to the customer (`customerId`) and write the access log.
const db = require("./db");
const storage = require("./storage");
const lessoncam = require("./vendors/lessoncam");
const platform = require("./platform"); // classes, group courses and newsletter of the school
const cfg = require("../config/portal.json");

async function call(method, url, key, body) {
  const res = await fetch(url, {
    method,
    headers: { authorization: `Bearer ${process.env[key]}`, "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (method === "DELETE" && res.status === 404) return null; // already gone
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status}`);
  return res.status === 204 ? null : res.json();
}

const sendMail = (to, subject, text) => call("POST", `${cfg.mail.endpoint}/messages`, "POSTINO_KEY", { to, subject, text });

// ---------- Learners and lessons ----------

async function importLearners(customerId, rows) {
  for (const r of rows) {
    await db.query(
      `INSERT INTO learners (customer_id, first_name, last_name, email, department, level)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (customer_id, email) DO UPDATE
       SET first_name = $2, last_name = $3, department = $5`,
      [customerId, r.first_name, r.last_name, r.email, r.department, r.level],
    );
  }
}

// One class for each level. Small groups go into an open course of the school.
async function assignClasses(customerId) {
  const groups = await db.many("SELECT level, array_agg(id) AS ids FROM learners WHERE customer_id = $1 AND class_id IS NULL GROUP BY level", [customerId]);
  for (const g of groups) {
    const cls = g.ids.length >= cfg.classes.minLearners ? await platform.createClass({ customerId, level: g.level }) : await platform.findGroupCourse(g.level);
    await db.query("UPDATE learners SET class_id = $1 WHERE id = ANY($2)", [cls.id, g.ids]);
  }
}

// `lesson.room_url` is set for the group courses of the school, which have their own room.
async function inviteToLesson(lesson) {
  const learners = await db.many(
    "SELECT l.id, l.first_name, l.last_name, l.email, c.calendar_from FROM learners l JOIN customers c ON c.id = l.customer_id WHERE l.class_id = $1",
    [lesson.class_id],
  );
  const url = lesson.room_url || (await lessoncam.room(lesson.id, learners, { recording: false })).url;
  for (const l of learners) {
    await sendMail(l.email, "Your next lesson", `Hello ${l.first_name}, the lesson is on ${lesson.starts_at}. Room: ${url}`);
    if (l.calendar_from && lesson.starts_at >= l.calendar_from) {
      await call("POST", `${cfg.calendar.endpoint}/invitations`, "CALENDRA_KEY", {
        title: lesson.title,
        starts_at: lesson.starts_at,
        location: url,
        guest: { name: `${l.first_name} ${l.last_name}`, email: l.email },
      });
    }
  }
}

// Entered by the contact for a learner marked absent by the teacher.
async function setAbsence(customerId, learnerId, lessonId, code) {
  if (!(code in cfg.absenceCodes)) throw new Error("unknown absence code");
  await db.query(
    `UPDATE attendance a SET absence_code = $4 FROM learners l
     WHERE a.learner_id = l.id AND l.customer_id = $1 AND l.id = $2 AND a.lesson_id = $3 AND NOT a.present`,
    [customerId, learnerId, lessonId, code],
  );
}

// ---------- Monthly report ----------

async function monthlyReport(customerId, month) {
  const rows = await db.many(
    `SELECT l.first_name, l.last_name, l.department, l.level,
            count(*) FILTER (WHERE a.present) AS present,
            count(*) AS lessons,
            array_remove(array_agg(a.absence_code), NULL) AS absences
     FROM learners l JOIN attendance a ON a.learner_id = l.id
     WHERE l.customer_id = $1 AND date_trunc('month', a.lesson_on) = $2
     GROUP BY l.id ORDER BY l.last_name`,
    [customerId, month],
  );
  for (const r of rows) r.absences = r.absences.map((c) => cfg.absenceCodes[c]).join(", ");

  const customer = await db.one("SELECT annex_d_on FROM customers WHERE id = $1", [customerId]);
  const region = customer.annex_d_on && rows.length >= cfg.reports.batch.fromRows ? cfg.reports.batch.region : cfg.reports.region;
  const doc = await call("POST", `https://${region}.docupress.example/v1/documents`, "DOCUPRESS_KEY", { template: "monthly", month, rows });

  const key = `reports/${customerId}/${month}.pdf`;
  await storage.put(key, Buffer.from(doc.pdf, "base64"));
  await db.query("INSERT INTO reports (customer_id, month, storage_key, document_id) VALUES ($1, $2, $3, $4)", [customerId, month, key, doc.id]);
}

// ---------- News for the contacts ----------

// The contact ticks the box; the consent counts once the link in the email is opened.
async function recordNewsConsent(contact, lang) {
  const event = await db.one("INSERT INTO consent_log (contact_id, lang, event, text) VALUES ($1, $2, 'given', $3) RETURNING id, token", [contact.id, lang, cfg.news.text]);
  await sendMail(contact.email, "Confirm your choice", `Open this link to confirm that you want our news: https://partner.parlasubito.example/news/confirm/${event.token}`);
}

const confirmNewsConsent = (token) => db.query("UPDATE consent_log SET confirmed_on = current_date WHERE token = $1 AND confirmed_on IS NULL", [token]);

const withdrawNewsConsent = (contactId, lang) => db.query("INSERT INTO consent_log (contact_id, lang, event) VALUES ($1, $2, 'withdrawn')", [contactId, lang]);

// `valid_news_consents` applies the rules of consent-texts.md, point 2.
async function updateNewsletter() {
  const contacts = await db.many("SELECT k.email, k.first_name FROM contacts k JOIN valid_news_consents v ON v.contact_id = k.id");
  await platform.setNewsletterEdition("companies", contacts);
}

// ---------- Level certificate ----------

// `candidates`: learners ticked by the contact, with the date of birth typed in the same page.
async function registerCandidates(customerId, session, candidates) {
  for (const c of candidates) {
    const l = await db.one("SELECT first_name, last_name, email, level FROM learners WHERE id = $1 AND customer_id = $2", [c.learnerId, customerId]);
    if (!l) continue;
    const reg = await call("POST", cfg.exams.endpoint, "CERTILINGUA_KEY", { ...l, birth_date: c.birthDate, session: session.id });
    await db.query(
      "INSERT INTO exam_registrations (first_name, last_name, email, birth_date, session_id, exam_on, external_id) VALUES ($1, $2, $3, $4, $5, $6, $7)",
      [l.first_name, l.last_name, l.email, c.birthDate, session.id, session.on, reg.id],
    );
    await sendMail(
      l.email,
      "Your level certificate exam",
      `Hello ${l.first_name}, your company has registered you for the exam of ${session.on} at ${session.time}. ` +
        `On that day open this personal link: ${reg.room_url}. Keep an identity document at hand. Good luck from Parla Subito!`,
    );
  }
}

// Called by Certilingua's service after the marking.
async function saveResult(result) {
  const reg = await db.one("UPDATE exam_registrations SET level_reached = $2, certificate_on = $3 WHERE external_id = $1 RETURNING email", [result.id, result.level, result.certificate_on]);
  // The next course starts from the level reached.
  await db.query("UPDATE learners SET level = $2 WHERE email = $1", [reg.email, result.level]);
}

// ---------- Deletions ----------

async function deleteLearners(learners) {
  for (const l of learners) {
    await lessoncam.deleteAccount(l.email);
    await call("DELETE", `${cfg.mail.endpoint}/contacts/${encodeURIComponent(l.email)}`, "POSTINO_KEY");
    await db.query("DELETE FROM attendance WHERE learner_id = $1", [l.id]);
    await db.query("DELETE FROM learners WHERE id = $1", [l.id]);
  }
}

async function deleteReports(reports) {
  for (const r of reports) {
    await storage.remove(r.storage_key);
    await call("DELETE", `https://${cfg.reports.region}.docupress.example/v1/documents/${r.document_id}`, "DOCUPRESS_KEY");
    await db.query("DELETE FROM reports WHERE id = $1", [r.id]);
  }
}

// End of the contract: everything about the customer's learners.
async function closeCustomer(customerId) {
  await deleteLearners(await db.many("SELECT id, email FROM learners WHERE customer_id = $1", [customerId]));
  await deleteReports(await db.many("SELECT id, storage_key, document_id FROM reports WHERE customer_id = $1", [customerId]));
  await db.query("UPDATE customers SET learners_deleted_on = current_date WHERE id = $1", [customerId]);
}

// Every night.
async function nightly() {
  const ended = await db.many(
    "SELECT id FROM customers WHERE learners_deleted_on IS NULL AND contract_end + $1::int <= current_date",
    [cfg.closing.runAfterDays],
  );
  for (const c of ended) await closeCustomer(c.id);

  await deleteLearners(await db.many("SELECT id, email FROM learners WHERE coalesce(last_lesson_on, created_on) < current_date - make_interval(months => $1)", [cfg.learners.keepMonths]));
  await deleteReports(await db.many("SELECT id, storage_key, document_id FROM reports WHERE month < current_date - make_interval(months => $1)", [cfg.reports.keepMonths]));
  await db.query(
    "DELETE FROM contacts k USING customers c WHERE c.id = k.customer_id AND c.contract_end < current_date - make_interval(months => $1)",
    [cfg.contacts.keepMonthsAfterContract],
  );
  await db.query("DELETE FROM exam_registrations WHERE exam_on < current_date - make_interval(years => $1)", [cfg.exams.keepYears]);
  await updateNewsletter();
  await db.query("DELETE FROM access_log WHERE at < now() - make_interval(days => $1)", [cfg.accessLog.keepDays]);
}

module.exports = {
  importLearners, assignClasses, inviteToLesson, setAbsence, monthlyReport,
  recordNewsConsent, confirmNewsConsent, withdrawNewsConsent,
  registerCandidates, saveResult, closeCustomer, nightly,
};
