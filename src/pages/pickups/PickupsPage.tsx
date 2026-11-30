import React, { useState, useMemo } from 'react';
import {
  Box, Card, CardContent, Chip, Typography, IconButton, Tooltip,
  TextField, MenuItem, Select, FormControl, InputLabel,
  Dialog, DialogTitle, DialogContent, DialogActions, Button,
  Alert, Stack, InputAdornment, CircularProgress,
} from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import SearchIcon from '@mui/icons-material/Search';
import AssignmentIndIcon from '@mui/icons-material/AssignmentInd';
import EditIcon from '@mui/icons-material/Edit';
import PageHeader from '../../components/PageHeader';
import { getPickups, assignPickup, updatePickupStatus } from '../../api/pickups';
import { getEmployees } from '../../api/employees';
import { formatDate, formatDateTime } from '../../utils/export';
import type { PickupRequest, Employee } from '../../types';

const STATUS_OPTIONS = ['Pending', 'Assigned', 'Completed', 'Cancelled'];
const statusColors: Record<string, 'default' | 'warning' | 'info' | 'success' | 'error'> = {
  Pending: 'warning', Assigned: 'info', Completed: 'success', Cancelled: 'error',
};
const orderStatusColors: Record<string, 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'> = {
  'New Order': 'info',
  'Pickup Scheduled': 'warning',
  'Picked Up': 'secondary',
  Laundry: 'warning',
  Processing: 'warning',
  'Ready For Delivery': 'info',
  'Out For Delivery': 'primary',
  Delivered: 'success',
  Cancelled: 'error',
};

const PickupsPage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [assignDialog, setAssignDialog] = useState<PickupRequest | null>(null);
  const [statusDialog, setStatusDialog] = useState<PickupRequest | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<number | ''>('');
  const [newStatus, setNewStatus] = useState('');

  const { data: pickups = [], isLoading, error } = useQuery({
    queryKey: ['pickups'],
    queryFn: getPickups,
    refetchInterval: 5_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: 'always',
  });
  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: getEmployees,
    refetchInterval: 5_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: 'always',
  });

  const deliveryBoys = (employees as Employee[]).filter((e) => ['Employee', 'DeliveryBoy'].includes(e.role));

  const assignMutation = useMutation({
    mutationFn: ({ id, empId }: { id: number; empId: number }) => assignPickup(id, empId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pickups'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['deliveries'] });
      qc.invalidateQueries({ queryKey: ['my-pickups'] });
      qc.invalidateQueries({ queryKey: ['my-deliveries'] });
      setAssignDialog(null);
      setSelectedEmployee('');
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => updatePickupStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pickups'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['deliveries'] });
      qc.invalidateQueries({ queryKey: ['my-pickups'] });
      qc.invalidateQueries({ queryKey: ['my-deliveries'] });
      setStatusDialog(null);
    },
  });

  const filtered = useMemo(() =>
    pickups.filter((p: any) => {
      const matchStatus = statusFilter === 'All' || p.status === statusFilter;
      const matchSearch = `${p.customer?.firstName ?? ''} ${p.customer?.lastName ?? ''} ${p.pickupAddress} ${p.order?.orderNumber ?? ''}`.toLowerCase().includes(search.toLowerCase());
      return matchStatus && matchSearch;
    }), [pickups, search, statusFilter]);

  const columns: GridColDef[] = [
    { field: 'id', headerName: '#', width: 42, minWidth: 42 },
    {
      field: 'order', headerName: 'Order #', flex: 0.85, minWidth: 74,
      renderCell: (p) => p.row.order?.orderNumber ? (
        <Chip
          label={p.row.order.orderNumber}
          size="small"
          sx={{ fontWeight: 800, bgcolor: '#EEF2FF', color: '#4338CA', border: '1px solid #C7D2FE', fontSize: 10 }}
        />
      ) : (
        <Typography sx={{ fontSize: 10.5, color: 'text.disabled', fontStyle: 'italic' }}>Pending</Typography>
      ),
    },
    {
      field: 'clothesCount',
      headerName: 'Clothes',
      flex: 0.6,
      minWidth: 54,
      valueGetter: (_v: unknown, row: any) => {
        const items = row.order?.orderItems;
        if (Array.isArray(items) && items.length > 0) {
          return items.reduce((s: number, i: any) => s + (Number(i.quantity) || 0), 0);
        }
        return row.order?.totalClothes || 0;
      },
      renderCell: (p) => (
        <Chip
          label={`🧺 ${p.value}`}
          size="small"
          sx={{ fontWeight: 800, fontSize: 10, bgcolor: '#F3F4F6', color: '#1F2937' }}
        />
      ),
    },
    {
      field: 'orderStatus',
      headerName: 'Order Status',
      flex: 0.85,
      minWidth: 80,
      valueGetter: (_v: unknown, row: any) => row.order?.orderStatus || '—',
      renderCell: (p) => p.value !== '—' ? (
        <Chip
          label={p.value}
          color={orderStatusColors[p.value] ?? 'default'}
          size="small"
          sx={{ fontWeight: 700, fontSize: 10, height: 20 }}
        />
      ) : (
        <Typography sx={{ fontSize: 10.5, color: 'text.disabled' }}>—</Typography>
      ),
    },
    {
      field: 'customer', headerName: 'Customer', flex: 1.1, minWidth: 90,
      renderCell: (p) => (
        <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
          <Typography sx={{ fontSize: 11.5, fontWeight: 600 }} noWrap>{p.value?.firstName} {p.value?.lastName}</Typography>
          <Typography sx={{ fontSize: 10, color: 'text.secondary' }} noWrap>{p.value?.mobileNumber}</Typography>
        </Box>
      ),
    },
    { field: 'pickupAddress', headerName: 'Address', flex: 1.15, minWidth: 92, renderCell: (p) => <Typography sx={{ fontSize: 11 }} noWrap title={p.value}>{p.value}</Typography> },
    { field: 'pickupDate', headerName: 'Date', flex: 0.7, minWidth: 68, renderCell: (p) => formatDate(p.value) },
    { field: 'pickupTime', headerName: 'Time', flex: 0.65, minWidth: 62, renderCell: (p) => <Typography sx={{ fontSize: 11 }} noWrap>{p.value}</Typography> },
    {
      field: 'status', headerName: 'Pickup', flex: 0.8, minWidth: 74,
      renderCell: (p) => <Chip label={p.value} color={statusColors[p.value] ?? 'default'} size="small" sx={{ fontWeight: 700, fontSize: 10 }} />,
    },
    { field: 'assignedEmployee', headerName: 'Assigned To', flex: 0.8, minWidth: 76, renderCell: (p) => p.value?.fullName ? <Typography sx={{ fontSize: 11.5 }} noWrap>{p.value.fullName}</Typography> : <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>Unassigned</Typography> },
    {
      field: 'actions', headerName: 'Actions', width: 66, minWidth: 66, sortable: false,
      renderCell: (p) => (
        <Stack direction="row">
          <Tooltip title="Assign Employee">
            <IconButton size="small" color="primary" onClick={() => { setAssignDialog(p.row); setSelectedEmployee(p.row.assignedEmployeeId ?? ''); }}>
              <AssignmentIndIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Update Status">
            <IconButton size="small" onClick={() => { setStatusDialog(p.row); setNewStatus(p.row.status); }}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Pickup Scheduling"
        subtitle={`${filtered.length} pickup requests`}
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Pickups' }]}
      />

      {error && filtered.length === 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Syncing pickup requests from server... Auto-retrying in the background.
        </Alert>
      )}

      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ p: 2 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField size="small" placeholder="Search customer or address..." value={search}
              onChange={(e) => setSearch(e.target.value)} sx={{ flex: 1 }}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
            />
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Status</InputLabel>
              <Select value={statusFilter} label="Status" onChange={(e) => setStatusFilter(e.target.value)}>
                <MenuItem value="All">All</MenuItem>
                {STATUS_OPTIONS.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
              </Select>
            </FormControl>
          </Stack>
        </CardContent>
      </Card>

      <Card>
        <DataGrid rows={filtered} columns={columns} loading={isLoading} autoHeight
          pageSizeOptions={[10, 25, 50]} disableRowSelectionOnClick
          initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
          sx={{ border: 'none' }}
        />
      </Card>

      {/* Assign Dialog */}
      <Dialog open={!!assignDialog} onClose={() => setAssignDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Assign Pickup #{assignDialog?.id}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" gutterBottom>Customer: {assignDialog?.customer?.firstName} {assignDialog?.customer?.lastName}</Typography>
          <Typography variant="body2" color="text.secondary" gutterBottom>Date: {formatDateTime(assignDialog?.pickupDate)}</Typography>
          <FormControl fullWidth size="small" sx={{ mt: 2 }}>
            <InputLabel>Assign To</InputLabel>
            <Select value={selectedEmployee} label="Assign To" onChange={(e) => setSelectedEmployee(Number(e.target.value))}>
              {deliveryBoys.map((e) => <MenuItem key={e.id} value={e.id}>{e.fullName} ({e.role})</MenuItem>)}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignDialog(null)}>Cancel</Button>
          <Button variant="contained" disabled={!selectedEmployee || assignMutation.isPending}
            startIcon={assignMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
            onClick={() => assignDialog && selectedEmployee && assignMutation.mutate({ id: assignDialog.id, empId: Number(selectedEmployee) })}>
            Assign
          </Button>
        </DialogActions>
      </Dialog>

      {/* Status Dialog */}
      <Dialog open={!!statusDialog} onClose={() => setStatusDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Update Pickup Status</DialogTitle>
        <DialogContent>
          <FormControl fullWidth size="small" sx={{ mt: 1 }}>
            <InputLabel>Status</InputLabel>
            <Select value={newStatus} label="Status" onChange={(e) => setNewStatus(e.target.value)}>
              {STATUS_OPTIONS.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStatusDialog(null)}>Cancel</Button>
          <Button variant="contained" disabled={statusMutation.isPending}
            onClick={() => statusDialog && statusMutation.mutate({ id: statusDialog.id, status: newStatus })}>
            Update
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default PickupsPage;
