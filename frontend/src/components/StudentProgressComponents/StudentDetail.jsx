// One student's progress: headline numbers, graphs and every passage they typed
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Chip, CircularProgress, Paper, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import {
  ArrowBack as BackIcon,
  CalendarMonth as DaysIcon,
  EmojiEvents as BestIcon,
  EventAvailable as LastIcon,
  Insights as AverageIcon,
  MenuBook as PassagesIcon,
} from '@mui/icons-material';
import {
  Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ReferenceLine, ResponsiveContainer,
  Tooltip as ChartTooltip, XAxis, YAxis,
} from 'recharts';
import StatTile from './StatTile';
import {
  CHART, GOOD_MARKS, MAX_MARKS, STATUS_LABEL, UI, dailySeries, daysBefore, fmt2, initials, longDate, marksBand,
  plural, relativeDay, timeLabel, titleCase,
} from './progressUtils';

const RANGES = [
  { value: '7', label: '7 days', days: 7 },
  { value: '30', label: '30 days', days: 30 },
  { value: '90', label: '90 days', days: 90 },
  { value: 'all', label: 'All time' },
];

const axisTick = { fill: CHART.ink2, fontSize: 12 };

// Value first, then details, then the date
const DayTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <Paper elevation={3} sx={{ px: 1.5, py: 1, borderRadius: 2 }}>
      {d.passages ? (
        <>
          <Typography variant="body2" sx={{ fontWeight: 700, color: CHART.ink }}>
            {d.average.toFixed(2)} <Box component="span" sx={{ fontWeight: 400, color: CHART.ink2 }}>average marks</Box>
          </Typography>
          <Typography variant="caption" sx={{ color: CHART.ink2, display: 'block' }}>
            {plural(d.passages, 'passage')} | best {d.best.toFixed(2)}
          </Typography>
        </>
      ) : (
        <Typography variant="body2" sx={{ color: CHART.ink2 }}>No practice</Typography>
      )}
      <Typography variant="caption" sx={{ color: CHART.ink2 }}>{longDate(d.date)}</Typography>
    </Paper>
  );
};

const MistakeTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <Paper elevation={3} sx={{ px: 1.5, py: 1, borderRadius: 2 }}>
      <Typography variant="body2" sx={{ fontWeight: 700, color: CHART.ink }}>
        {d.value.toFixed(1)} <Box component="span" sx={{ fontWeight: 400, color: CHART.ink2 }}>per passage</Box>
      </Typography>
      <Typography variant="caption" sx={{ color: CHART.ink2 }}>{d.name}: {d.total} in total</Typography>
    </Paper>
  );
};

const ChartCard = ({ title, note, children, height = 260 }) => (
  <Paper variant="outlined" sx={{ p: 2, borderRadius: UI.radius, borderColor: UI.cardBorder, backgroundColor: CHART.surface, minWidth: 0 }}>
    <Typography sx={{ fontWeight: 700, color: CHART.ink }}>{title}</Typography>
    {note && <Typography variant="caption" sx={{ color: CHART.ink2 }}>{note}</Typography>}
    <Box sx={{ height, mt: 1 }}>{children}</Box>
  </Paper>
);

const StudentDetail = ({ studentId, onBack }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [range, setRange] = useState(null); // chosen once the data is in

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    setRange(null);
    (async () => {
      try {
        const response = await fetch(`/student-progress/student/${encodeURIComponent(studentId)}`, { credentials: 'include' });
        const body = await response.json().catch(() => ({}));
        if (!response.ok || !body.success) throw new Error(body.message || `Server error (${response.status})`);
        if (cancelled) return;
        const results = body.results.map((r) => ({ ...r, marks: Number(r.marks) }));
        setData({ ...body, results });
        // Last 30 days if they practised in that time, otherwise everything
        const recent = results.some((r) => r.test_date >= daysBefore(body.today, 29));
        setRange(recent ? '30' : 'all');
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    })();
    return () => { cancelled = true; };
  }, [studentId]);

  const view = useMemo(() => {
    if (!data || !range) return null;
    const { today, results } = data;
    const r = RANGES.find((x) => x.value === range);
    const first = results.length ? results[results.length - 1].test_date : today;
    const from = r.days ? daysBefore(today, r.days - 1) : first;
    const rows = results.filter((x) => x.test_date >= from);
    const series = dailySeries(rows, from, today);
    const marks = rows.map((x) => x.marks);
    const sum = (k) => rows.reduce((a, x) => a + (Number(x[k]) || 0), 0);
    const mistakes = [
      { name: 'Missing words', total: sum('missed_words') },
      { name: 'Spelling', total: sum('spelling_mistakes') },
      { name: 'Extra words', total: sum('added_words') },
      { name: 'Case / grammar', total: sum('grammar_mistakes') },
    ].map((m) => ({ ...m, value: rows.length ? Math.round((m.total / rows.length) * 10) / 10 : 0 }))
      .sort((a, b) => b.value - a.value);
    return {
      rows,
      series,
      lastPoint: series.reduce((last, d, i) => (d.average != null ? i : last), -1),
      passages: rows.length,
      average: rows.length ? marks.reduce((a, b) => a + b, 0) / rows.length : null,
      best: rows.length ? Math.max(...marks) : null,
      daysPractised: new Set(rows.map((x) => x.test_date)).size,
      lastDate: results.length ? results[0].test_date : null,
      mistakes,
    };
  }, [data, range]);

  if (error) {
    return (
      <Box>
        <Button startIcon={<BackIcon />} onClick={onBack} sx={{ mb: 2 }}>All students</Button>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }
  if (!data || !view) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>
    );
  }

  const { student, today } = data;
  const name = student.name ? titleCase(student.name) : `Student ${student.student_id}`;
  const status = STATUS_LABEL[student.status] || STATUS_LABEL.unpaid;
  const band = marksBand(view.average);

  return (
    <Box>
      <Button startIcon={<BackIcon />} onClick={onBack} sx={{ mb: 2, textTransform: 'none', fontWeight: 600 }}>
        All students
      </Button>

      {/* Who */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2, sm: 3 }, mb: 3, borderRadius: UI.radius, borderColor: UI.cardBorder,
          background: 'linear-gradient(135deg, #ffffff 0%, #f1f6fd 100%)',
          display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2,
        }}
      >
        <Avatar sx={{ bgcolor: UI.accent, color: '#fff', width: 64, height: 64, fontSize: 24, fontWeight: 700 }}>
          {initials(student.name, student.student_id)}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 220 }}>
          <Typography variant="h5" sx={{ fontWeight: 800, color: CHART.ink }}>{name}</Typography>
          <Typography variant="body2" color="text.secondary">
            ID {student.student_id}{student.subject_name ? ` · ${student.subject_name}` : ''}
            {student.batchStartDate && student.batchEndDate ? ` · Batch ${student.batchStartDate} to ${student.batchEndDate}` : ''}
          </Typography>
        </Box>
        <Chip label={status.label} color={status.color} variant={student.status === 'paid' ? 'filled' : 'outlined'} sx={{ fontWeight: 600 }} />
      </Paper>

      {/* Period */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>Progress</Typography>
        <ToggleButtonGroup
          size="small" exclusive value={range} onChange={(_, v) => v && setRange(v)}
          sx={{ bgcolor: '#fff', '& .MuiToggleButton-root': { textTransform: 'none', px: 2 } }}
        >
          {RANGES.map((r) => <ToggleButton key={r.value} value={r.value}>{r.label}</ToggleButton>)}
        </ToggleButtonGroup>
      </Box>

      {/* Headline numbers for the period */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(5, 1fr)' }, gap: 2, mb: 3 }}>
        <StatTile icon={<PassagesIcon />} label="Passages typed" value={view.passages} />
        <StatTile icon={<AverageIcon />} label="Average marks" value={view.average != null ? fmt2(view.average) : '-'} unit={view.average != null ? `/ ${MAX_MARKS}` : ''}>
          {band && <Chip size="small" label={band.label} color={band.color} variant="outlined" sx={{ ml: 0.5, fontWeight: 600 }} />}
        </StatTile>
        <StatTile icon={<BestIcon />} label="Best marks" value={view.best != null ? fmt2(view.best) : '-'} />
        <StatTile icon={<DaysIcon />} label="Days practised" value={view.daysPractised} />
        <StatTile icon={<LastIcon />} label="Last practice" value={view.lastDate ? relativeDay(view.lastDate, today) : 'Never'} note={view.lastDate ? longDate(view.lastDate) : ''} />
      </Box>

      {view.passages === 0 ? (
        <Paper variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: UI.radius, borderColor: UI.cardBorder, borderStyle: 'dashed' }}>
          <Typography color="text.secondary">
            {data.results.length ? 'No practice in this period. Try a longer period.' : `${name} has not typed any passage in the desktop app yet.`}
          </Typography>
        </Paper>
      ) : (
        <>
          {/* Graphs (the passage table below is their table view) */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2, mb: 2 }}>
            <ChartCard title="Average marks per day" note={`Out of ${MAX_MARKS}. Each dot is a day with practice; the dashed line is ${GOOD_MARKS} (good).`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={view.series} margin={{ top: 12, right: 48, bottom: 0, left: 0 }} accessibilityLayer>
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
                    stroke={CHART.series} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
                    dot={{ r: 4, fill: CHART.series, stroke: CHART.surface, strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: CHART.series, stroke: CHART.surface, strokeWidth: 2 }}
                    label={({ index, x, y, value }) => (index === view.lastPoint && value != null ? (
                      <text key="last" x={x + 8} y={y} dy={4} fill={CHART.ink} fontSize={12} fontWeight={600}>{value.toFixed(2)}</text>
                    ) : null)}
                  />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Passages typed per day" note="How regularly this student practises.">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={view.series} margin={{ top: 12, right: 16, bottom: 0, left: 0 }} accessibilityLayer>
                  <CartesianGrid vertical={false} stroke={CHART.grid} />
                  <XAxis dataKey="label" tick={axisTick} axisLine={{ stroke: CHART.axis }} tickLine={false} minTickGap={16} />
                  <YAxis allowDecimals={false} tick={axisTick} axisLine={false} tickLine={false} width={32} />
                  <ChartTooltip content={<DayTooltip />} cursor={{ fill: CHART.seriesSoft }} />
                  <Bar dataKey="passages" fill={CHART.series} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </Box>

          <Box sx={{ mb: 3 }}>
            <ChartCard
              title="Where the mistakes are"
              note={`Average mistakes per passage, by kind, over ${plural(view.passages, 'passage')}. The longest bar is what to work on first.`}
              height={200}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={view.mistakes} layout="vertical" margin={{ top: 4, right: 56, bottom: 0, left: 8 }} accessibilityLayer>
                  <CartesianGrid horizontal={false} stroke={CHART.grid} />
                  <XAxis type="number" allowDecimals tick={axisTick} axisLine={{ stroke: CHART.axis }} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ ...axisTick, fill: CHART.ink }} axisLine={false} tickLine={false} width={130} />
                  <ChartTooltip content={<MistakeTooltip />} cursor={{ fill: CHART.seriesSoft }} />
                  <Bar dataKey="value" fill={CHART.series} maxBarSize={22} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                    <LabelList dataKey="value" position="right" formatter={(v) => v.toFixed(1)} style={{ fill: CHART.ink, fontSize: 12, fontWeight: 600 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </Box>

          {/* Every passage in the period */}
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
            Passages <Typography component="span" color="text.secondary">({view.passages})</Typography>
          </Typography>
          <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: UI.radius, borderColor: UI.cardBorder }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: '#f5f8fc', '& th': { fontWeight: 700, color: CHART.ink2, whiteSpace: 'nowrap' } }}>
                  <TableCell>Date</TableCell>
                  <TableCell>Time</TableCell>
                  <TableCell>Subject</TableCell>
                  <TableCell>Passage</TableCell>
                  <TableCell align="right">Mistakes</TableCell>
                  <TableCell align="right">Marks</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {view.rows.map((r) => {
                  const b = marksBand(r.marks);
                  return (
                    <TableRow key={r.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{longDate(r.test_date)}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{timeLabel(r.test_time)}</TableCell>
                      <TableCell>{r.subject_name || '-'}</TableCell>
                      <TableCell>{r.passage_name}</TableCell>
                      <TableCell align="right">
                        <Tooltip title={`Missing ${r.missed_words}, Spelling ${r.spelling_mistakes}, Extra ${r.added_words}, Case ${r.grammar_mistakes}`}>
                          <span style={{ borderBottom: '1px dotted #999', cursor: 'help' }}>{r.total_mistakes}</span>
                        </Tooltip>
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, color: b.text, whiteSpace: 'nowrap' }}>
                        {r.marks.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Box>
  );
};

export default StudentDetail;
