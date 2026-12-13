// Practice results (one row per passage a student submits in the desktop app).
// Students see their own results date-wise; an institute sees all of its students' results date-wise.
// Uses the existing student_results table, adding subject_id / passage_code if they are missing.
const pool = require('../config/db1');
const { withStatusSorted } = require('../utils/studentStatus');

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS student_results (
    id INT NOT NULL AUTO_INCREMENT,
    student_id INT NOT NULL,
    institute_id INT NOT NULL,
    subject_id VARCHAR(20) NULL,
    passage_name VARCHAR(255) NOT NULL,
    passage_code VARCHAR(50) NULL,
    marks DECIMAL(5,2) NOT NULL,
    total_mistakes INT DEFAULT 0,
    grammar_mistakes INT DEFAULT 0,
    spelling_mistakes INT DEFAULT 0,
    added_words INT DEFAULT 0,
    missed_words INT DEFAULT 0,
    test_date DATE NOT NULL,
    test_time TIME NOT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_student_id (student_id),
    KEY idx_institute_id (institute_id),
    KEY idx_test_date (test_date)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

const EXTRA_COLUMNS = {
  subject_id: 'ADD COLUMN subject_id VARCHAR(20) NULL AFTER institute_id',
  passage_code: 'ADD COLUMN passage_code VARCHAR(50) NULL AFTER passage_name',
};

let tableReady = null;

function ensureTable() {
  if (!tableReady) {
    tableReady = (async () => {
      await pool.query(CREATE_TABLE_SQL);
      const [cols] = await pool.query(
        `SELECT COLUMN_NAME FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'student_results'`
      );
      const have = new Set(cols.map((c) => c.COLUMN_NAME));
      const missing = Object.keys(EXTRA_COLUMNS).filter((c) => !have.has(c));
      if (missing.length) {
        await pool.query(`ALTER TABLE student_results ${missing.map((c) => EXTRA_COLUMNS[c]).join(', ')}`);
      }
    })().catch((err) => {
      tableReady = null; // try again next time
      throw err;
    });
  }
  return tableReady;
}

// Same rule the desktop report uses: 50 - (total mistakes / 3), never below 0
const marksFor = (totalMistakes) => Math.max(0, Math.round((50 - totalMistakes / 3) * 100) / 100);

// Current date and time in India, as 'YYYY-MM-DD' and 'HH:MM:SS'
function nowIST() {
  const iso = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
}

const count = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 100000 ? n : null;
};
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

const RESULT_COLUMNS = `
  id, student_id, subject_id, passage_name, passage_code, marks, total_mistakes,
  grammar_mistakes, spelling_mistakes, added_words, missed_words,
  DATE_FORMAT(test_date, '%Y-%m-%d') AS test_date,
  TIME_FORMAT(test_time, '%H:%i') AS test_time`;

// Names are looked up separately: student_results and student14/subjectsDb use different
// collations, so joining them in SQL fails ("Illegal mix of collations").
async function addSubjectNames(rows) {
  if (!rows.length) return rows;
  const [subjects] = await pool.query('SELECT subjectId, subject_name, subject_name_short FROM subjectsDb');
  const names = new Map(subjects.map((s) => [String(s.subjectId), s.subject_name_short || s.subject_name || '']));
  rows.forEach((r) => { r.subject_name = names.get(String(r.subject_id)) || ''; });
  return rows;
}

async function addStudentNames(rows) {
  const ids = [...new Set(rows.map((r) => String(r.student_id)))];
  if (!ids.length) return rows;
  const [students] = await pool.query('SELECT student_id, firstName, lastName FROM student14 WHERE student_id IN (?)', [ids]);
  const names = new Map();
  students.forEach((s) => {
    if (!names.has(s.student_id)) names.set(s.student_id, [s.firstName, s.lastName].filter(Boolean).join(' '));
  });
  rows.forEach((r) => { r.student_name = names.get(String(r.student_id)) || ''; });
  return rows;
}

// POST /student-results  (student session) — save one practice result
exports.saveResult = async (req, res) => {
  try {
    const studentId = req.session.studentId;
    const { subjectId, passageCode, passageName } = req.body;
    const grammar = count(req.body.grammarMistakes);
    const spelling = count(req.body.spellingMistakes);
    const added = count(req.body.addedWords);
    const missed = count(req.body.missedWords);

    if (!passageName || String(passageName).length > 255 || [grammar, spelling, added, missed].includes(null)) {
      return res.status(400).json({ success: false, message: 'passageName and the four mistake counts are required' });
    }

    const [students] = await pool.query('SELECT instituteId FROM student14 WHERE student_id = ?', [studentId]);
    if (!students.length) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    await ensureTable();

    const code = passageCode ? String(passageCode).slice(0, 50) : null;
    let name = String(passageName).trim();
    // Institute passages are numbered separately ("Passage 1" exists in both lists)
    if (code && code.startsWith('INST') && !name.startsWith('Institute ')) name = `Institute ${name}`.slice(0, 255);

    const total = grammar + spelling + added + missed;
    const marks = marksFor(total);
    const { date, time } = nowIST();

    const [result] = await pool.query(
      `INSERT INTO student_results
        (student_id, institute_id, subject_id, passage_name, passage_code, marks, total_mistakes,
         grammar_mistakes, spelling_mistakes, added_words, missed_words, test_date, test_time)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [studentId, students[0].instituteId, subjectId ? String(subjectId).slice(0, 20) : null, name, code,
        marks, total, grammar, spelling, added, missed, date, time]
    );

    res.status(201).json({ success: true, id: result.insertId, marks, test_date: date, test_time: time.slice(0, 5) });
  } catch (err) {
    console.error('saveResult:', err);
    res.status(500).json({ success: false, message: 'Could not save the result' });
  }
};

// GET /student-results  (student session) — the student's own results, newest first
exports.getMyResults = async (req, res) => {
  try {
    await ensureTable();
    const [rows] = await pool.query(
      `SELECT ${RESULT_COLUMNS}
       FROM student_results
       WHERE student_id = ?
       ORDER BY test_date DESC, test_time DESC, id DESC
       LIMIT 2000`,
      [req.session.studentId]
    );
    res.json(await addSubjectNames(rows));
  } catch (err) {
    console.error('getMyResults:', err);
    res.status(500).json({ success: false, message: 'Could not load results' });
  }
};

// GET /student-progress?from=YYYY-MM-DD&to=YYYY-MM-DD  (institute session)
// All of the institute's students' results in the range (default: last 7 days), newest first.
exports.getInstituteProgress = async (req, res) => {
  try {
    const today = nowIST().date;
    const weekAgo = new Date(Date.parse(today) - 6 * 86400000).toISOString().slice(0, 10);
    const from = isDate(req.query.from) ? req.query.from : weekAgo;
    const to = isDate(req.query.to) ? req.query.to : today;
    if (from > to) {
      return res.status(400).json({ success: false, message: '"From" date is after "To" date' });
    }

    await ensureTable();
    const [rows] = await pool.query(
      `SELECT ${RESULT_COLUMNS}
       FROM student_results
       WHERE institute_id = ? AND test_date BETWEEN ? AND ?
       ORDER BY test_date DESC, test_time DESC, id DESC
       LIMIT 5000`,
      [req.session.instituteId, from, to]
    );
    await addSubjectNames(rows);
    await addStudentNames(rows);
    res.json({ success: true, from, to, results: rows });
  } catch (err) {
    console.error('getInstituteProgress:', err);
    res.status(500).json({ success: false, message: 'Could not load student progress' });
  }
};

// ---- Student Progress page (institute session) ----

const daysBeforeIST = (yyyyMmDd, days) => new Date(Date.parse(yyyyMmDd) - days * 86400000).toISOString().slice(0, 10);
const round2 = (n) => Math.round(n * 100) / 100;
const fullName = (s) => [s.firstName, s.lastName].filter(Boolean).join(' ').trim();

// subjectsId is stored as text like "[52]" or "52"; each student_id is one subject
async function subjectNameMap() {
  const [subjects] = await pool.query('SELECT subjectId, subject_name, subject_name_short FROM subjectsDb');
  return new Map(subjects.map((s) => [String(s.subjectId), s.subject_name || s.subject_name_short || '']));
}
const firstSubjectId = (subjectsId) => (String(subjectsId || '').match(/\d+/) || [null])[0];

// GET /student-progress/students
// Every student of the institute with a summary of their practice (students who never practised too).
exports.getInstituteStudents = async (req, res) => {
  try {
    await ensureTable();
    const instituteId = req.session.instituteId;
    const today = nowIST().date;
    const weekStart = daysBeforeIST(today, 6);

    const [students] = await pool.query(
      `SELECT student_id, firstName, lastName, subjectsId, amount, batchStartDate, batchEndDate
       FROM student14 WHERE instituteId = ?`,
      [instituteId]
    );
    // One row per student per day (names are matched in JS: the tables use different collations)
    const [days] = await pool.query(
      `SELECT student_id, DATE_FORMAT(test_date, '%Y-%m-%d') AS date,
              COUNT(*) AS passages, SUM(marks) AS marks_sum, MAX(marks) AS best
       FROM student_results
       WHERE institute_id = ?
       GROUP BY student_id, test_date
       ORDER BY test_date`,
      [instituteId]
    );
    const subjects = await subjectNameMap();

    const practice = new Map();
    for (const d of days) {
      const id = String(d.student_id);
      if (!practice.has(id)) practice.set(id, []);
      practice.get(id).push({ date: d.date, passages: Number(d.passages), marksSum: Number(d.marks_sum), best: Number(d.best) });
    }

    const summarize = (id) => {
      const list = practice.get(id) || [];
      const passages = list.reduce((a, d) => a + d.passages, 0);
      const marksSum = list.reduce((a, d) => a + d.marksSum, 0);
      const week = list.filter((d) => d.date >= weekStart);
      return {
        passages,
        average: passages ? round2(marksSum / passages) : null,
        best: passages ? Math.max(...list.map((d) => d.best)) : null,
        first_date: list.length ? list[0].date : null,
        last_date: list.length ? list[list.length - 1].date : null,
        days_practised: list.length,
        week_passages: week.reduce((a, d) => a + d.passages, 0),
        week_marks_sum: round2(week.reduce((a, d) => a + d.marksSum, 0)),
        // Average marks of the last 14 days with practice, oldest first (for the small trend line)
        trend: list.slice(-14).map((d) => ({ date: d.date, average: round2(d.marksSum / d.passages) })),
      };
    };

    const seen = new Set();
    const out = [];
    for (const s of withStatusSorted(students)) {
      const id = String(s.student_id);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({
        student_id: id,
        name: fullName(s),
        subject_name: subjects.get(firstSubjectId(s.subjectsId)) || '',
        status: s.status,
        ...summarize(id),
      });
    }
    // Results of students who have since been deleted from the institute
    for (const id of practice.keys()) {
      if (!seen.has(id)) out.push({ student_id: id, name: '', subject_name: '', status: 'removed', ...summarize(id) });
    }

    res.json({ success: true, today, students: out });
  } catch (err) {
    console.error('getInstituteStudents:', err);
    res.status(500).json({ success: false, message: 'Could not load your students' });
  }
};

// GET /student-progress/student/:studentId
// One student's details and all of their results, newest first. Only the institute's own students.
exports.getInstituteStudentDetail = async (req, res) => {
  try {
    await ensureTable();
    const instituteId = req.session.instituteId;
    const studentId = String(req.params.studentId || '');
    if (!/^\d{1,12}$/.test(studentId)) {
      return res.status(400).json({ success: false, message: 'Invalid student ID' });
    }

    const [students] = await pool.query(
      `SELECT student_id, firstName, lastName, subjectsId, amount, batchStartDate, batchEndDate
       FROM student14 WHERE instituteId = ? AND student_id = ? LIMIT 1`,
      [instituteId, studentId]
    );
    const [rows] = await pool.query(
      `SELECT ${RESULT_COLUMNS}
       FROM student_results
       WHERE institute_id = ? AND student_id = ?
       ORDER BY test_date DESC, test_time DESC, id DESC
       LIMIT 5000`,
      [instituteId, studentId]
    );
    if (!students.length && !rows.length) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    await addSubjectNames(rows);

    let student = { student_id: studentId, name: '', subject_name: '', status: 'removed', batchStartDate: null, batchEndDate: null };
    if (students.length) {
      const [s] = withStatusSorted(students);
      const subjects = await subjectNameMap();
      student = {
        student_id: studentId,
        name: fullName(s),
        subject_name: subjects.get(firstSubjectId(s.subjectsId)) || '',
        status: s.status,
        batchStartDate: s.batchStartDate || null,
        batchEndDate: s.batchEndDate || null,
      };
    }
    res.json({ success: true, today: nowIST().date, student, results: rows });
  } catch (err) {
    console.error('getInstituteStudentDetail:', err);
    res.status(500).json({ success: false, message: 'Could not load this student' });
  }
};

exports.ensureTable = ensureTable;
