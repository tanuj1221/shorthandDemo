// Student Progress (institute panel): every student with their practice summary.
// Click a student to see their graphs and every passage they typed (?student=<id>).
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Alert, Box, Button, CircularProgress, FormControl, InputAdornment, InputLabel, MenuItem, Paper, Select,
  TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import {
  Groups as StudentsIcon,
  Insights as AverageIcon,
  MenuBook as PassagesIcon,
  NotificationsActive as ReminderIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import StudentCard from '../components/StudentProgressComponents/StudentCard';
import StudentDetail from '../components/StudentProgressComponents/StudentDetail';
import StatTile from '../components/StudentProgressComponents/StatTile';
import { CHART, MAX_MARKS, UI, daysBefore, fmt2, plural } from '../components/StudentProgressComponents/progressUtils';

const PAGE_SIZE = 48;

const SORTS = {
  recent: { label: 'Last practice', fn: (a, b) => (b.last_date || '').localeCompare(a.last_date || '') || byName(a, b) },
  average: { label: 'Average marks', fn: (a, b) => (b.average ?? -1) - (a.average ?? -1) || byName(a, b) },
  passages: { label: 'Most passages', fn: (a, b) => b.passages - a.passages || byName(a, b) },
  name: { label: 'Name', fn: (a, b) => byName(a, b) },
};
function byName(a, b) {
  return (a.name || `~${a.student_id}`).localeCompare(b.name || `~${b.student_id}`, 'en', { sensitivity: 'base' });
}

const StudentProgress = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const openId = searchParams.get('student');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('recent');
  const [visible, setVisible] = useState(PAGE_SIZE);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/student-progress/students', { credentials: 'include' });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.success) throw new Error(body.message || `Server error (${response.status})`);
      setData(body);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setVisible(PAGE_SIZE); }, [search, filter, sort]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [openId]);

  const today = data?.today;
  const weekStart = today ? daysBefore(today, 6) : '';
  const students = useMemo(() => data?.students || [], [data]);

  // Active students with no practice in the last 7 days (never practised included)
  const needsReminder = useCallback(
    (s) => s.status === 'paid' && (!s.last_date || s.last_date < weekStart),
    [weekStart],
  );

  const totals = useMemo(() => {
    const weekPassages = students.reduce((a, s) => a + s.week_passages, 0);
    const weekMarks = students.reduce((a, s) => a + s.week_marks_sum, 0);
    return {
      students: students.filter((s) => s.status !== 'removed').length,
      practisedThisWeek: students.filter((s) => s.week_passages > 0).length,
      weekPassages,
      weekAverage: weekPassages ? weekMarks / weekPassages : null,
      reminder: students.filter(needsReminder).length,
      never: students.filter((s) => !s.passages).length,
    };
  }, [students, needsReminder]);

  const FILTERS = [
    { value: 'all', label: 'All', test: () => true },
    { value: 'week', label: 'Practised this week', test: (s) => s.week_passages > 0 },
    { value: 'reminder', label: 'No practice in 7 days', test: needsReminder },
    { value: 'never', label: 'Never practised', test: (s) => !s.passages },
  ];

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    const f = FILTERS.find((x) => x.value === filter) || FILTERS[0];
    return students
      .filter(f.test)
      .filter((s) => !q || s.student_id.includes(q) || (s.name || '').toLowerCase().includes(q))
      .sort(SORTS[sort].fn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, search, filter, sort, needsReminder]);

  const openStudent = (id) => setSearchParams({ student: id });
  const closeStudent = () => setSearchParams({});

  return (
    <Box sx={{ bgcolor: UI.pageBg, minHeight: 'calc(100vh - 64px)', py: { xs: 2, md: 4 }, px: { xs: 1.5, md: 3 } }}>
      <Box sx={{ maxWidth: 1280, mx: 'auto' }}>
        {openId ? (
          <StudentDetail studentId={openId} onBack={closeStudent} />
        ) : (
          <>
            {/* Header */}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2, mb: 3 }}>
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 800, color: CHART.ink, letterSpacing: -0.5 }}>Student Progress</Typography>
                <Typography color="text.secondary">
                  Practice results from the desktop app. Click a student to see their graphs and every passage.
                </Typography>
              </Box>
              <Button variant="outlined" startIcon={<RefreshIcon />} onClick={load} disabled={loading} sx={{ bgcolor: '#fff', textTransform: 'none', fontWeight: 600 }}>
                Refresh
              </Button>
            </Box>

            {error && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={load}>Retry</Button>}>{error}</Alert>}

            {loading && !data ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>
            ) : data && (
              <>
                {/* This week across the institute */}
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 2, mb: 3 }}>
                  <StatTile icon={<StudentsIcon />} label="Students" value={totals.students} note={`${totals.practisedThisWeek} practised this week`} />
                  <StatTile icon={<PassagesIcon />} label="Passages this week" value={totals.weekPassages} note="Last 7 days" />
                  <StatTile
                    icon={<AverageIcon />} label="Average marks this week"
                    value={totals.weekAverage != null ? fmt2(totals.weekAverage) : '-'}
                    unit={totals.weekAverage != null ? `/ ${MAX_MARKS}` : ''}
                    note={totals.weekPassages ? `Over ${plural(totals.weekPassages, 'passage')}` : 'No practice this week'}
                  />
                  <StatTile icon={<ReminderIcon />} label="Need a reminder" value={totals.reminder} note="Active, no practice in 7 days" />
                </Box>

                {/* Find */}
                <Paper variant="outlined" sx={{ p: 1.5, mb: 2, borderRadius: UI.radius, borderColor: UI.cardBorder, display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
                  <TextField
                    size="small" placeholder="Search name or ID" value={search} onChange={(e) => setSearch(e.target.value)}
                    sx={{ flex: '1 1 220px' }}
                    slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
                  />
                  <ToggleButtonGroup
                    size="small" exclusive value={filter} onChange={(_, v) => v && setFilter(v)}
                    sx={{ flexWrap: 'wrap', '& .MuiToggleButton-root': { textTransform: 'none', px: 1.5 } }}
                  >
                    {FILTERS.map((f) => {
                      const n = students.filter(f.test).length;
                      return <ToggleButton key={f.value} value={f.value}>{f.label} ({n})</ToggleButton>;
                    })}
                  </ToggleButtonGroup>
                  <FormControl size="small" sx={{ minWidth: 170 }}>
                    <InputLabel>Sort by</InputLabel>
                    <Select label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
                      {Object.entries(SORTS).map(([k, v]) => <MenuItem key={k} value={k}>{v.label}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Paper>

                {/* Students */}
                {list.length === 0 ? (
                  <Paper variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: UI.radius, borderColor: UI.cardBorder, borderStyle: 'dashed' }}>
                    <Typography color="text.secondary">
                      {students.length === 0 ? 'You have no students yet.' : 'No students match.'}
                    </Typography>
                  </Paper>
                ) : (
                  <>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                      {plural(list.length, 'student')}
                      {search.trim() ? ` matching "${search.trim()}"` : ''}
                    </Typography>
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(3, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 2 }}>
                      {list.slice(0, visible).map((s) => (
                        <StudentCard key={s.student_id} student={s} today={today} onOpen={openStudent} />
                      ))}
                    </Box>
                    {list.length > visible && (
                      <Box sx={{ textAlign: 'center', mt: 3 }}>
                        <Button variant="outlined" onClick={() => setVisible((v) => v + PAGE_SIZE)} sx={{ bgcolor: '#fff', textTransform: 'none' }}>
                          Show more ({list.length - visible} left)
                        </Button>
                      </Box>
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </Box>
    </Box>
  );
};

export default StudentProgress;
