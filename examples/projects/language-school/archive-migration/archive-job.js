// Migration of the old records: every record of the snapshot goes to the archive or is removed.
// Usage: node archive-migration/archive-job.js
const pino = require("pino");
const db = require("../src/db");

const RUN = {
  live: "legacy",
  source: "legacy_snapshot",
  referenceDate: "2026-12-01",
  studentYears: 5,
  invoiceYears: 10,
  smallestGroup: 5,
};

const log = pino({ level: "info" });

// Dates are compared as ISO strings, "YYYY-MM-DD".
function yearsAfter(date, years) {
  return `${Number(date.slice(0, 4)) + years}${date.slice(4)}`;
}

async function heldRefs(scope) {
  const rows = await db.many("SELECT ref FROM archive.legal_holds WHERE scope = $1 AND released_on IS NULL", [scope]);
  return new Set(rows.map((r) => r.ref));
}

// The record passes to archive.removed, which the nightly job empties after 14 days,
// and leaves both the old system and the snapshot.
async function remove(table, key, row) {
  await db.query("INSERT INTO archive.removed (source_table, record_key, record, removed_on) VALUES ($1, $2, $3, current_date)", [table, row[key], row]);
  await db.query(`DELETE FROM ${RUN.live}.${table} WHERE ${key} = $1`, [row[key]]);
  await db.query(`DELETE FROM ${RUN.source}.${table} WHERE ${key} = $1`, [row[key]]);
}

// ---------- Student files ----------

async function archiveStudent(row) {
  await db.query(
    `INSERT INTO archive.student_files
       (student_id, family_id, first_name, last_name, birth_date, email, phone, level, last_course_end, remarks)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [row.student_id, row.family_id, row.first_name, row.last_name, row.birth_date, row.email, row.phone, row.level, row.last_course_end, row.remarks],
  );
}

// Five years from the last course or, for those who were minors on that day, from the eighteenth birthday.
function studentExpiry(row) {
  const adultOn = yearsAfter(row.birth_date, 18);
  return yearsAfter(adultOn > row.last_course_end ? adultOn : row.last_course_end, RUN.studentYears);
}

async function students() {
  const held = await heldRefs("student");
  const heldFamilies = await heldRefs("family");
  const rows = await db.many(`SELECT * FROM ${RUN.source}.student_files ORDER BY student_id`);
  const archived = [];
  const removed = [];
  for (const row of rows) {
    if (!row.last_course_end) throw new Error(`last_course_end missing: ${row.student_id}`);
    const kept = held.has(row.student_id) || heldFamilies.has(row.family_id);
    if (studentExpiry(row) < RUN.referenceDate && !kept) {
      await remove("student_files", "student_id", row);
      removed.push(row.student_id);
    } else {
      await archiveStudent(row);
      archived.push(row.student_id);
    }
  }
  log.info({ table: "student_files", read: rows.length, archived: archived.length, removed: removed.length, removed_ids: removed.join(" ") });
}

// ---------- Attendance ----------

// Before the deletions, so that the years of the deleted files count too. Small groups are left out.
async function attendanceStats() {
  const res = await db.query(
    `INSERT INTO archive.attendance_stats (birth_year, level, school_year, lessons, present)
     SELECT extract(year FROM s.birth_date), s.level, a.school_year, count(*), count(*) FILTER (WHERE a.present)
     FROM ${RUN.source}.attendance a JOIN ${RUN.source}.student_files s USING (student_id)
     GROUP BY 1, 2, 3 HAVING count(*) >= $1`,
    [RUN.smallestGroup],
  );
  log.info({ table: "attendance_stats", rows: res.rowCount });
}

// ---------- Invoices ----------

// Ten years from 31 December.
function invoiceExpiry(row) {
  return yearsAfter(`${row.issued_on.slice(0, 4)}-12-31`, RUN.invoiceYears);
}

async function invoices() {
  const held = await heldRefs("invoice");
  const rows = await db.many(`SELECT * FROM ${RUN.source}.invoices ORDER BY number`);
  const archived = [];
  const removed = [];
  for (const row of rows) {
    if (invoiceExpiry(row) < RUN.referenceDate && !held.has(row.number)) {
      await remove("invoices", "number", row);
      removed.push(row.number);
    } else {
      await db.query(
        `INSERT INTO archive.invoices (number, payer_id, payer_name, payer_tax_code, payer_address, issued_on, amount)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [row.number, row.payer_id, row.payer_name, row.payer_tax_code, row.payer_address, row.issued_on, row.amount],
      );
      archived.push(row.number);
    }
  }
  log.info({ table: "invoices", read: rows.length, archived: archived.length, removed: removed.length, removed_ids: removed.join(" ") });
}

async function main() {
  const holds = await db.one("SELECT count(*)::int AS n FROM archive.legal_holds");
  log.info({ source: RUN.source, reference_date: RUN.referenceDate, holds: holds.n }, "start");
  await attendanceStats();
  await students();
  await invoices();
  log.info("end");
}

main().catch((err) => {
  log.error({ err: err.message }, "stopped");
  process.exit(1);
});
