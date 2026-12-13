// One student in the Student Progress list: practice summary and a small trend line. Click to open.
import React from 'react';
import { Avatar, Box, Card, CardActionArea, Chip, Typography } from '@mui/material';
import { ChevronRight as OpenIcon } from '@mui/icons-material';
import {
  CHART, GOOD_MARKS, MAX_MARKS, STATUS_LABEL, UI, fmt2, initials, marksBand, plural, relativeDay, titleCase,
} from './progressUtils';

// Average marks of the last practice days, oldest -> newest, on a fixed 0..50 scale
export const Sparkline = ({ points, height = 44 }) => {
  if (!points || points.length === 0) return null;
  const w = 120;
  const pad = 4;
  const x = (i) => (points.length === 1 ? w / 2 : pad + (i * (w - pad * 2)) / (points.length - 1));
  const y = (v) => pad + (1 - v / MAX_MARKS) * (height - pad * 2);
  const path = points.map((p, i) => `${x(i)},${y(p.average)}`).join(' ');
  const last = points[points.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
      <line x1={0} x2={w} y1={y(GOOD_MARKS)} y2={y(GOOD_MARKS)} stroke={CHART.axis} strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      {points.length > 1 && (
        <polyline points={path} fill="none" stroke={CHART.series} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      )}
      <circle cx={x(points.length - 1)} cy={y(last.average)} r={3.5} fill={CHART.series} stroke={CHART.surface} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
};

const StudentCard = ({ student, today, onOpen }) => {
  const band = marksBand(student.average);
  const status = STATUS_LABEL[student.status] || STATUS_LABEL.unpaid;
  const name = student.name ? titleCase(student.name) : `Student ${student.student_id}`;
  const inactiveDays = student.last_date ? Math.round((Date.parse(today) - Date.parse(student.last_date)) / 86400000) : null;

  return (
    <Card
      variant="outlined"
      sx={{
        borderRadius: UI.radius,
        borderColor: UI.cardBorder,
        height: '100%',
        transition: 'box-shadow .15s, transform .15s, border-color .15s',
        '&:hover': { boxShadow: '0 8px 24px rgba(16, 42, 84, 0.10)', transform: 'translateY(-2px)', borderColor: '#c9d6ea' },
      }}
    >
      <CardActionArea onClick={() => onOpen(student.student_id)} sx={{ height: '100%', p: 2, display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
        {/* Who */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
          <Avatar sx={{ bgcolor: UI.accentSoft, color: UI.accent, fontWeight: 700, width: 42, height: 42, fontSize: 16 }}>
            {initials(student.name, student.student_id)}
          </Avatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography sx={{ fontWeight: 700, lineHeight: 1.25 }} noWrap title={name}>{name}</Typography>
            <Typography variant="caption" color="text.secondary" noWrap component="div" title={student.subject_name}>
              ID {student.student_id}{student.subject_name ? ` · ${student.subject_name}` : ''}
            </Typography>
          </Box>
          <OpenIcon sx={{ color: 'text.disabled' }} />
        </Box>

        {student.passages > 0 ? (
          <>
            {/* Headline: average marks */}
            <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1 }}>
              <Box>
                <Typography component="span" sx={{ fontSize: 28, fontWeight: 800, lineHeight: 1, color: CHART.ink }}>
                  {fmt2(student.average)}
                </Typography>
                <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 0.5 }}>
                  / {MAX_MARKS} avg
                </Typography>
              </Box>
              <Chip size="small" label={band.label} color={band.color} variant="outlined" sx={{ fontWeight: 600 }} />
            </Box>

            <Box sx={{ mt: 1.5, mb: 0.5 }}>
              <Sparkline points={student.trend} />
              <Typography variant="caption" color="text.secondary">
                Last {plural(student.trend.length, 'practice day')}
              </Typography>
            </Box>

            {/* Small facts */}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, mt: 'auto', pt: 1.5, borderTop: `1px solid ${UI.cardBorder}` }}>
              <Fact label="Passages" value={student.passages} />
              <Fact label="Best" value={fmt2(student.best)} />
              <Fact
                label="Last practice"
                value={relativeDay(student.last_date, today)}
                warn={inactiveDays != null && inactiveDays >= 7}
              />
            </Box>
          </>
        ) : (
          <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', py: 3, borderRadius: 2, bgcolor: '#f7f9fc', border: `1px dashed ${UI.cardBorder}` }}>
            <Typography variant="body2" color="text.secondary">No practice yet</Typography>
          </Box>
        )}

        {student.status !== 'paid' && (
          <Chip size="small" label={status.label} color={status.color} sx={{ mt: 1.5, alignSelf: 'flex-start' }} />
        )}
      </CardActionArea>
    </Card>
  );
};

const Fact = ({ label, value, warn }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary" noWrap component="div">{label}</Typography>
    <Typography variant="body2" noWrap sx={{ fontWeight: 600, color: warn ? '#b45309' : CHART.ink }}>{value}</Typography>
  </Box>
);

export default StudentCard;
