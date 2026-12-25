import React, { useState, useMemo } from 'react';
import {
  Box, Card, TextField, Chip, Typography, IconButton, Tooltip, Grid,
  Dialog, DialogTitle, DialogContent, DialogActions, Button,
  Alert, Stack, InputAdornment, Divider, Tabs, Tab, Snackbar, CircularProgress,
  MenuItem, Select, FormControl, InputLabel, Checkbox, FormControlLabel,
} from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import SearchIcon from '@mui/icons-material/Search';
import VisibilityIcon from '@mui/icons-material/Visibility';
import DeleteIcon from '@mui/icons-material/Delete';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import ShoppingBagIcon from '@mui/icons-material/ShoppingBag';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import ChatIcon from '@mui/icons-material/Chat';
import SendIcon from '@mui/icons-material/Send';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import DoneIcon from '@mui/icons-material/Done';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import PageHeader from '../../components/PageHeader';
import ConfirmDialog from '../../components/ConfirmDialog';
import {
  getCustomers,
  updateCustomer,
  deleteCustomer,
  deleteAllCustomers,
  sendCustomerMessage,
  getCustomerMessages,
  broadcastCustomerNotification,
  getPublicAnnouncements,
} from '../../api/customers';
import type { OrderCommunicationMessage } from '../../api/orders';
import { formatDate, formatDateTime, exportToExcel } from '../../utils/export';
import type { Customer } from '../../types';
import { usePermission } from '../../hooks/useAuth';
import {
  computeBagAssignmentSummary,
  filterCustomersByBagTab,
  getCustomerBagsCount,
} from './customerBagsHelper';

const CustomersPage: React.FC = () => {
  const qc = useQueryClient();
  const isSuperAdmin = usePermission('SuperAdmin');
  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState('');
  const [viewCustomer, setViewCustomer] = useState<Customer | null>(null);
  const [bagEditCustomer, setBagEditCustomer] = useState<Customer | null>(null);
  const [bagCountInput, setBagCountInput] = useState<number>(0);
  const [bagNotesInput, setBagNotesInput] = useState<string>('');
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null);

  // Per-customer real-time notification modal state (same UX as Order updates)
  const [messageCustomer, setMessageCustomer] = useState<Customer | null>(null);
  const [custMsgTitle, setCustMsgTitle] = useState('');
  const [custMsgBody, setCustMsgBody] = useState('');

  // Broadcast to new / all registered customers & app installs modal state
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastAudience, setBroadcastAudience] = useState<'NEW_CUSTOMERS' | 'ALL_CUSTOMERS'>('NEW_CUSTOMERS');
  const [broadcastIncludeInstalls, setBroadcastIncludeInstalls] = useState(true);
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');

  const { data: customers = [], isLoading, error } = useQuery({ queryKey: ['customers'], queryFn: getCustomers });

  const {
    data: customerMessages = [],
    isFetching: loadingCustomerMessages,
    refetch: refetchCustomerMessages,
  } = useQuery({
    queryKey: ['customer-messages', messageCustomer?.id],
    queryFn: () => (messageCustomer ? getCustomerMessages(messageCustomer.id) : Promise.resolve([])),
    enabled: !!messageCustomer,
    refetchInterval: messageCustomer ? 5000 : false,
  });

  const {
    data: publicAnnouncements = [],
    refetch: refetchPublicAnnouncements,
  } = useQuery({
    queryKey: ['public-announcements'],
    queryFn: getPublicAnnouncements,
    enabled: broadcastOpen,
  });

  const sendCustMsgMutation = useMutation({
    mutationFn: sendCustomerMessage,
    onSuccess: () => {
      setCustMsgBody('');
      refetchCustomerMessages();
      setSnack({
        msg: `Notification pushed to ${messageCustomer?.firstName || 'Customer'} (Android, Web & Email)`,
        severity: 'success',
      });
    },
    onError: (e: any) => {
      setSnack({
        msg: e?.response?.data?.message || 'Failed to send notification to customer',
        severity: 'error',
      });
    },
  });

  const broadcastMutation = useMutation({
    mutationFn: broadcastCustomerNotification,
    onSuccess: (res) => {
      setBroadcastBody('');
      refetchPublicAnnouncements();
      setSnack({
        msg: `Pushed notification to ${res.recipientCount} registered customer(s)${res.publicBroadcastPublished ? ' + newly installed Android/Web apps' : ''}!`,
        severity: 'success',
      });
    },
    onError: (e: any) => {
      setSnack({
        msg: e?.response?.data?.message || 'Failed to push broadcast notification',
        severity: 'error',
      });
    },
  });

  const bagSummary = useMemo(() => computeBagAssignmentSummary(customers), [customers]);

  const updateBagsMutation = useMutation({
    mutationFn: ({ id, bagsAssigned, bagNotes }: { id: number; bagsAssigned: number; bagNotes?: string }) =>
      updateCustomer(id, { bagsAssigned: Math.max(0, bagsAssigned), bagNotes }),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      setBagEditCustomer(null);
      setSnack({
        msg: `Updated bags for ${updated?.firstName || 'Customer'}: ${updated?.bagsAssigned ?? 0} bag(s)`,
        severity: 'success',
      });
    },
    onError: (e: any) => {
      setSnack({
        msg: e?.response?.data?.message || 'Failed to update customer bags',
        severity: 'error',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteCustomer(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['customers'] }); setDeleteId(null); },
  });

  const deleteAllMutation = useMutation({
    mutationFn: () => deleteAllCustomers(),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['customers'] }); setConfirmDeleteAll(false); },
  });

  const filtered = useMemo(
    () => filterCustomersByBagTab(customers, tab, search),
    [customers, tab, search],
  );

  const openBagDialog = (c: Customer) => {
    setBagEditCustomer(c);
    setBagCountInput(getCustomerBagsCount(c));
    setBagNotesInput(c.bagNotes || '');
  };

  const columns: GridColDef[] = [
    {
      field: 'customerCode',
      headerName: 'Code',
      flex: 0.75,
      minWidth: 78,
      renderCell: (p) => <Typography sx={{ fontWeight: 700, fontSize: 11.5, color: 'primary.main' }}>{p.value}</Typography>,
    },
    {
      field: 'name',
      headerName: 'Customer',
      flex: 1.2,
      minWidth: 112,
      valueGetter: (_v: unknown, row: Customer) => `${row.firstName} ${row.lastName}`,
      renderCell: (p) => (
        <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
          <Typography sx={{ fontSize: 12, fontWeight: 600 }} noWrap>{p.value}</Typography>
          <Typography sx={{ fontSize: 10.5, color: 'text.secondary' }} noWrap>{p.row.email}</Typography>
        </Box>
      ),
    },
    { field: 'mobileNumber', headerName: 'Mobile', flex: 0.85, minWidth: 92 },
    { field: 'pincode', headerName: 'Pincode', flex: 0.6, minWidth: 64, renderCell: (p) => p.value || '-' },
    {
      field: 'bagsAssigned',
      headerName: 'Bags Assigned',
      flex: 1.05,
      minWidth: 120,
      valueGetter: (_v: unknown, row: Customer) => getCustomerBagsCount(row),
      renderCell: (p) => {
        const count = getCustomerBagsCount(p.row);
        return (
          <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center' }}>
            <Tooltip title="Decrease bag count">
              <span>
                <IconButton
                  size="small"
                  disabled={count <= 0 || updateBagsMutation.isPending}
                  onClick={() =>
                    updateBagsMutation.mutate({
                      id: p.row.id,
                      bagsAssigned: Math.max(0, count - 1),
                      bagNotes: p.row.bagNotes,
                    })
                  }
                  sx={{ p: 0.25 }}
                >
                  <RemoveIcon sx={{ fontSize: 15 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={p.row.bagNotes ? `Notes: ${p.row.bagNotes} (Click to edit)` : 'Click to edit bags & notes'}>
              <Chip
                icon={<ShoppingBagIcon sx={{ fontSize: '13px !important' }} />}
                label={count > 0 ? `${count} Bag${count > 1 ? 's' : ''}` : 'No Bag'}
                color={count > 0 ? 'success' : 'default'}
                variant={count > 0 ? 'filled' : 'outlined'}
                size="small"
                clickable
                onClick={() => openBagDialog(p.row)}
                sx={{ fontWeight: 700, fontSize: 10.5, height: 22 }}
              />
            </Tooltip>
            <Tooltip title="Assign +1 bag">
              <IconButton
                size="small"
                color="primary"
                disabled={updateBagsMutation.isPending}
                onClick={() =>
                  updateBagsMutation.mutate({
                    id: p.row.id,
                    bagsAssigned: count + 1,
                    bagNotes: p.row.bagNotes,
                  })
                }
                sx={{ p: 0.25 }}
              >
                <AddIcon sx={{ fontSize: 15 }} />
              </IconButton>
            </Tooltip>
          </Stack>
        );
      },
    },
    {
      field: 'isServiceable',
      headerName: 'Area',
      flex: 0.75,
      minWidth: 84,
      renderCell: (p) => (
        <Chip
          label={p.row.isServiceable ? 'Serviceable' : 'Out of Area'}
          color={p.row.isServiceable ? 'success' : 'error'}
          size="small"
          sx={{ fontWeight: 700, fontSize: 10 }}
        />
      ),
    },
    {
      field: 'isActive',
      headerName: 'Status',
      flex: 0.55,
      minWidth: 64,
      renderCell: (p) => <Chip label={p.value ? 'Active' : 'Inactive'} color={p.value ? 'success' : 'error'} size="small" sx={{ fontWeight: 700, fontSize: 10 }} />,
    },
    { field: 'createdDate', headerName: 'Joined', flex: 0.65, minWidth: 74, renderCell: (p) => formatDate(p.value) },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 128,
      minWidth: 128,
      sortable: false,
      renderCell: (p) => (
        <Stack direction="row" spacing={0.25}>
          <Tooltip title="Send Real-Time Notification / Message">
            <IconButton
              size="small"
              color="warning"
              onClick={() => {
                setMessageCustomer(p.row);
                setCustMsgTitle(`Hello ${p.row.firstName || 'Customer'} — Grivana Laundry`);
                setCustMsgBody('');
              }}
            >
              <ChatIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Assign / Edit Bags">
            <IconButton size="small" color="primary" onClick={() => openBagDialog(p.row)}>
              <ShoppingBagIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="View Profile">
            <IconButton size="small" onClick={() => setViewCustomer(p.row)}>
              <VisibilityIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {isSuperAdmin && (
            <Tooltip title="Delete">
              <IconButton size="small" color="error" onClick={() => setDeleteId(p.row.id)}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Customer Management"
        subtitle={`${filtered.length} customers · ${bagSummary.customersWithBags} customers have ${bagSummary.totalBagsAssigned} laundry bag(s)`}
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Customers' }]}
        action={{
          label: 'Export Excel',
          icon: <FileDownloadIcon />,
          onClick: () =>
            exportToExcel(
              filtered.map((c) => ({
                Code: c.customerCode,
                Name: `${c.firstName} ${c.lastName}`,
                Mobile: c.mobileNumber,
                Email: c.email,
                City: c.city,
                Pincode: c.pincode,
                'Bags Assigned': getCustomerBagsCount(c),
                'Bag Notes': c.bagNotes || '',
                'Service Area': c.isServiceable ? 'Serviceable Area' : 'Out of Service Area',
                Status: c.isActive ? 'Active' : 'Inactive',
                Joined: formatDate(c.createdDate),
              })),
              'customers',
            ),
        }}
      />

      {error && customers.length === 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Syncing customers from server... Auto-retrying in the background.
        </Alert>
      )}

      <Card sx={{ mb: 2 }}>
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: 1, borderColor: 'divider', px: 1 }}
        >
          <Tab
            label={`All Customers (${bagSummary.totalCustomers})`}
            sx={{ fontWeight: 700, textTransform: 'none' }}
          />
          <Tab
            icon={<ShoppingBagIcon fontSize="small" />}
            iconPosition="start"
            label={`Bags Assigned (${bagSummary.customersWithBags} customers · ${bagSummary.totalBagsAssigned} bags)`}
            sx={{ fontWeight: 700, textTransform: 'none' }}
          />
          <Tab
            label={`No Bag Assigned (${bagSummary.customersWithoutBags})`}
            sx={{ fontWeight: 700, textTransform: 'none' }}
          />
        </Tabs>

        <Box sx={{ p: 1.5 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <TextField
              size="small"
              placeholder="Search by name, mobile, email, customer code, or bag note..."
              sx={{ flex: 1, minWidth: 220 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
            />
            <Button
              variant="contained"
              color="warning"
              startIcon={<NotificationsActiveIcon />}
              onClick={() => {
                setBroadcastTitle('Welcome to Grivana Laundry!');
                setBroadcastBody('');
                setBroadcastAudience('NEW_CUSTOMERS');
                setBroadcastIncludeInstalls(true);
                setBroadcastOpen(true);
              }}
              sx={{ whiteSpace: 'nowrap', px: 2, py: 0.9, fontWeight: 700, textTransform: 'none' }}
            >
              Push to New Customers
            </Button>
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
        </Box>
      </Card>

      <Card>
        <DataGrid
          rows={filtered}
          columns={columns}
          loading={isLoading}
          autoHeight
          pageSizeOptions={[10, 25, 50]}
          disableRowSelectionOnClick
          initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
          sx={{ border: 'none' }}
        />
      </Card>

      {/* Assign / Update Customer Bags Dialog */}
      <Dialog open={!!bagEditCustomer} onClose={() => setBagEditCustomer(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>
          🛍️ Assign Laundry Bags
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {bagEditCustomer?.firstName} {bagEditCustomer?.lastName} ({bagEditCustomer?.customerCode})
          </Typography>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <TextField
              label="Number of Bags Assigned *"
              type="number"
              size="small"
              fullWidth
              value={bagCountInput}
              onChange={(e) => setBagCountInput(Math.max(0, parseInt(e.target.value || '0', 10) || 0))}
              slotProps={{ htmlInput: { min: 0, max: 50 } }}
            />
            <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap' }}>
              {[0, 1, 2, 3, 4, 5].map((num) => (
                <Chip
                  key={num}
                  label={num === 0 ? '0 (No Bag)' : `${num} Bag${num > 1 ? 's' : ''}`}
                  size="small"
                  clickable
                  color={bagCountInput === num ? 'primary' : 'default'}
                  onClick={() => setBagCountInput(num)}
                  sx={{ fontWeight: 700 }}
                />
              ))}
            </Stack>
            <TextField
              label="Bag Number / Notes (Optional)"
              size="small"
              fullWidth
              multiline
              rows={2}
              value={bagNotesInput}
              onChange={(e) => setBagNotesInput(e.target.value)}
              placeholder="e.g. Bag #G-104 given during pickup"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBagEditCustomer(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={updateBagsMutation.isPending}
            startIcon={updateBagsMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <ShoppingBagIcon />}
            onClick={() => {
              if (!bagEditCustomer) return;
              updateBagsMutation.mutate({
                id: bagEditCustomer.id,
                bagsAssigned: bagCountInput,
                bagNotes: bagNotesInput.trim(),
              });
            }}
          >
            Save Bags
          </Button>
        </DialogActions>
      </Dialog>

      {/* View Customer */}
      <Dialog open={!!viewCustomer} onClose={() => setViewCustomer(null)} maxWidth="sm" fullWidth>
        <DialogTitle><Typography sx={{ fontWeight: 700 }}>Customer Profile</Typography></DialogTitle>
        <DialogContent dividers>
          {viewCustomer && (
            <Grid container spacing={2}>
              {[
                ['Code', viewCustomer.customerCode],
                ['Name', `${viewCustomer.firstName} ${viewCustomer.lastName}`],
                ['Mobile', viewCustomer.mobileNumber],
                ['Email', viewCustomer.email],
                ['Bags Assigned', `${getCustomerBagsCount(viewCustomer)} Bag(s)`],
                ['Bag Notes', viewCustomer.bagNotes || '-'],
                ['Service Area', viewCustomer.isServiceable ? 'Serviceable Area' : 'Out of Service Area'],
                ['Gender', viewCustomer.gender || '-'],
                ['Date of Birth', viewCustomer.dob || '-'],
                ['Address', viewCustomer.address || '-'],
                ['City', viewCustomer.city || '-'],
                ['State', viewCustomer.state || '-'],
                ['Pincode', viewCustomer.pincode || '-'],
                ['Landmark', viewCustomer.landmark || '-'],
                ['House Details', viewCustomer.houseDetails || '-'],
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
        <DialogActions>
          {viewCustomer && (
            <Button
              variant="outlined"
              startIcon={<ShoppingBagIcon />}
              onClick={() => {
                const c = viewCustomer;
                setViewCustomer(null);
                openBagDialog(c);
              }}
            >
              Edit Bags ({getCustomerBagsCount(viewCustomer)})
            </Button>
          )}
          <Button onClick={() => setViewCustomer(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Send Real-Time Message & Notification to Individual Customer (Same UX as Order Updates) */}
      <Dialog
        open={!!messageCustomer}
        onClose={() => setMessageCustomer(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1 }}>
          <NotificationsActiveIcon color="warning" />
          <Box>
            <Typography sx={{ fontWeight: 800, fontSize: 16 }}>
              Send Real-Time Notification to Customer
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {messageCustomer?.firstName} {messageCustomer?.lastName} ({messageCustomer?.customerCode}) · {messageCustomer?.mobileNumber}
            </Typography>
          </Box>
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25 }}>
            Quick templates (click to pre-fill):
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 2 }}>
            {[
              {
                label: '🎉 Welcome + ₹50 OFF',
                title: 'Welcome to Grivana Laundry!',
                body: `Welcome ${messageCustomer?.firstName || 'Customer'}! Enjoy Flat ₹50 OFF on your 1st order & FREE Delivery on orders above ₹109. Book your doorstep pickup in 30 seconds!`,
              },
              {
                label: '🚚 Free Delivery Above ₹109',
                title: 'Free Delivery Above ₹109!',
                body: `Hi ${messageCustomer?.firstName || 'Customer'}, great news! Doorstep pickup & delivery is now FREE on all standard orders above ₹109. Place your laundry order today!`,
              },
              {
                label: '🎁 First Order Reminder',
                title: 'Your Flat ₹50 OFF Offer is Waiting!',
                body: `Hi ${messageCustomer?.firstName || 'Customer'}, you haven't used your Flat ₹50 OFF first-order discount yet. Book Steam Press, Dry Cleaning, or Priority pickup on Grivana now!`,
              },
            ].map((tpl) => (
              <Chip
                key={tpl.label}
                label={tpl.label}
                size="small"
                clickable
                onClick={() => {
                  setCustMsgTitle(tpl.title);
                  setCustMsgBody(tpl.body);
                }}
                sx={{
                  fontWeight: 700,
                  fontSize: 11.5,
                  bgcolor: 'action.hover',
                  border: '1px solid',
                  borderColor: 'divider',
                  '&:hover': { bgcolor: 'primary.main', color: 'primary.contrastText' },
                }}
              />
            ))}
          </Box>

          <Stack spacing={1.5} sx={{ mb: 2.5 }}>
            <TextField
              label="Notification Title"
              size="small"
              fullWidth
              value={custMsgTitle}
              onChange={(e) => setCustMsgTitle(e.target.value)}
              placeholder="e.g. Welcome to Grivana Laundry!"
            />
            <TextField
              label="Message to Customer *"
              size="small"
              fullWidth
              multiline
              minRows={3}
              value={custMsgBody}
              onChange={(e) => setCustMsgBody(e.target.value)}
              placeholder="Type your real-time notification/message for this customer..."
            />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                variant="contained"
                startIcon={sendCustMsgMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <SendIcon />}
                disabled={!custMsgBody.trim() || sendCustMsgMutation.isPending || !messageCustomer}
                onClick={() => {
                  if (!messageCustomer) return;
                  sendCustMsgMutation.mutate({
                    customerId: messageCustomer.id,
                    title: custMsgTitle.trim() || 'Message from Grivana Laundry',
                    message: custMsgBody.trim(),
                  });
                }}
                sx={{ textTransform: 'none', fontWeight: 800, borderRadius: 2 }}
              >
                {sendCustMsgMutation.isPending ? 'Sending...' : 'Send Real-Time Notification'}
              </Button>
            </Box>
          </Stack>

          <Divider sx={{ my: 1.5 }} />

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography sx={{ fontWeight: 800, fontSize: 13.5 }}>
              📬 Message History & Read Status ({customerMessages.length})
            </Typography>
            <Button size="small" onClick={() => refetchCustomerMessages()} sx={{ textTransform: 'none', fontSize: 11 }}>
              {loadingCustomerMessages ? 'Syncing...' : '↻ Refresh Status'}
            </Button>
          </Box>

          {customerMessages.length === 0 ? (
            <Box sx={{ py: 3, textAlign: 'center', bgcolor: 'action.hover', borderRadius: 2 }}>
              <Typography variant="body2" color="text.secondary">
                No notifications sent to {messageCustomer?.firstName || 'this customer'} yet.
              </Typography>
            </Box>
          ) : (
            <Stack spacing={1.25} sx={{ maxHeight: 240, overflowY: 'auto', pr: 0.5 }}>
              {customerMessages.map((m: OrderCommunicationMessage) => (
                <Box
                  key={m.id}
                  sx={{
                    p: 1.5,
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: m.isRead ? 'success.light' : 'warning.light',
                    bgcolor: m.isRead ? 'rgba(16, 185, 129, 0.06)' : 'rgba(245, 158, 11, 0.06)',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 0.5 }}>
                    <Typography sx={{ fontWeight: 800, fontSize: 13 }}>
                      {m.title || 'Message from Grivana Laundry'}
                    </Typography>
                    <Chip
                      icon={m.isRead ? <DoneAllIcon sx={{ fontSize: '14px !important' }} /> : <DoneIcon sx={{ fontSize: '14px !important' }} />}
                      label={m.isRead ? 'Read by Customer' : 'Sent (Unread)'}
                      color={m.isRead ? 'success' : 'warning'}
                      size="small"
                      sx={{ height: 22, fontSize: 10.5, fontWeight: 800 }}
                    />
                  </Box>
                  <Typography variant="body2" sx={{ fontSize: 12.5, mb: 0.75, whiteSpace: 'pre-line' }}>
                    {m.message}
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: 11 }}>
                      Sent: {formatDateTime(m.sentDate)}
                    </Typography>
                    {m.isRead && m.readAt && (
                      <Typography variant="caption" sx={{ fontSize: 11, fontWeight: 700, color: 'success.main' }}>
                        ✓✓ Read at {formatDateTime(m.readAt)}
                      </Typography>
                    )}
                  </Box>
                </Box>
              ))}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMessageCustomer(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Broadcast Push Notification to New / All Registered Customers + Newly Installed Apps */}
      <Dialog
        open={broadcastOpen}
        onClose={() => setBroadcastOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1 }}>
          <NotificationsActiveIcon color="warning" />
          <Box>
            <Typography sx={{ fontWeight: 800, fontSize: 16 }}>
              Push Notification to New & Registered Customers
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Delivers real-time in-app banners, Android push notifications & Web alerts
            </Typography>
          </Box>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <FormControl size="small" fullWidth>
              <InputLabel>Target Audience</InputLabel>
              <Select
                label="Target Audience"
                value={broadcastAudience}
                onChange={(e) => setBroadcastAudience(e.target.value as 'NEW_CUSTOMERS' | 'ALL_CUSTOMERS')}
              >
                <MenuItem value="NEW_CUSTOMERS">New Registered Customers (No Orders Yet / Signed Up in Last 14 Days)</MenuItem>
                <MenuItem value="ALL_CUSTOMERS">All Active Registered Customers</MenuItem>
              </Select>
            </FormControl>

            <FormControlLabel
              control={
                <Checkbox
                  checked={broadcastIncludeInstalls}
                  onChange={(e) => setBroadcastIncludeInstalls(e.target.checked)}
                />
              }
              label={
                <Typography variant="body2" sx={{ fontSize: 12.5 }}>
                  Also push to newly installed Android apps & opened Web apps (before registration)
                </Typography>
              }
            />

            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
              {[
                {
                  label: '🎉 Welcome + ₹50 OFF + Free > ₹109',
                  title: 'Welcome to Grivana Laundry!',
                  body: 'Enjoy Flat ₹50 OFF on your 1st order & FREE Delivery on orders above ₹109. Book your doorstep pickup in 30 seconds!',
                },
                {
                  label: '🚚 Free Delivery Now Above ₹109!',
                  title: 'FREE Delivery Above ₹109!',
                  body: 'Great news! Free doorstep pickup & delivery is now available on all standard orders above ₹109 (earlier ₹149). Book now on Grivana!',
                },
              ].map((tpl) => (
                <Chip
                  key={tpl.label}
                  label={tpl.label}
                  size="small"
                  clickable
                  onClick={() => {
                    setBroadcastTitle(tpl.title);
                    setBroadcastBody(tpl.body);
                  }}
                  sx={{
                    fontWeight: 700,
                    fontSize: 11.5,
                    bgcolor: 'action.hover',
                    border: '1px solid',
                    borderColor: 'divider',
                    '&:hover': { bgcolor: 'primary.main', color: 'primary.contrastText' },
                  }}
                />
              ))}
            </Box>

            <TextField
              label="Notification Title"
              size="small"
              fullWidth
              value={broadcastTitle}
              onChange={(e) => setBroadcastTitle(e.target.value)}
              placeholder="e.g. Welcome to Grivana Laundry!"
            />
            <TextField
              label="Message *"
              size="small"
              fullWidth
              multiline
              minRows={3}
              value={broadcastBody}
              onChange={(e) => setBroadcastBody(e.target.value)}
              placeholder="Write the message to push to new customers & app users..."
            />

            {publicAnnouncements.length > 0 && (
              <>
                <Divider />
                <Typography sx={{ fontWeight: 800, fontSize: 13 }}>
                  📢 Recent App Install Broadcasts ({publicAnnouncements.length})
                </Typography>
                <Stack spacing={1} sx={{ maxHeight: 160, overflowY: 'auto' }}>
                  {publicAnnouncements.slice(0, 5).map((item) => (
                    <Box
                      key={item.id}
                      sx={{ p: 1.25, borderRadius: 1.5, bgcolor: 'action.hover', border: '1px solid', borderColor: 'divider' }}
                    >
                      <Typography sx={{ fontWeight: 700, fontSize: 12.5 }}>{item.title}</Typography>
                      <Typography variant="body2" sx={{ fontSize: 12 }}>{item.message}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5 }}>
                        Sent: {formatDateTime(item.sentDate)}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBroadcastOpen(false)}>Close</Button>
          <Button
            variant="contained"
            color="warning"
            startIcon={broadcastMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <SendIcon />}
            disabled={!broadcastBody.trim() || broadcastMutation.isPending}
            onClick={() => {
              broadcastMutation.mutate({
                audience: broadcastAudience,
                includeAppInstalls: broadcastIncludeInstalls,
                title: broadcastTitle.trim() || 'Message from Grivana Laundry',
                message: broadcastBody.trim(),
              });
            }}
            sx={{ fontWeight: 800, textTransform: 'none' }}
          >
            {broadcastMutation.isPending ? 'Pushing...' : 'Push Notification Now'}
          </Button>
        </DialogActions>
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

      <Snackbar
        open={!!snack}
        autoHideDuration={3500}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity={snack?.severity || 'success'} onClose={() => setSnack(null)}>
          {snack?.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default CustomersPage;
