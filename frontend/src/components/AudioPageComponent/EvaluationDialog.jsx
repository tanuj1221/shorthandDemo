// frontend\src\components\AudioPageComponent\EvaluationDialog.jsx
// Check an institute's audio: read its text on the left; listen and write remarks on the right;
// Approve / Reject stay in the bottom bar so they are always visible.
import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Checkbox,
  TextField,
  Typography,
  Box,
  Chip,
  ListItemText,
  ListSubheader,
  MenuItem,
} from '@mui/material';
import { Check, Close } from '@mui/icons-material';
import AudioPlayer from './AudioPlayer';

const SUBJECT_NAMES = {
  101: 'Shorthand Dummy Subject',
  50: 'English Shorthand 60 wpm', 51: 'English Shorthand 80 wpm', 52: 'English Shorthand 100 wpm',
  53: 'English Shorthand 120 wpm', 54: 'English Shorthand 130 wpm', 55: 'English Shorthand 140 wpm',
  56: 'English Shorthand 150 wpm', 57: 'English Shorthand 160 wpm',
  60: 'Marathi Shorthand 60 wpm', 61: 'Marathi Shorthand 80 wpm', 62: 'Marathi Shorthand 100 wpm', 63: 'Marathi Shorthand 120 wpm',
  70: 'Hindi Shorthand 60 wpm', 71: 'Hindi Shorthand 80 wpm', 72: 'Hindi Shorthand 100 wpm', 73: 'Hindi Shorthand 120 wpm',
};

// Ready remarks the admin can tick (several at once). Add, remove or reword options here.
// The institute sees the ticked remarks (one per line) followed by the admin's own remark.
const QUICK_REMARKS = [
  {
    group: 'Okay',
    items: [
      'Audio okay. Text checked and matches the audio.',
      'Audio clear and speed correct.',
      'Good recording, approved. Thank you.',
    ],
  },
  {
    group: 'Audio problems',
    items: [
      'Audio is not clear (noise in the background).',
      'Audio volume is too low.',
      'Audio is cut or incomplete.',
      'Speed does not match the selected subject (wpm).',
      'Speed is not even: it goes fast and slow in between.',
      'Long gaps or pauses in the audio.',
      'Pronunciation is not clear in many words.',
      'Extra talking or instructions inside the dictation.',
      'Sound is breaking or distorted.',
      'Audio file does not play or is damaged.',
    ],
  },
  {
    group: 'Text problems',
    items: [
      'Text does not match the audio. Please check the text.',
      'Text has spelling mistakes. Please correct and send again.',
      'Some part of the audio is missing in the text.',
      'Text has extra lines that are not in the audio.',
      'Full stops, commas or paragraphs are missing.',
      'Marathi/Hindi text is not in Unicode (old font like Shree-Lipi). Please type it in Unicode.',
    ],
  },
  {
    group: 'Other',
    items: [
      'Wrong subject selected.',
      'This passage was already sent before.',
      'This passage is the same as one already in our passage list.',
    ],
  },
];
const ALL_QUICK = QUICK_REMARKS.flatMap((g) => g.items);

// A saved remark back into ticked ready remarks + the admin's own text
const splitRemark = (remark) => {
  const lines = String(remark || '').split('\n').map((l) => l.trim()).filter(Boolean);
  return {
    picked: ALL_QUICK.filter((q) => lines.includes(q)),
    own: lines.filter((l) => !ALL_QUICK.includes(l)).join('\n'),
  };
};

const CURRENT = {
  approved: { label: 'Approved', color: 'success' },
  rejected: { label: 'Rejected', color: 'error' },
  pending: { label: 'Pending', color: 'warning' },
};

const EvaluationDialog = ({ open, submission, onClose, onSave }) => {
  const [picked, setPicked] = React.useState(() => splitRemark(submission?.remark).picked);
  const [own, setOwn] = React.useState(() => splitRemark(submission?.remark).own);
  const [saving, setSaving] = React.useState(null); // 'approved' | 'rejected' while saving
  const [remarkError, setRemarkError] = React.useState('');

  React.useEffect(() => {
    const { picked: p, own: o } = splitRemark(submission?.remark);
    setPicked(p);
    setOwn(o);
    setRemarkError('');
  }, [submission]);

  // What the institute will see
  const remark = [...picked, own.trim()].filter(Boolean).join('\n');

  const setPickedInOrder = (list) => {
    setPicked(ALL_QUICK.filter((q) => list.includes(q)));
    setRemarkError('');
  };

  const save = async (status) => {
    // A rejected institute needs to know why
    if (status === 'rejected' && !remark) {
      setRemarkError('Pick or write why it is rejected, so the institute can fix it.');
      return;
    }
    try {
      setSaving(status);
      await onSave({ ...submission, status, remark, id: submission.id });
      onClose();
    } catch (error) {
      console.error('Error saving:', error);
    } finally {
      setSaving(null);
    }
  };

  const answer = submission?.answer || '';
  const words = answer.trim() ? answer.trim().split(/\s+/).length : 0;
  const current = CURRENT[submission?.status] || CURRENT.pending;
  const subject = SUBJECT_NAMES[submission?.subjectId] || `Subject ${submission?.subjectId}`;
  const sentOn = submission?.created_at
    ? new Date(submission.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="lg" fullWidth scroll="paper">
      <DialogTitle sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <Typography variant="h6" component="span" sx={{ fontWeight: 700 }}>Check audio submission</Typography>
          <Chip size="small" label={`Now: ${current.label}`} color={current.color} variant="outlined" />
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Institute {submission?.instituteId}{submission?.InstituteName ? ` (${submission.InstituteName})` : ''}
          {' · '}{subject}{' · '}Recorded by {submission?.recorded_by || '-'}{sentOn ? ` · Sent ${sentOn}` : ''}
        </Typography>
      </DialogTitle>

      <DialogContent dividers>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 7fr) minmax(320px, 5fr)' }, gap: 3 }}>
          {/* Listen and write remarks (first on small screens) */}
          <Box sx={{ order: { xs: 1, md: 2 }, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>1. Listen</Typography>
              {submission?.link ? (
                <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}>
                  <AudioPlayer audioUrl={submission.link} />
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary">No audio file with this submission.</Typography>
              )}
            </Box>

            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>2. Remarks for the institute</Typography>

              {/* Ready remarks: tick as many as apply */}
              <TextField
                select
                size="small"
                fullWidth
                label="Ready remarks"
                value={picked}
                onChange={(e) => setPickedInOrder(typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value)}
                error={Boolean(remarkError)}
                slotProps={{
                  select: {
                    multiple: true,
                    displayEmpty: true,
                    renderValue: (sel) => (sel.length ? `${sel.length} picked` : 'Pick one or more'),
                    MenuProps: { slotProps: { paper: { sx: { maxHeight: 440, maxWidth: 520 } } } },
                  },
                  inputLabel: { shrink: true },
                }}
              >
                {QUICK_REMARKS.flatMap(({ group, items }) => [
                  <ListSubheader key={`h-${group}`} sx={{ fontWeight: 700, lineHeight: '32px' }}>{group}</ListSubheader>,
                  ...items.map((text) => (
                    <MenuItem key={text} value={text} dense sx={{ alignItems: 'flex-start' }}>
                      <Checkbox size="small" checked={picked.includes(text)} sx={{ p: 0.5, mr: 1 }} />
                      <ListItemText primary={text} slotProps={{ primary: { sx: { whiteSpace: 'normal', fontSize: 14 } } }} />
                    </MenuItem>
                  )),
                ])}
              </TextField>

              {picked.length > 0 && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, mt: 1.25 }}>
                  {picked.map((text) => (
                    <Chip
                      key={text}
                      label={text}
                      onDelete={() => setPickedInOrder(picked.filter((p) => p !== text))}
                      variant="outlined"
                      sx={{ justifyContent: 'space-between', height: 'auto', py: 0.5, '& .MuiChip-label': { whiteSpace: 'normal', py: 0.25 } }}
                    />
                  ))}
                </Box>
              )}

              {/* Admin's own words */}
              <TextField
                label="Your own remark (optional)"
                placeholder="Anything else the institute should know."
                multiline
                minRows={3}
                fullWidth
                value={own}
                onChange={(e) => { setOwn(e.target.value); if (remarkError) setRemarkError(''); }}
                error={Boolean(remarkError)}
                helperText={remarkError || 'The institute sees the picked remarks and your own remark next to its audio.'}
                sx={{ mt: 1.5 }}
              />
            </Box>
          </Box>

          {/* The institute's text */}
          <Box sx={{ order: { xs: 2, md: 1 }, minWidth: 0 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              Text sent by the institute{' '}
              <Typography component="span" variant="body2" color="text.secondary">({words} words)</Typography>
            </Typography>
            <Box
              sx={{
                p: 2,
                maxHeight: { xs: '45vh', md: '58vh' },
                overflowY: 'auto',
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                bgcolor: 'grey.50',
              }}
            >
              <Typography sx={{ whiteSpace: 'pre-wrap', fontSize: '1.05rem', lineHeight: 1.8 }}>
                {answer || 'No text was sent with this audio.'}
              </Typography>
            </Box>
          </Box>
        </Box>
      </DialogContent>

      {/* 3. Decide: always visible */}
      <DialogActions sx={{ px: 3, py: 1.5, gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="caption" color="text.secondary" sx={{ flex: '1 1 260px', mr: 'auto' }}>
          Approve shows it to students and gives the institute 200 points. Rejecting an approved passage takes the 200 points back.
        </Typography>
        <Button onClick={onClose} disabled={Boolean(saving)}>Close</Button>
        <Button
          variant="outlined" color="error" startIcon={<Close />}
          onClick={() => save('rejected')} disabled={Boolean(saving)} sx={{ minWidth: 120 }}
        >
          {saving === 'rejected' ? 'Saving...' : 'Reject'}
        </Button>
        <Button
          variant="contained" color="success" startIcon={<Check />}
          onClick={() => save('approved')} disabled={Boolean(saving)} sx={{ minWidth: 140 }}
        >
          {saving === 'approved' ? 'Saving...' : submission?.status === 'approved' ? 'Keep approved' : 'Approve'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default EvaluationDialog;
