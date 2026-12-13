// Works out a student's real status (including "ended" once the batch end date has passed)
// and sorts students so the current ones come first.

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

// Batch dates are stored as text in two formats:
//   "DD/MM/YYYY" (or "D/M/YYYY") when a payment sets them,
//   "YYYY-MM-DD" when an admin edits them.
// Returns a sortable number YYYYMMDD, or null when the value is empty or unreadable.
function toDateKey(value) {
  if (!value) return null;
  if (value instanceof Date) {
    if (isNaN(value)) return null;
    const ist = new Date(value.getTime() + IST_OFFSET_MS);
    return ist.getUTCFullYear() * 10000 + (ist.getUTCMonth() + 1) * 100 + ist.getUTCDate();
  }
  const text = String(value).trim();
  let m = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return Number(m[3]) * 10000 + Number(m[2]) * 100 + Number(m[1]);
  m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]);
  return null;
}

function todayKeyIST() {
  const ist = new Date(Date.now() + IST_OFFSET_MS);
  return ist.getUTCFullYear() * 10000 + (ist.getUTCMonth() + 1) * 100 + ist.getUTCDate();
}

// 'ended' | 'paid' | 'waiting' | 'unpaid'
// A student is ended when marked 'ended' or when the batch end date is before today (IST).
// The end date itself still counts as active.
function getStudentStatus(student, todayKey = todayKeyIST()) {
  const amount = String(student.amount || '').trim().toLowerCase();
  const endKey = toDateKey(student.batchEndDate);
  if (amount === 'ended' || (endKey !== null && endKey < todayKey)) return 'ended';
  if (amount === 'paid') return 'paid';
  if (amount === 'waiting') return 'waiting';
  return 'unpaid';
}

// Active students first, newest first: no dates yet (just registered, awaiting payment),
// then by latest batch start date. Ended students after them, most recently ended first.
function compareCurrentFirst(a, b) {
  const aEnded = a.status === 'ended';
  const bEnded = b.status === 'ended';
  if (aEnded !== bEnded) return aEnded ? 1 : -1;

  const keyOf = (s) => (aEnded
    ? toDateKey(s.batchEndDate)
    : toDateKey(s.batchStartDate) ?? toDateKey(s.batchEndDate));
  const ka = keyOf(a);
  const kb = keyOf(b);
  if (ka !== kb) {
    if (ka === null) return aEnded ? 1 : -1;
    if (kb === null) return aEnded ? -1 : 1;
    return kb - ka;
  }
  return (parseInt(b.student_id, 10) || 0) - (parseInt(a.student_id, 10) || 0);
}

// Adds `status` and `is_ended` to each student and returns them sorted current-first.
function withStatusSorted(students) {
  const todayKey = todayKeyIST();
  return students
    .map((s) => {
      const status = getStudentStatus(s, todayKey);
      return { ...s, status, is_ended: status === 'ended' };
    })
    .sort(compareCurrentFirst);
}

module.exports = { toDateKey, getStudentStatus, withStatusSorted };
