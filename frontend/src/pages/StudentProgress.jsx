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

  const load = useCallback(async (rangeFrom, rangeTo) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ from: rangeFrom, to: rangeTo });
      const response = await fetch(`/student-progress?${params}`, { credentials: 'include' });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.success) throw new Error(body.message || `Server error (${response.status})`);
      setResults(body.results.map((r) => ({ ...r, marks: Number(r.marks) })));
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
          <Chip label={`${overall.passages} passages typed`} />
          <Chip label={`${overall.students} students`} />
          <Chip label={`Average marks ${overall.average.toFixed(2)}`} />
          <Chip label={`Best ${overall.best.toFixed(2)}`} />
        </Box>
      )}

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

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
              {summary.passages} passages | {summary.students} students | Average {summary.average.toFixed(2)}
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
