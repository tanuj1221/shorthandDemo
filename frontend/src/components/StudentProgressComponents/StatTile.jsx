// A headline number with its label (KPI tile)
import React from 'react';
import { Box, Paper, Typography } from '@mui/material';
import { CHART, UI } from './progressUtils';

const StatTile = ({ icon, label, value, unit, note, children }) => (
  <Paper
    variant="outlined"
    sx={{ p: 2, borderRadius: UI.radius, borderColor: UI.cardBorder, display: 'flex', gap: 1.5, alignItems: 'flex-start', minWidth: 0 }}
  >
    {icon && (
      <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: UI.accentSoft, color: UI.accent, display: { xs: 'none', sm: 'flex' }, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {icon}
      </Box>
    )}
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.3 }}>{label}</Typography>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5, flexWrap: 'wrap' }}>
        <Typography sx={{ fontSize: 26, fontWeight: 800, lineHeight: 1.2, color: CHART.ink }}>{value}</Typography>
        {unit && <Typography variant="body2" color="text.secondary">{unit}</Typography>}
        {children}
      </Box>
      {note && <Typography variant="caption" color="text.secondary" component="div">{note}</Typography>}
    </Box>
  </Paper>
);

export default StatTile;
