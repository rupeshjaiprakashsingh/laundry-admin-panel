import React, { useState, useMemo } from 'react';
import {
  Box, Card, CardContent, TextField, Chip, Typography, IconButton, Tooltip, Grid,
  Dialog, DialogTitle, DialogContent, DialogActions, Button,
  Alert, Stack, InputAdornment, Select, MenuItem, FormControl, InputLabel,
  CircularProgress,
} from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import LockResetIcon from '@mui/icons-material/LockReset';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import Snackbar from '@mui/material/Snackbar';
import PageHeader from '../../components/PageHeader';
import ConfirmDialog from '../../components/ConfirmDialog';
import { getEmployees, deleteEmployee, updateEmployee, type UpdateEmployeePayload } from '../../api/employees';
import { registerEmployee } from '../../api/auth';
import { getBranches } from '../../api/branches';
import { formatDate } from '../../utils/export';
import type { Employee } from '../../types';
import { usePermission } from '../../hooks/useAuth';
import {
  toEditEmployeeFormState,
  validateAndBuildEmployeeUpdatePayload,
  type EditEmployeeFormState,
} from './employeeUpdateHelper';

const roleColors: Record<string, 'default' | 'primary' | 'secondary' | 'warning' | 'info'> = {
  SuperAdmin: 'primary', BranchManager: 'secondary', Employee: 'info', DeliveryBoy: 'warning',
};

const createSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  mobileNumber: z.string().min(10),
  password: z.string().min(6),
  role: z.enum(['SuperAdmin', 'BranchManager', 'Employee', 'DeliveryBoy']),
  branchId: z.number().optional(),
});

type CreateForm = z.infer<typeof createSchema>;

const EmployeesPage: React.FC = () => {
  const qc = useQueryClient();
  const isSuperAdmin = usePermission('SuperAdmin');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [defaultRole, setDefaultRole] = useState<'Employee' | 'DeliveryBoy'>('Employee');
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<EditEmployeeFormState | null>(null);
  const [editValidationError, setEditValidationError] = useState<string | null>(null);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [passwordTarget, setPasswordTarget] = useState<Employee | null>(null);
  const [quickPassword, setQuickPassword] = useState('');
  const [showQuickPassword, setShowQuickPassword] = useState(false);
  const [quickPasswordError, setQuickPasswordError] = useState<string | null>(null);
  const [snackMsg, setSnackMsg] = useState('');

  const { data: employees = [], isLoading, error } = useQuery({ queryKey: ['employees'], queryFn: getEmployees });
  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: getBranches });

  const createMutation = useMutation({
    mutationFn: (data: CreateForm) => {
      const payload = {
        fullName: data.fullName.trim(),
        email: data.email.trim(),
        mobileNumber: data.mobileNumber.trim(),
        password: data.password,
        role: data.role,
        ...(data.branchId && Number(data.branchId) > 0 ? { branchId: Number(data.branchId) } : {}),
      };
      return registerEmployee(payload);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['employees'] }); setCreateOpen(false); reset(); },
  });

  const openCreateDialog = (role: 'Employee' | 'DeliveryBoy' = 'Employee') => {
    setDefaultRole(role);
    createMutation.reset();
    reset({
      fullName: '',
      email: '',
      mobileNumber: '',
      password: '',
      role,
      branchId: branches[0]?.id ?? undefined,
    });
    setCreateOpen(true);
  };
  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteEmployee(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['employees'] }); setDeleteId(null); },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateEmployeePayload }) => updateEmployee(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      setEditForm(null);
      setEditValidationError(null);
      setShowEditPassword(false);
      setPasswordTarget(null);
      setQuickPassword('');
      setQuickPasswordError(null);
      setSnackMsg('Employee details / password updated successfully!');
    },
  });

  const openPasswordDialog = (emp: Employee) => {
    updateMutation.reset();
    setPasswordTarget(emp);
    setQuickPassword('');
    setShowQuickPassword(false);
    setQuickPasswordError(null);
  };

  const handleSaveQuickPassword = () => {
    if (!passwordTarget) return;
    const trimmed = quickPassword.trim();
    if (trimmed.length < 6) {
      setQuickPasswordError('New password must be at least 6 characters.');
      return;
    }
    setQuickPasswordError(null);
    updateMutation.mutate({ id: passwordTarget.id, data: { password: trimmed } });
  };

  const openEditDialog = (emp: Employee) => {
    updateMutation.reset();
    setEditValidationError(null);
    setShowEditPassword(false);
    setEditForm(toEditEmployeeFormState(emp));
  };

  const closeEditDialog = () => {
    setEditForm(null);
    setEditValidationError(null);
    setShowEditPassword(false);
  };

  const handleSaveEdit = () => {
    if (!editForm) return;
    const validation = validateAndBuildEmployeeUpdatePayload(editForm);
    if (!validation.valid || !validation.payload) {
      setEditValidationError(validation.error || 'Please check the details and try again.');
      return;
    }
    setEditValidationError(null);
    updateMutation.mutate({ id: editForm.id, data: validation.payload });
  };

  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<CreateForm>({
    resolver: zodResolver(createSchema), defaultValues: { role: 'Employee' },
  });

  const filtered = useMemo(() =>
    employees.filter((e) => {
      const matchRole = roleFilter === 'All' || e.role === roleFilter;
      const matchSearch = `${e.fullName} ${e.email} ${e.mobileNumber} ${e.employeeCode}`.toLowerCase().includes(search.toLowerCase());
      return matchRole && matchSearch;
    }), [employees, search, roleFilter]);

  const columns: GridColDef[] = [
    { field: 'employeeCode', headerName: 'Code', flex: 0.8, minWidth: 88, renderCell: (p) => <Typography sx={{ fontWeight: 700, fontSize: 12, color: 'primary.main' }}>{p.value}</Typography> },
    {
      field: 'fullName', headerName: 'Name', flex: 1.35, minWidth: 135,
      renderCell: (p) => (
        <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
          <Typography sx={{ fontSize: 12.5, fontWeight: 600 }} noWrap>{p.value}</Typography>
          <Typography sx={{ fontSize: 11, color: 'text.secondary' }} noWrap>{p.row.email}</Typography>
        </Box>
      ),
    },
    { field: 'mobileNumber', headerName: 'Mobile', flex: 0.9, minWidth: 102 },
    { field: 'role', headerName: 'Role', flex: 0.9, minWidth: 105, renderCell: (p) => <Chip label={p.value} color={roleColors[p.value] ?? 'default'} size="small" sx={{ fontWeight: 700, fontSize: 11 }} /> },
    { field: 'branch', headerName: 'Branch', flex: 0.9, minWidth: 100, renderCell: (p) => (p.value as { branchName?: string })?.branchName ?? '-' },
    { field: 'isActive', headerName: 'Status', flex: 0.65, minWidth: 74, renderCell: (p) => <Chip label={p.value ? 'Active' : 'Inactive'} color={p.value ? 'success' : 'error'} size="small" sx={{ fontSize: 11 }} /> },
    { field: 'createdDate', headerName: 'Joined', flex: 0.7, minWidth: 76, renderCell: (p) => formatDate(p.value) },
    {
      field: 'actions', headerName: 'Actions', width: 96, minWidth: 96, sortable: false,
      renderCell: (p) => (
        <Stack direction="row" spacing={0.25}>
          <Tooltip title="Edit Info & Email"><IconButton size="small" onClick={() => openEditDialog(p.row)}><EditIcon fontSize="small" /></IconButton></Tooltip>
          <Tooltip title="Change Password"><IconButton size="small" color="primary" onClick={() => openPasswordDialog(p.row)}><LockResetIcon fontSize="small" /></IconButton></Tooltip>
          {isSuperAdmin && (
            <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => setDeleteId(p.row.id)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
          )}
        </Stack>
      ),
    },
  ];

  if (error) return <Alert severity="error">Failed to load employees.</Alert>;

  return (
    <Box>
      <PageHeader
        title="Employee Management"
        subtitle={`${filtered.length} employees`}
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Employees' }]}
        action={isSuperAdmin ? { label: 'Add Employee', icon: <AddIcon />, onClick: () => openCreateDialog('Employee') } : undefined}
        secondaryAction={isSuperAdmin ? { label: '🛵 Add Delivery Boy', icon: <AddIcon />, onClick: () => openCreateDialog('DeliveryBoy') } : undefined}
      />

      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ p: 2 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField size="small" placeholder="Search employees..." value={search}
              onChange={(e) => setSearch(e.target.value)} sx={{ flex: 1 }}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
            />
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Role Filter</InputLabel>
              <Select value={roleFilter} label="Role Filter" onChange={(e) => setRoleFilter(e.target.value)}>
                <MenuItem value="All">All Roles</MenuItem>
                {['SuperAdmin', 'BranchManager', 'Employee', 'DeliveryBoy'].map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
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

      {/* Create Employee Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Typography sx={{ fontWeight: 700 }}>
            {defaultRole === 'DeliveryBoy' ? '🛵 Add New Delivery Boy' : 'Add New Employee'}
          </Typography>
        </DialogTitle>
        <form onSubmit={handleSubmit((data) => createMutation.mutate(data))}>
          <DialogContent>
            {createMutation.isError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {(createMutation.error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message
                  ? Array.isArray((createMutation.error as { response?: { data?: { message?: string | string[] } } }).response?.data?.message)
                    ? ((createMutation.error as { response?: { data?: { message?: string[] } } }).response?.data?.message ?? []).join(', ')
                    : (createMutation.error as { response?: { data?: { message?: string } } }).response?.data?.message
                  : (createMutation.error as Error)?.message || 'Failed to create employee. Please check the details and try again.'}
              </Alert>
            )}
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              {[
                { name: 'fullName' as const, label: 'Full Name' },
                { name: 'email' as const, label: 'Email' },
                { name: 'mobileNumber' as const, label: 'Mobile Number' },
                { name: 'password' as const, label: 'Password', type: 'password' },
              ].map(({ name, label, type }) => (
                <Grid size={{ xs: 12, sm: 6 }} key={name}>
                  <TextField {...register(name)} label={label} type={type} fullWidth size="small"
                    error={!!errors[name]} helperText={errors[name]?.message} />
                </Grid>
              ))}
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Role</InputLabel>
                  <Controller name="role" control={control} render={({ field }) => (
                    <Select {...field} label="Role">
                      {['SuperAdmin', 'BranchManager', 'Employee', 'DeliveryBoy'].map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                    </Select>
                  )} />
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Branch</InputLabel>
                  <Controller name="branchId" control={control} render={({ field }) => (
                    <Select {...field} label="Branch" value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}>
                      <MenuItem value="">None</MenuItem>
                      {branches.map((b) => <MenuItem key={b.id} value={b.id}>{b.branchName}</MenuItem>)}
                    </Select>
                  )} />
                </FormControl>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={createMutation.isPending}
              startIcon={createMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>
              Create Employee
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Edit Employee Dialog (Basic Info, Email & Password) */}
      <Dialog open={!!editForm} onClose={closeEditDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography sx={{ fontWeight: 700 }}>Edit Employee / User</Typography>
            {editForm?.employeeCode && (
              <Chip label={editForm.employeeCode} size="small" color="primary" variant="outlined" sx={{ fontWeight: 700 }} />
            )}
          </Stack>
        </DialogTitle>
        <DialogContent>
          {(editValidationError || updateMutation.isError) && (
            <Alert severity="error" sx={{ mb: 2, mt: 0.5 }}>
              {editValidationError
                ? editValidationError
                : (updateMutation.error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message
                  ? Array.isArray((updateMutation.error as { response?: { data?: { message?: string | string[] } } }).response?.data?.message)
                    ? ((updateMutation.error as { response?: { data?: { message?: string[] } } }).response?.data?.message ?? []).join(', ')
                    : (updateMutation.error as { response?: { data?: { message?: string } } }).response?.data?.message
                  : (updateMutation.error as Error)?.message || 'Failed to update employee details.'}
            </Alert>
          )}
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Full Name"
                size="small"
                fullWidth
                value={editForm?.fullName ?? ''}
                onChange={(e) => setEditForm((prev) => prev ? { ...prev, fullName: e.target.value } : null)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Email Address"
                type="email"
                size="small"
                fullWidth
                value={editForm?.email ?? ''}
                onChange={(e) => setEditForm((prev) => prev ? { ...prev, email: e.target.value } : null)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Mobile Number"
                size="small"
                fullWidth
                value={editForm?.mobileNumber ?? ''}
                onChange={(e) => setEditForm((prev) => prev ? { ...prev, mobileNumber: e.target.value } : null)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl size="small" fullWidth>
                <InputLabel>Role</InputLabel>
                <Select
                  value={editForm?.role ?? 'Employee'}
                  label="Role"
                  onChange={(e) => setEditForm((prev) => prev ? { ...prev, role: e.target.value as Employee['role'] } : null)}
                >
                  {['SuperAdmin', 'BranchManager', 'Employee', 'DeliveryBoy'].map((r) => (
                    <MenuItem key={r} value={r}>{r}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl size="small" fullWidth>
                <InputLabel>Branch</InputLabel>
                <Select
                  value={editForm?.branchId ? String(editForm.branchId) : ''}
                  label="Branch"
                  onChange={(e) =>
                    setEditForm((prev) =>
                      prev
                        ? { ...prev, branchId: e.target.value ? Number(e.target.value) : '' }
                        : null,
                    )
                  }
                >
                  <MenuItem value="">None</MenuItem>
                  {branches.map((b) => (
                    <MenuItem key={b.id} value={String(b.id)}>{b.branchName}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl size="small" fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={editForm?.isActive ? 'true' : 'false'}
                  label="Status"
                  onChange={(e) => setEditForm((prev) => prev ? { ...prev, isActive: e.target.value === 'true' } : null)}
                >
                  <MenuItem value="true">Active</MenuItem>
                  <MenuItem value="false">Inactive</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                label="New Password (Optional)"
                type={showEditPassword ? 'text' : 'password'}
                size="small"
                fullWidth
                placeholder="Enter new password to change/reset"
                helperText="Leave blank to keep existing password (minimum 6 characters to change)"
                value={editForm?.newPassword ?? ''}
                onChange={(e) => setEditForm((prev) => prev ? { ...prev, newPassword: e.target.value } : null)}
                slotProps={{
                  input: {
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          size="small"
                          edge="end"
                          onClick={() => setShowEditPassword((s) => !s)}
                          aria-label="Toggle password visibility"
                        >
                          {showEditPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeEditDialog}>Cancel</Button>
          <Button
            variant="contained"
            disabled={updateMutation.isPending}
            startIcon={updateMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
            onClick={handleSaveEdit}
          >
            Save Changes
          </Button>
        </DialogActions>
      </Dialog>

      {/* Quick Change Password Dialog (Item 10) */}
      <Dialog open={!!passwordTarget} onClose={() => setPasswordTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>
          🔑 Change Password
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {passwordTarget?.fullName} ({passwordTarget?.employeeCode} · {passwordTarget?.email})
          </Typography>
        </DialogTitle>
        <DialogContent dividers>
          {(quickPasswordError || updateMutation.isError) && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {quickPasswordError || 'Failed to update password. Please try again.'}
            </Alert>
          )}
          <TextField
            label="New Password *"
            type={showQuickPassword ? 'text' : 'password'}
            size="small"
            fullWidth
            autoFocus
            value={quickPassword}
            onChange={(e) => setQuickPassword(e.target.value)}
            placeholder="Enter new password (min 6 characters)"
            helperText="Minimum 6 characters"
            sx={{ mt: 0.5 }}
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      edge="end"
                      onClick={() => setShowQuickPassword((s) => !s)}
                    >
                      {showQuickPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPasswordTarget(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={updateMutation.isPending || quickPassword.trim().length < 6}
            startIcon={updateMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <LockResetIcon />}
            onClick={handleSaveQuickPassword}
          >
            Update Password
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={deleteId !== null} title="Delete Employee"
        message="Delete this employee permanently?" confirmLabel="Delete" severity="error"
        onConfirm={() => deleteId !== null && deleteMutation.mutate(deleteId)}
        onCancel={() => setDeleteId(null)} loading={deleteMutation.isPending}
      />

      <Snackbar
        open={!!snackMsg}
        autoHideDuration={3000}
        onClose={() => setSnackMsg('')}
        message={snackMsg}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      />
    </Box>
  );
};

export default EmployeesPage;
