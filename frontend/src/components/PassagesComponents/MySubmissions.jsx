// frontend\src\components\PassagesComponents\MySubmissions.jsx
// The institute's own audio uploads: status (pending / approved / rejected) and the admin's remark.
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import {
  CheckCircle as ApprovedIcon,
  Cancel as RejectedIcon,
  HourglassTop as PendingIcon,
  Refresh as RefreshIcon,
} from "@mui/icons-material";

const STATUS = {
  approved: { label: "Approved", color: "success", icon: <ApprovedIcon /> },
  rejected: { label: "Rejected", color: "error", icon: <RejectedIcon /> },
  pending: { label: "Pending", color: "warning", icon: <PendingIcon /> },
};

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

const MySubmissions = ({ refreshKey = 0 }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/my-audio-submissions", { credentials: "include" });
      const data = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(data)) {
        throw new Error(data?.message || "Failed to load your audio submissions");
      }
      setItems(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const count = (status) => items.filter((i) => (STATUS[i.status] ? i.status : "pending") === status).length;

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, mb: 1 }}>
        <Typography variant="h5" sx={{ fontWeight: "bold", color: "#1976D2" }}>
          My submitted audio
        </Typography>
        <Button size="small" startIcon={<RefreshIcon />} onClick={load} disabled={loading}>
          Refresh
        </Button>
      </Box>

      {!loading && !error && items.length > 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {count("approved")} approved, {count("rejected")} rejected, {count("pending")} waiting for checking
        </Typography>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", p: 3 }}>
          <CircularProgress size={28} />
        </Box>
      ) : error ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={load}>Retry</Button>}>
          {error}
        </Alert>
      ) : items.length === 0 ? (
        <Typography color="text.secondary" sx={{ p: 2, textAlign: "center" }}>
          You have not sent any audio yet.
        </Typography>
      ) : (
        <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1, overflowX: "auto" }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ "& th": { fontWeight: "bold", whiteSpace: "nowrap" } }}>
                <TableCell>Sent on</TableCell>
                <TableCell>Subject</TableCell>
                <TableCell>Audio</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Admin remark</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item) => {
                const status = STATUS[item.status] || STATUS.pending;
                return (
                  <TableRow key={item.id} sx={{ verticalAlign: "top" }}>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDate(item.created_at)}</TableCell>
                    <TableCell sx={{ minWidth: 150 }}>{item.subject_name}</TableCell>
                    <TableCell sx={{ minWidth: 240 }}>
                      <Typography variant="body2" sx={{ fontWeight: 500, wordBreak: "break-word" }}>
                        {item.file_name}
                      </Typography>
                      {item.recorded_by && (
                        <Typography variant="caption" color="text.secondary" component="div">
                          Recorded by {item.recorded_by}
                        </Typography>
                      )}
                      {item.link && (
                        <audio controls preload="none" src={item.link} style={{ width: 240, height: 36, marginTop: 6 }} />
                      )}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      <Chip size="small" icon={status.icon} label={status.label} color={status.color} variant="outlined" />
                      {item.status === "approved" && item.student_name && (
                        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}>
                          Students see it as {item.student_name}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell sx={{ minWidth: 200 }}>
                      {item.remark ? (
                        <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                          {item.remark}
                        </Typography>
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          {item.status === "pending" || !STATUS[item.status] ? "Not checked yet" : "No remark"}
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
};

export default MySubmissions;
