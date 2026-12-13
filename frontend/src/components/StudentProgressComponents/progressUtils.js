// Shared helpers for the Student Progress page

// Chart colours (light surface): one series, recessive grid/axes, text in ink tokens
export const CHART = {
  series: '#257de0',
  seriesSoft: 'rgba(37, 125, 224, 0.10)',
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  ink: '#191919',
  ink2: '#666666',
  surface: '#ffffff',
};
export const MAX_MARKS = 50;
export const GOOD_MARKS = 40;

// Page look
export const UI = {
  pageBg: '#f4f7fb',
  cardBorder: '#e3e8ef',
  radius: 3, // theme spacing units -> 12px
  accent: '#257de0',
  accentSoft: '#e8f1fc',
};

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Two decimals, rounded half up the same way as the server (3.835 -> 3.84)
export const fmt2 = (n) => (Math.round(n * 100) / 100).toFixed(2);

// Dates are India dates, 'YYYY-MM-DD', the same as the server stores them
export const todayIST = () => new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
export const daysBefore = (yyyyMmDd, days) =>
  new Date(Date.parse(yyyyMmDd) - days * 86400000).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export const shortDate = (yyyyMmDd) =>
  new Date(`${yyyyMmDd}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export const longDate = (yyyyMmDd) =>
  new Date(`${yyyyMmDd}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });

// "Today", "Yesterday", "5 days ago", or the date
export const relativeDay = (yyyyMmDd, today = todayIST()) => {
  if (!yyyyMmDd) return '';
  const n = daysBetween(yyyyMmDd, today);
  if (n <= 0) return 'Today';
  if (n === 1) return 'Yesterday';
  if (n < 30) return `${n} days ago`;
  return shortDate(yyyyMmDd);
};

export const timeLabel = (hhmm) => {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm || '';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

// Same bands as the desktop report: green 40+, orange 25+, red below. Always shown with a word.
export const marksBand = (marks) => {
  if (marks == null) return null;
  if (marks >= GOOD_MARKS) return { label: 'Good', color: 'success', text: '#2e7d32' };
  if (marks >= 25) return { label: 'Fair', color: 'warning', text: '#b45309' };
  return { label: 'Needs practice', color: 'error', text: '#c62828' };
};

export const initials = (name, id) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return String(id || '?').slice(-2);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

// "shubham jadhav" -> "Shubham Jadhav"
export const titleCase = (s) => String(s || '').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

export const STATUS_LABEL = {
  paid: { label: 'Active', color: 'success' },
  waiting: { label: 'Waiting approval', color: 'info' },
  unpaid: { label: 'Unpaid', color: 'default' },
  ended: { label: 'Ended', color: 'default' },
  removed: { label: 'Removed', color: 'default' },
};

// Every calendar day from `from` to `to`, with that day's results summarised (null when no practice)
export const dailySeries = (results, from, to) => {
  const byDate = new Map();
  results.forEach((r) => {
    const d = byDate.get(r.test_date) || { passages: 0, sum: 0, best: 0 };
    d.passages += 1;
    d.sum += r.marks;
    d.best = Math.max(d.best, r.marks);
    byDate.set(r.test_date, d);
  });
  const out = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86400000) {
    const date = new Date(t).toISOString().slice(0, 10);
    const d = byDate.get(date);
    out.push({
      date,
      label: shortDate(date),
      average: d ? Math.round((d.sum / d.passages) * 100) / 100 : null,
      best: d ? d.best : null,
      passages: d ? d.passages : 0,
    });
  }
  return out;
};
