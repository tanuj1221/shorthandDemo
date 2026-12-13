const connection = require('../config/db1');
const cron = require('node-cron');
const { toDateKey, getStudentStatus } = require('../utils/studentStatus');

/**
 * Marks paid students whose batch end date has passed as amount = 'ended'.
 * Only 'paid' rows change: 'waiting' rows are left for admin approval, 'pending' rows were never paid.
 * Renewal (any payment) sets new dates and a new amount, which takes the student out of 'ended'.
 */
async function markExpiredStudentsEnded() {
  const [rows] = await connection.query(
    "SELECT student_id, amount, batchEndDate FROM student14 WHERE amount = 'paid' AND batchEndDate IS NOT NULL AND batchEndDate <> ''"
  );

  // Same rule as everywhere else (utils/studentStatus.js): end date before today, IST
  const expired = rows.filter((row) => toDateKey(row.batchEndDate) !== null && getStudentStatus(row) === 'ended');

  let updated = 0;
  for (let i = 0; i < expired.length; i += 500) {
    const pairs = expired.slice(i, i + 500).map((row) => [row.student_id, row.batchEndDate]);
    // Matching the end date too: a student renewed since the SELECT has new dates and is not touched
    const [result] = await connection.query(
      "UPDATE student14 SET amount = 'ended' WHERE amount = 'paid' AND (student_id, batchEndDate) IN (?)",
      [pairs]
    );
    updated += result.affectedRows;
  }

  console.log(`[END EXPIRED] ${updated} paid student(s) marked ended`);
  return { checked: rows.length, updated };
}

async function runSafely(trigger) {
  try {
    await markExpiredStudentsEnded();
  } catch (err) {
    console.error(`[END EXPIRED] Failed (${trigger}):`, err.message);
  }
}

/**
 * Runs once at server start (catches up if the server was down at midnight)
 * and every day at 00:01 IST.
 */
function scheduleEndExpired() {
  runSafely('startup');
  cron.schedule('0 1 0 * * *', () => runSafely('midnight'), {
    timezone: 'Asia/Kolkata'
  });
  console.log('[CRON] Expired-student check scheduled for 00:01 IST every day');
}

module.exports = { markExpiredStudentsEnded, scheduleEndExpired };
