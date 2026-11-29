import React, { useState, useMemo } from 'react';
import {
  Box, Card, TextField, Chip, Typography, IconButton, Tooltip, Grid,
  Dialog, DialogTitle, DialogContent, DialogActions, Button,
  Alert, Stack, InputAdornment, Divider,
} from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import SearchIcon from '@mui/icons-material/Search';
import VisibilityIcon from '@mui/icons-material/Visibility';
import DeleteIcon from '@mui/icons-material/Delete';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import PageHeader from '../../components/PageHeader';
import ConfirmDialog from '../../components/ConfirmDialog';
import { getCustomers, deleteCustomer, deleteAllCustomers } from '../../api/customers';
import { formatDate, exportToExcel } from '../../utils/export';
import type { Customer } from '../../types';
import { usePermission } from '../../hooks/useAuth';

const CustomersPage: React.FC = () => {
  const qc = useQueryClient();
  const isSuperAdmin = usePermission('SuperAdmin');
  const [search, setSearch] = useState('');
  const [viewCustomer, setViewCustomer] = useState<Customer | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);

  const { data: customers = [], isLoading, error } = useQuery({ queryKey: ['customers'], queryFn: getCustomers });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteCustomer(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['customers'] }); setDeleteId(null); },
  });

  const deleteAllMutation = useMutation({
    mutationFn: () => deleteAllCustomers(),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['customers'] }); setConfirmDeleteAll(false); },
  });

  const filtered = useMemo(() =>
    customers.filter((c) =>
      `${c.firstName} ${c.lastName} ${c.mobileNumber} ${c.email} ${c.customerCode}`
        .toLowerCase().includes(search.toLowerCase())
    ), [customers, search]);

  const columns: GridColDef[] = [
    { field: 'customerCode', headerName: 'Code', flex: 0.85, minWidth: 92, renderCell: (p) => <Typography sx={{ fontWeight: 700, fontSize: 12, color: 'primary.main' }}>{p.value}</Typography> },
    {
      field: 'name', headerName: 'Name', flex: 1.3, minWidth: 130,
      valueGetter: (_v: unknown, row: Customer) => `${row.firstName} ${row.lastName}`,
      renderCell: (p) => (
        <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
          <Typography sx={{ fontSize: 12.5, fontWeight: 600 }} noWrap>{p.value}</Typography>
          <Typography sx={{ fontSize: 11, color: 'text.secondary' }} noWrap>{p.row.email}</Typography>
        </Box>
      ),
    },
    { field: 'mobileNumber', headerName: 'Mobile', flex: 0.9, minWidth: 100 },
    { field: 'city', headerName: 'City', flex: 0.8, minWidth: 85, renderCell: (p) => p.value || '-' },
    { field: 'pincode', headerName: 'Pincode', flex: 0.65, minWidth: 72, renderCell: (p) => p.value || '-' },
    {
      field: 'isServiceable', headerName: 'Service Area', flex: 1.0, minWidth: 120,
      renderCell: (p) => (
        <Chip
          label={p.row.isServiceable ? 'Serviceable' : 'Out of Area'}
          color={p.row.isServiceable ? 'success' : 'error'}
          size="small"
          sx={{ fontWeight: 700, fontSize: 10.5 }}
        />
      ),
    },
    {
      field: 'isActive', headerName: 'Status', flex: 0.65, minWidth: 74,
      renderCell: (p) => <Chip label={p.value ? 'Active' : 'Inactive'} color={p.value ? 'success' : 'error'} size="small" sx={{ fontWeight: 700, fontSize: 10.5 }} />,
    },

    { field: 'createdDate', headerName: 'Joined', flex: 0.75, minWidth: 84, renderCell: (p) => formatDate(p.value) },
    {
      field: 'actions', headerName: 'Actions', width: 78, minWidth: 78, sortable: false,
      renderCell: (p) => (
        <Stack direction="row">
          <Tooltip title="View"><IconButton size="small" onClick={() => setViewCustomer(p.row)}><VisibilityIcon fontSize="small" /></IconButton></Tooltip>
          {isSuperAdmin && (
            <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => setDeleteId(p.row.id)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
          )}
        </Stack>
      ),
    },
  ];

  if (error) return <Alert severity="error">Failed to load customers.</Alert>;

  return (
    <Box>
      <PageHeader
        title="Customer Management"
        subtitle={`${filtered.length} customers`}
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Customers' }]}
        action={{ label: 'Export Excel', icon: <FileDownloadIcon />, onClick: () => exportToExcel(filtered.map((c) => ({ Code: c.customerCode, Name: `${c.firstName} ${c.lastName}`, Mobile: c.mobileNumber, Email: c.email, City: c.city, Pincode: c.pincode, 'Service Area': c.isServiceable ? 'Serviceable Area' : 'Out of Service Area', Status: c.isActive ? 'Active' : 'Inactive', Joined: formatDate(c.createdDate) })), 'customers') }}
      />

      <Card sx={{ mb: 2, p: 2 }}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <TextField
            size="small" placeholder="Search by name, mobile, email, code..." fullWidth
            value={search} onChange={(e) => setSearch(e.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
          />
          {isSuperAdmin && (
            <Button
              variant="contained"
              color="error"
              startIcon={<DeleteSweepIcon />}
              onClick={() => setConfirmDeleteAll(true)}
              sx={{ whiteSpace: 'nowrap', px: 2, py: 0.9 }}
              disabled={customers.length === 0}
            >
              Remove All Users
            </Button>
          )}
        </Stack>
      </Card>

      <Card>
        <DataGrid rows={filtered} columns={columns} loading={isLoading} autoHeight
          pageSizeOptions={[10, 25, 50]} disableRowSelectionOnClick
          initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
          sx={{ border: 'none' }}
        />
      </Card>

      {/* View Customer */}
      <Dialog open={!!viewCustomer} onClose={() => setViewCustomer(null)} maxWidth="sm" fullWidth>
        <DialogTitle><Typography sx={{ fontWeight: 700 }}>Customer Profile</Typography></DialogTitle>
        <DialogContent dividers>
          {viewCustomer && (
            <Grid container spacing={2}>
              {[
                ['Code', viewCustomer.customerCode], ['Name', `${viewCustomer.firstName} ${viewCustomer.lastName}`],
                ['Mobile', viewCustomer.mobileNumber], ['Email', viewCustomer.email],
                ['Service Area', viewCustomer.isServiceable ? 'Serviceable Area' : 'Out of Service Area'],
                ['Gender', viewCustomer.gender || '-'], ['Date of Birth', viewCustomer.dob || '-'],
                ['Address', viewCustomer.address || '-'], ['City', viewCustomer.city || '-'],
                ['State', viewCustomer.state || '-'], ['Pincode', viewCustomer.pincode || '-'],
                ['Landmark', viewCustomer.landmark || '-'], ['House Details', viewCustomer.houseDetails || '-'],
                ['Joined', formatDate(viewCustomer.createdDate)],
              ].map(([label, value]) => (
                <Grid size={{ xs: 12, sm: 6 }} key={label as string}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{label as string}</Typography>
                  <Typography sx={{ fontWeight: 600, fontSize: 14 }}>{value as string}</Typography>
                </Grid>
              ))}

              {viewCustomer.addresses && viewCustomer.addresses.length > 0 && (
                <Grid size={{ xs: 12 }}>
                  <Divider sx={{ my: 2 }} />
                  <Typography sx={{ fontWeight: 700, mb: 1 }}>Saved Addresses ({viewCustomer.addresses.length})</Typography>
                  <Stack spacing={1.5}>
                    {viewCustomer.addresses.map((addr) => (
                      <Box key={addr.id} sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                          <Typography sx={{ fontWeight: 700, fontSize: 13, color: 'primary.main' }}>
                            {addr.title}
                          </Typography>
                          {addr.isDefault && (
                            <Chip label="Default" size="small" color="success" sx={{ fontSize: 9, height: 16 }} />
                          )}
                        </Box>
                        <Typography sx={{ fontSize: 12, fontWeight: 500 }}>
                          {addr.houseDetails ? `${addr.houseDetails}, ` : ''}
                          {addr.landmark ? `(Landmark: ${addr.landmark}), ` : ''}
                          {addr.address}
                        </Typography>
                        <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>
                          {addr.city}, {addr.state} - {addr.pincode}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </Grid>
              )}
            </Grid>
          )}
        </DialogContent>
        <DialogActions><Button onClick={() => setViewCustomer(null)}>Close</Button></DialogActions>
      </Dialog>

      <ConfirmDialog
        open={deleteId !== null} title="Delete Customer"
        message="Are you sure you want to delete this customer? This action cannot be undone."
        confirmLabel="Delete" severity="error"
        onConfirm={() => deleteId !== null && deleteMutation.mutate(deleteId)}
        onCancel={() => setDeleteId(null)}
        loading={deleteMutation.isPending}
      />

      <ConfirmDialog
        open={confirmDeleteAll} title="Remove ALL Users"
        message="Are you sure you want to remove ALL registered customers and clear their test data for QA testing? This action will permanently remove all app users and cannot be undone."
        confirmLabel="Remove All Users" severity="error"
        onConfirm={() => deleteAllMutation.mutate()}
        onCancel={() => setConfirmDeleteAll(false)}
        loading={deleteAllMutation.isPending}
      />
    </Box>
  );
};

export default CustomersPage;

