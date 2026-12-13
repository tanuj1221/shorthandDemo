// frontend/src/components/AudioPageComponent/AudioRow.jsx
import React, { useState } from 'react';
import {
  TableRow,
  TableCell,
  Box,
  Avatar,
  IconButton,
  Typography,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  CircularProgress,
  Link,
} from '@mui/material';
import {
  FactCheck,
  Delete,
  Person,
  School,
  Subject,
} from '@mui/icons-material';
import StatusChip from './StatusChip';
import AudioPlayer from './AudioPlayer';

const AudioRow = ({ 
  submission, 
  onSelect,
  onDelete,
  disabled = false 
}) => {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleDeleteClick = () => {
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    try {
      setIsLoading(true);
      await onDelete(submission.id);
      setDeleteDialogOpen(false);
    } catch (error) {
      console.error('Delete failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const truncateText = (text, maxLength) => {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  return (
    <>
      <TableRow
        sx={{
          '&:hover': {
            backgroundColor: 'action.hover'
          }
        }}
      >
        <TableCell sx={{ minWidth: 300 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {submission.link && (
              <Box sx={{ width: '100%' }}>
                <AudioPlayer audioUrl={submission.link} />
              </Box>
            )}
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="contained"
                size="small"
                startIcon={<FactCheck />}
                onClick={() => onSelect(submission)}
                disabled={disabled}
                sx={{ textTransform: 'none', fontWeight: 600 }}
              >
                {submission.status === 'pending' ? 'Check & approve' : 'Check again'}
              </Button>

              <Tooltip title="Delete">
                <span>
                  <IconButton 
                    onClick={handleDeleteClick}
                    disabled={disabled}
                    color="error"
                  >
                    <Delete />
                  </IconButton>
                </span>
              </Tooltip>
            </Box>
          </Box>
        </TableCell>

        <TableCell>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Avatar sx={{ bgcolor: 'primary.main', width: 24, height: 24 }}>
              <School fontSize="small" />
            </Avatar>
            <Typography>{submission.instituteId}</Typography>
          </Box>
        </TableCell>

        <TableCell>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Avatar sx={{ bgcolor: 'secondary.main', width: 24, height: 24 }}>
              <Subject fontSize="small" />
            </Avatar>
            <Typography>{submission.subjectId}</Typography>
          </Box>
        </TableCell>

        <TableCell>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Avatar sx={{ bgcolor: 'info.main', width: 24, height: 24 }}>
              <Person fontSize="small" />
            </Avatar>
            <Typography>{submission.recorded_by}</Typography>
          </Box>
        </TableCell>

        <TableCell>
          <StatusChip status={submission.status} />
        </TableCell>

        <TableCell>
          <Typography>
            {formatDate(submission.created_at)}
          </Typography>
        </TableCell>

        <TableCell>
          <Box sx={{ maxWidth: 300 }}>
            <Typography>
              {truncateText(submission.answer, 100)}
              {submission.answer?.length > 100 && (
                <Link
                  component="button"
                  variant="body2"
                  onClick={() => onSelect(submission)}
                  sx={{ ml: 1 }}
                >
                  Read & check
                </Link>
              )}
            </Typography>
          </Box>
        </TableCell>
      </TableRow>

      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete this audio submission? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button 
            onClick={() => setDeleteDialogOpen(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleDeleteConfirm}
            color="error"
            variant="contained"
            disabled={isLoading}
          >
            {isLoading ? <CircularProgress size={24} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default AudioRow;