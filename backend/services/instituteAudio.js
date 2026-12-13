// Institute-recorded passages that the admin has approved.
// Kept in their own table (institute_audiodb), apart from our passages in audiodb1.
// Students see them in a separate "Institute Passages" section; the institute is never shown.
const pool = require('../config/db1');

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS institute_audiodb (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    submission_id INT UNSIGNED NOT NULL,
    subjectId VARCHAR(20) NOT NULL,
    instituteId VARCHAR(255) NOT NULL,
    audio_name VARCHAR(255) NOT NULL,
    links TEXT NOT NULL,
    answer LONGTEXT NOT NULL,
    ingore_words TEXT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_submission (submission_id),
    KEY idx_subject (subjectId)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

let tableReady = null;

// Creates the table once per process. Call it before beginTransaction():
// DDL inside a MySQL transaction commits it.
function ensureTable() {
  if (!tableReady) {
    tableReady = pool.query(CREATE_TABLE_SQL).catch((err) => {
      tableReady = null; // try again next time
      throw err;
    });
  }
  return tableReady;
}

// Next free "Passage N" name within the subject, matching how audiodb1 names passages.
async function nextPassageName(conn, subjectId) {
  const [rows] = await conn.query(
    'SELECT audio_name FROM institute_audiodb WHERE subjectId = ? FOR UPDATE',
    [String(subjectId)]
  );
  const highest = rows.reduce((max, r) => {
    const m = /^Passage (\d+)$/.exec(r.audio_name || '');
    return m ? Math.max(max, Number(m[1])) : max;
  }, 0);
  return `Passage ${highest + 1}`;
}

// Puts an approved submission in front of students (or refreshes it if already there).
async function publish(conn, submission) {
  const [existing] = await conn.query(
    'SELECT id FROM institute_audiodb WHERE submission_id = ?',
    [submission.id]
  );
  if (existing.length) {
    await conn.query(
      'UPDATE institute_audiodb SET subjectId = ?, links = ?, answer = ? WHERE submission_id = ?',
      [String(submission.subjectId), submission.link, submission.answer, submission.id]
    );
    return;
  }
  const audioName = await nextPassageName(conn, submission.subjectId);
  await conn.query(
    `INSERT INTO institute_audiodb (submission_id, subjectId, instituteId, audio_name, links, answer)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [submission.id, String(submission.subjectId), submission.instituteId, audioName, submission.link, submission.answer]
  );
}

// Takes a submission away from students (rejected or deleted).
async function unpublish(conn, submissionId) {
  await conn.query('DELETE FROM institute_audiodb WHERE submission_id = ?', [submissionId]);
}

async function listForSubject(subjectId) {
  await ensureTable();
  const [rows] = await pool.query(
    'SELECT id, subjectId, audio_name, links, answer, ingore_words FROM institute_audiodb WHERE subjectId = ? ORDER BY id',
    [String(subjectId)]
  );
  return rows;
}

module.exports = { ensureTable, publish, unpublish, listForSubject };
