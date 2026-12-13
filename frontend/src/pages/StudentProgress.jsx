import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonGroup,
  Chip,
  CircularProgress,
  InputAdornment,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { Refresh as RefreshIcon, Search as SearchIcon } from '@mui/icons-material';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';

// Chart colours (light surface): one series, recessive grid/axes, secondary ink for text
const CHART = {
  series: '#257de0',
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  ink: '#191919',
  ink2: '#666666',
  surface: '#ffffff',
};
const MAX_MARKS = 50;
const GOOD_MARKS = 40;
const shortDate = (yyyyMmDd) =>
  new Date(`${yyyyMmDd}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

// One readout for both charts: the value leads, the date and details follow
const DayTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <Paper elevation={3} sx={{ px: 1.5, py: 1 }}>
      {d.passages ? (
        <>
          <Typography variant="body2" sx={{ fontWeight: 'bold', color: CHART.ink }}>
            {d.average.toFixed(2)} <Box component="span" sx={{ fontWeight: 'normal', color: CHART.ink2 }}>average marks</Box>
          </Typography>
          <Typography variant="caption" sx={{ color: CHART.ink2, display: 'block' }}>
            {d.passages} {d.passages === 1 ? 'passage' : 'passages'} | best {d.best.toFixed(2)}
          </Typography>
        </>
      ) : (
        <Typography variant="body2" sx={{ color: CHART.ink2 }}>No passages</Typography>
      )}
      <Typography variant="caption" sx={{ color: CHART.ink2 }}>{dateLabel(d.date)}</Typography>
    </Paper>
  );
};

const axisTick = { fill: CHART.ink2, fontSize: 12 };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Dates are India dates, 'YYYY-MM-DD', the same as the server stores them
const todayIST = () => new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
const daysBefore = (yyyyMmDd, days) => new Date(Date.parse(yyyyMmDd) - days * 86400000).toISOString().slice(0, 10);

const dateLabel = (yyyyMmDd) => {
  const label = new Date(`${yyyyMmDd}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
  const today = todayIST();
  if (yyyyMmDd === today) return `Today - ${label}`;
  if (yyyyMmDd === daysBefore(today, 1)) return `Yesterday - ${label}`;
  return label;
};

const timeLabel = (hhmm) => {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm || '';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

// Same colours as the desktop report: green 40+, orange 25+, red below
const marksColor = (marks) => (marks >= 40 ? '#2e7d32' : marks >= 25 ? '#ed6c02' : '#d32f2f');

const summarize = (rows) => {
  if (!rows.length) return null;
  const marks = rows.map((r) => r.marks);
  return {
    passages: rows.length,
    students: new Set(rows.map((r) => r.student_id)).size,
    average: marks.reduce((a, b) => a + b, 0) / marks.length,
    best: Math.max(...marks),
  };
};

const StudentProgress = () => {
  const [from, setFrom] = useState(daysBefore(todayIST(), 6));
  const [to, setTo] = useState(todayIST());
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadedRange, setLoadedRange] = useState(null); // the range the results belong to

  const load = useCallback(async (rangeFrom, rangeTo) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ from: rangeFrom, to: rangeTo });
      const response = await fetch(`/student-progress?${params}`, { credentials: 'include' });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.success) throw new Error(body.message || `Server error (${response.status})`);
      setResults(body.results.map((r) => ({ ...r, marks: Number(r.marks) })));
      setLoadedRange({ from: body.from, to: body.to });
    } catch (err) {
      setError(err.message);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(from, to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyRange = (newFrom, newTo) => {
    setFrom(newFrom);
    setTo(newTo);
    load(newFrom, newTo);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return results;
    return results.filter((r) =>
      String(r.student_id).includes(q) || (r.student_name || '').toLowerCase().includes(q));
  }, [results, search]);

  // Newest date first; rows inside a date are already newest first from the server
  const days = useMemo(() => {
    const byDate = new Map();
    filtered.forEach((r) => {
      if (!byDate.has(r.test_date)) byDate.set(r.test_date, []);
      byDate.get(r.test_date).push(r);
    });
    return [...byDate.entries()].map(([date, rows]) => ({ date, rows, summary: summarize(rows) }));
  }, [filtered]);

  // Every calendar day of the loaded range, oldest first, so gaps in practice show on the time axis
  const chartData = useMemo(() => {
    if (!loadedRange) return [];
    const byDate = new Map(days.map((d) => [d.date, d.summary]));
    const out = [];
    for (let t = Date.parse(loadedRange.from); t <= Date.parse(loadedRange.to); t += 86400000) {
      const date = new Date(t).toISOString().slice(0, 10);
      const s = byDate.get(date);
      out.push({
        date,
        label: shortDate(date),
        average: s ? Math.round(s.average * 100) / 100 : null,
        best: s ? s.best : null,
        passages: s ? s.passages : 0,
      });
    }
    return out;
  }, [days, loadedRange]);

  const lastPointIndex = chartData.reduce((last, d, i) => (d.average != null ? i : last), -1);
  const overall = summarize(filtered);
  const today = todayIST();

  return (
    <Paper elevation={3} sx={{ margin: 'auto', maxWidth: '95%', padding: 3, marginTop: 5, position: 'relative' }}>
      {loading && (
        <Box sx={{
          position: 'absolute', inset: 0, backgroundColor: 'rgba(255, 255, 255, 0.7)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000,
        }}>
          <CircularProgress />
        </Box>
      )}

      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 3, gap: 1, textAlign: 'center' }}>
        <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#3b82f6' }}>
          STUDENT PROGRESS
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Marks for every passage your students typed in the desktop app, date-wise.
        </Typography>
      </Box>

      {/* Filters */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', justifyContent: 'center', mb: 2 }}>
        <ButtonGroup variant="outlined" size="small" disabled={loading}>
          <Button onClick={() => applyRange(today, today)}>Today</Button>
          <Button onClick={() => applyRange(daysBefore(today, 6), today)}>Last 7 days</Button>
          <Button onClick={() => applyRange(daysBefore(today, 29), today)}>Last 30 days</Button>
        </ButtonGroup>
        <TextField
          label="From" type="date" size="small" value={from}
          onChange={(e) => setFrom(e.target.value)}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: to } }}
        />
        <TextField
          label="To" type="date" size="small" value={to}
          onChange={(e) => setTo(e.target.value)}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: from, max: today } }}
        />
        <Button variant="contained" startIcon={<RefreshIcon />} onClick={() => load(from, to)} disabled={loading || !from || !to}>
          Show
        </Button>
        <TextField
          size="small" placeholder="Search student name or ID" value={search}
          onChange={(e) => setSearch(e.target.value)}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
        />
      </Box>

      {/* Totals for the period */}
      {overall && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'center', mb: 3 }}>
          <Chip label={`${plural(overall.passages, 'passage')} typed`} />
          <Chip label={plural(overall.students, 'student')} />
          <Chip label={`Average marks ${overall.average.toFixed(2)}`} />
          <Chip label={`Best ${overall.best.toFixed(2)}`} />
        </Box>
      )}

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {/* Charts: same date range and search as the tables below (the tables are their table view) */}
      {overall && chartData.length > 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2, mb: 4 }}>
          <Paper variant="outlined" sx={{ p: 2, backgroundColor: CHART.surface }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 'bold', color: CHART.ink }}>Average marks per day</Typography>
            <Typography variant="caption" sx={{ color: CHART.ink2 }}>Out of {MAX_MARKS}. Each dot is a day with practice.</Typography>
            <Box sx={{ height: 260, mt: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 12, right: 48, bottom: 0, left: 0 }} accessibilityLayer>
                  <CartesianGrid vertical={false} stroke={CHART.grid} />
                  <XAxis dataKey="label" tick={axisTick} axisLine={{ stroke: CHART.axis }} tickLine={false} minTickGap={16} />
                  <YAxis domain={[0, MAX_MARKS]} ticks={[0, 10, 20, 30, 40, 50]} tick={axisTick} axisLine={false} tickLine={false} width={32} />
                  <ReferenceLine
                    y={GOOD_MARKS} stroke={CHART.ink2} strokeWidth={1.5} strokeDasharray="6 4"
                    label={{ value: `Good ${GOOD_MARKS}`, position: 'insideBottomLeft', fill: CHART.ink2, fontSize: 12 }}
                  />
                  <ChartTooltip content={<DayTooltip />} cursor={{ stroke: CHART.axis, strokeWidth: 1 }} />
                  <Line
                    type="linear" dataKey="average" connectNulls isAnimationActive={false}
                    label={({ index, x, y, value }) => (index === lastPointIndex && value != null ? (
                      <text key="last" x={x + 8} y={y} dy={4} fill={CHART.ink} fontSize={12} fontWeight={600}>{value.toFixed(2)}</text>
                    ) : null)}
                    stroke={CHART.series} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
                    dot={{ r: 4, fill: CHART.series, stroke: CHART.surface, strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: CHART.series, stroke: CHART.surface, strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, backgroundColor: CHART.surface }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 'bold', color: CHART.ink }}>Passages typed per day</Typography>
            <Typography variant="caption" sx={{ color: CHART.ink2 }}>
              {search.trim() ? 'For the students matching your search.' : 'By all your students.'}
            </Typography>
            <Box sx={{ height: 260, mt: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 12, right: 16, bottom: 0, left: 0 }} accessibilityLayer>
                  <CartesianGrid vertical={false} stroke={CHART.grid} />
                  <XAxis dataKey="label" tick={axisTick} axisLine={{ stroke: CHART.axis }} tickLine={false} minTickGap={16} />
                  <YAxis allowDecimals={false} tick={axisTick} axisLine={false} tickLine={false} width={32} />
                  <ChartTooltip content={<DayTooltip />} cursor={{ fill: 'rgba(37, 125, 224, 0.08)' }} />
                  <Bar dataKey="passages" fill={CHART.series} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Box>
      )}

      {!loading && !error && days.length === 0 && (
        <Typography color="text.secondary" textAlign="center" sx={{ py: 6 }}>
          {search ? 'No results for this student in this period.' : 'No passages typed by your students in this period.'}
        </Typography>
      )}

      {/* One section per date */}
      {days.map(({ date, rows, summary }) => (
        <Box key={date} sx={{ mb: 4 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 1, mb: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 'bold' }}>{dateLabel(date)}</Typography>
            <Typography variant="body2" color="text.secondary">
              {plural(summary.passages, 'passage')} | {plural(summary.students, 'student')} | Average {summary.average.toFixed(2)}
            </Typography>
          </Box>
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow sx={{ backgroundColor: '#f5f7fa' }}>
                  <TableCell sx={{ fontWeight: 'bold' }}>Time</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Student ID</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Subject</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Passage</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }} align="right">Mistakes</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }} align="right">Marks</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{timeLabel(r.test_time)}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{r.student_id}</TableCell>
                    <TableCell>{r.student_name || '-'}</TableCell>
                    <TableCell>{r.subject_name || '-'}</TableCell>
                    <TableCell>{r.passage_name}</TableCell>
                    <TableCell align="right">
                      <Tooltip title={`Spelling ${r.spelling_mistakes}, Missing ${r.missed_words}, Extra ${r.added_words}, Case ${r.grammar_mistakes}`}>
                        <span>{r.total_mistakes}</span>
                      </Tooltip>
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 'bold', color: marksColor(r.marks) }}>
                      {r.marks.toFixed(2)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      ))}
    </Paper>
  );
};

export default StudentProgress;
