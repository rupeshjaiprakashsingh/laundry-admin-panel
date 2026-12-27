import React, { useState } from 'react';
import {
  Box, Card, CardContent, Typography, TextField, Button, Grid,
  Divider, Alert, Chip, Stack, CircularProgress, Snackbar,
  Dialog, DialogTitle, DialogContent, DialogActions, Tabs, Tab,
} from '@mui/material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import PersonIcon from '@mui/icons-material/Person';
import BusinessIcon from '@mui/icons-material/Business';
import DescriptionIcon from '@mui/icons-material/Description';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import SaveIcon from '@mui/icons-material/Save';
import CampaignIcon from '@mui/icons-material/Campaign';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import PageHeader from '../../components/PageHeader';
import ConfirmDialog from '../../components/ConfirmDialog';
import { useAuth, usePermission } from '../../hooks/useAuth';
import { getBranches, createBranch, updateBranch, deleteBranch } from '../../api/branches';
import { updateEmployee } from '../../api/employees';
import { getTimeSlotsAdmin, createTimeSlot, updateTimeSlot, deleteTimeSlot } from '../../api/timeSlots';
import { getLegalContent, updateLegalContent } from '../../api/legal';
import type { Branch } from '../../types';
import {
  addOrUpdateStoreClosedDate,
  parseStoreClosedDates,
  removeStoreClosedDate,
  toggleStoreClosedDateActive,
  type StoreClosedDateEntry,
} from './storeClosedDatesHelper';
import {
  applyBulkSlotPreset,
  DEFAULT_HOME_LIVE_PROMO,
  getSlotOverrideEntry,
  parseHomeLivePromo,
  parseSlotOverrides,
  setSlotOverrideEntry,
  type HomeLivePromoConfig,
  type SlotBookingOverridesConfig,
} from './slotOverridesHelper';

const profileSchema = z.object({ fullName: z.string().min(2), mobileNumber: z.string().min(10) });
type ProfileForm = z.infer<typeof profileSchema>;

const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const isSuperAdmin = usePermission('SuperAdmin');
  const qc = useQueryClient();
  const [snack, setSnack] = useState('');
  const [closedDateInput, setClosedDateInput] = useState('');
  const [closedReasonInput, setClosedReasonInput] = useState('');
  const [branchFormOpen, setBranchFormOpen] = useState(false);
  const [editBranch, setEditBranch] = useState<Branch | null>(null);
  const [deleteBranchId, setDeleteBranchId] = useState<number | null>(null);
  const [branchName, setBranchName] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchContact, setBranchContact] = useState('');

  // Time Slot states
  const [slotFormOpen, setSlotFormOpen] = useState(false);
  const [editSlot, setEditSlot] = useState<any>(null);
  const [deleteSlotId, setDeleteSlotId] = useState<number | null>(null);
  const [slotName, setSlotName] = useState('');
  const [slotCapacity, setSlotCapacity] = useState(20);
  const [slotActive, setSlotActive] = useState(true);

  const [slotTab, setSlotTab] = useState(0);
  const [overrideDate, setOverrideDate] = useState(''); // '' = All Days (Default), or 'YYYY-MM-DD'
  const [slotOverridesDraft, setSlotOverridesDraft] = useState<SlotBookingOverridesConfig>({
    defaultSlotOverrides: {},
    dateOverrides: {},
  });
  const [homePromoDraft, setHomePromoDraft] = useState<HomeLivePromoConfig>({ ...DEFAULT_HOME_LIVE_PROMO });

  // Legal Content Management states
  const [legalTab, setLegalTab] = useState(1); // 0: Privacy Policy, 1: Terms of Use, 2: FAQ, 3: About Grivana
  const legalKeys = ['privacy-policy', 'terms-of-use', 'faq', 'about-grivana'];
  const legalLabels = ['Privacy Policy', 'Terms of Use', 'Frequently Asked Questions (FAQ)', 'About Grivana'];
  const currentLegalKey = legalKeys[legalTab] || 'terms-of-use';
  const [legalTitle, setLegalTitle] = useState('');
  const [legalContentText, setLegalContentText] = useState('');

  const { data: currentLegal, isLoading: isLegalLoading } = useQuery({
    queryKey: ['legalContent', currentLegalKey],
    queryFn: () => getLegalContent(currentLegalKey),
  });

  React.useEffect(() => {
    if (currentLegal) {
      setLegalTitle(currentLegal.title || legalLabels[legalTab]);
      setLegalContentText(currentLegal.content || '');
    }
  }, [currentLegal, legalTab]);

  const updateLegalMutation = useMutation({
    mutationFn: (data: { title?: string; content: string }) =>
      updateLegalContent(currentLegalKey, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['legalContent', currentLegalKey] });
      setSnack(`${legalLabels[legalTab]} updated successfully!`);
    },
    onError: (err: any) => {
      setSnack(err.response?.data?.message || 'Failed to update legal content');
    },
  });

  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: getBranches });
  const { data: timeSlots = [] } = useQuery({ queryKey: ['timeSlots'], queryFn: getTimeSlotsAdmin });
  const { data: storeClosedLegal, isLoading: isClosedDatesLoading } = useQuery({
    queryKey: ['legalContent', 'store-closed-dates'],
    queryFn: () => getLegalContent('store-closed-dates'),
  });
  const { data: slotOverridesLegal } = useQuery({
    queryKey: ['legalContent', 'slot-booking-overrides'],
    queryFn: () => getLegalContent('slot-booking-overrides'),
  });
  const { data: homePromoLegal } = useQuery({
    queryKey: ['legalContent', 'home-live-promo'],
    queryFn: () => getLegalContent('home-live-promo'),
  });

  React.useEffect(() => {
    if (slotOverridesLegal?.content) {
      setSlotOverridesDraft(parseSlotOverrides(slotOverridesLegal.content));
    }
  }, [slotOverridesLegal?.content]);

  React.useEffect(() => {
    if (homePromoLegal?.content) {
      setHomePromoDraft(parseHomeLivePromo(homePromoLegal.content));
    }
  }, [homePromoLegal?.content]);

  const saveSlotOverridesMutation = useMutation({
    mutationFn: (cfg: SlotBookingOverridesConfig) =>
      updateLegalContent('slot-booking-overrides', {
        title: 'Slot Booking & Capacity Overrides',
        content: JSON.stringify(cfg),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['legalContent', 'slot-booking-overrides'] });
      setSnack('Slot availability & booked counts updated live for Android and Web customers!');
    },
    onError: (err: any) => {
      setSnack(err?.response?.data?.message || 'Failed to save slot availability overrides');
    },
  });

  const saveHomePromoMutation = useMutation({
    mutationFn: (cfg: HomeLivePromoConfig) =>
      updateLegalContent('home-live-promo', {
        title: 'Home Live Activity & Promo Banner',
        content: JSON.stringify(cfg),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['legalContent', 'home-live-promo'] });
      setSnack('Home Live Activity Banner updated live on Android & Web apps!');
    },
    onError: (err: any) => {
      setSnack(err?.response?.data?.message || 'Failed to save Home Live Banner settings');
    },
  });

  const storeClosedDates = React.useMemo<StoreClosedDateEntry[]>(
    () => parseStoreClosedDates(storeClosedLegal?.content),
    [storeClosedLegal?.content],
  );

  const saveClosedDatesMutation = useMutation({
    mutationFn: (entries: StoreClosedDateEntry[]) =>
      updateLegalContent('store-closed-dates', {
        title: 'Store Closed Dates',
        content: JSON.stringify(entries),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['legalContent', 'store-closed-dates'] });
      setClosedDateInput('');
      setClosedReasonInput('');
      setSnack('Store closed days updated! Customer pickup slots on closed days are automatically blocked.');
    },
    onError: (err: any) => {
      setSnack(err?.response?.data?.message || 'Failed to save store closed days');
    },
  });

  const isSlotBefore11Am = (name: string) => {
    const lower = (name || '').toLowerCase();
    return (
      lower.includes('6 am') ||
      lower.includes('7 am') ||
      lower.includes('8 am') ||
      lower.includes('9 am') ||
      lower.includes('10 am') ||
      lower.includes('before 11')
    ) && !lower.includes('11 am -') && !lower.includes('12 pm') && !lower.includes('pm');
  };

  const prioritySlots = React.useMemo(() => {
    return (timeSlots as any[]).filter((ts) => isSlotBefore11Am(ts.slotName));
  }, [timeSlots]);

  const normalSlots = React.useMemo(() => {
    return (timeSlots as any[]).filter((ts) => !isSlotBefore11Am(ts.slotName));
  }, [timeSlots]);

  const updateProfileMutation = useMutation({
    mutationFn: (data: Partial<{ fullName: string; mobileNumber: string }>) => updateEmployee(user!.userId, data),
    onSuccess: () => setSnack('Profile updated successfully!'),
  });

  const createBranchMutation = useMutation({
    mutationFn: createBranch,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['branches'] }); setBranchFormOpen(false); setSnack('Branch created!'); },
  });
  const updateBranchMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Branch> }) => updateBranch(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['branches'] }); setEditBranch(null); setBranchFormOpen(false); setSnack('Branch updated!'); },
  });
  const deleteBranchMutation = useMutation({
    mutationFn: deleteBranch,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['branches'] }); setDeleteBranchId(null); setSnack('Branch deleted!'); },
  });

  // Time Slot mutations
  const createSlotMutation = useMutation({
    mutationFn: (data: any) => createTimeSlot({
      slotName: String(data.slotName).trim(),
      maxCapacity: Number(data.maxCapacity) || 20,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timeSlots'] });
      setSlotFormOpen(false);
      setSnack('Time slot created successfully!');
    },
    onError: (err: any) => {
      setSnack(err.response?.data?.message || 'Failed to create time slot');
    },
  });

  const updateSlotMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => updateTimeSlot(id, {
      slotName: data.slotName ? String(data.slotName).trim() : undefined,
      maxCapacity: data.maxCapacity !== undefined ? Number(data.maxCapacity) : undefined,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : undefined,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timeSlots'] });
      setEditSlot(null);
      setSlotFormOpen(false);
      setSnack('Time slot updated successfully!');
    },
    onError: (err: any) => {
      setSnack(err.response?.data?.message || 'Failed to update time slot');
    },
  });

  const deleteSlotMutation = useMutation({
    mutationFn: deleteTimeSlot,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timeSlots'] });
      setDeleteSlotId(null);
      setSnack('Time slot deleted!');
    },
    onError: (err: any) => {
      setSnack(err.response?.data?.message || 'Failed to delete time slot');
    },
  });

  const { register, handleSubmit, formState: { errors } } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: user?.fullName ?? '', mobileNumber: '' },
  });

  const openBranchEdit = (b: Branch) => {
    setEditBranch(b);
    setBranchName(b.branchName); setBranchCode(b.branchCode);
    setBranchAddress(b.address ?? ''); setBranchContact(b.contactNumber ?? '');
    setBranchFormOpen(true);
  };

  return (
    <Box>
      <PageHeader title="Settings" subtitle="Manage your profile and system settings"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Settings' }]}
      />

      <Grid container spacing={3}>
        {/* Profile */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5 }}>
                <PersonIcon color="primary" />
                <Typography sx={{ fontWeight: 700 }}>My Profile</Typography>
              </Box>
              <Box sx={{ mb: 2, display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <Chip label={user?.role} color="primary" size="small" sx={{ fontWeight: 700 }} />
                <Typography variant="body2" color="text.secondary">{user?.email}</Typography>
              </Box>
              <form onSubmit={handleSubmit((data) => updateProfileMutation.mutate(data))}>
                <Stack spacing={2}>
                  <TextField {...register('fullName')} label="Full Name" size="small" fullWidth
                    error={!!errors.fullName} helperText={errors.fullName?.message} />
                  <TextField {...register('mobileNumber')} label="Mobile Number" size="small" fullWidth
                    error={!!errors.mobileNumber} helperText={errors.mobileNumber?.message} />
                  <Button type="submit" variant="contained" disabled={updateProfileMutation.isPending}
                    startIcon={updateProfileMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>
                    Update Profile
                  </Button>
                </Stack>
              </form>
            </CardContent>
          </Card>
        </Grid>

        {/* API Info */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography sx={{ fontWeight: 700 }} gutterBottom>System Info</Typography>
              <Divider sx={{ mb: 2 }} />
              {[
                ['Panel Version', '1.0.0'],
                ['Backend URL', 'http://localhost:5000'],
                ['Your Role', user?.role ?? '-'],
                ['Employee Code', user?.employeeCode ?? '-'],
              ].map(([label, value]) => (
                <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="body2" color="text.secondary">{label}</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{value}</Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>

        {/* Store Closed Days / Holidays Manager (Item 4) */}
        <Grid size={{ xs: 12 }}>
          <Card sx={{ border: '1.5px solid', borderColor: 'warning.light' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <EventBusyIcon color="warning" />
                  <Box>
                    <Typography sx={{ fontWeight: 800 }}>
                      📅 Store Closed Days &amp; Holidays (Keep Store Closed on Specific Day)
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Add any date when the laundry / store will remain closed. On active closed dates, all customer pickup time slots are automatically marked closed.
                    </Typography>
                  </Box>
                </Box>
                <Chip
                  label={`${storeClosedDates.filter((d) => d.isActive).length} Active Closed Day(s)`}
                  color={storeClosedDates.some((d) => d.isActive) ? 'warning' : 'default'}
                  size="small"
                  sx={{ fontWeight: 700 }}
                />
              </Box>

              <Divider sx={{ mb: 2 }} />

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2, alignItems: { sm: 'center' } }}>
                <TextField
                  type="date"
                  label="Select Closed Date *"
                  size="small"
                  value={closedDateInput}
                  onChange={(e) => setClosedDateInput(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ minWidth: 180 }}
                />
                <TextField
                  label="Reason / Holiday Name (e.g. Festival Holiday, Maintenance)"
                  size="small"
                  fullWidth
                  value={closedReasonInput}
                  onChange={(e) => setClosedReasonInput(e.target.value)}
                  placeholder="e.g. Closed for Festival / Weekly Off / Maintenance"
                />
                <Button
                  variant="contained"
                  color="warning"
                  startIcon={saveClosedDatesMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <AddIcon />}
                  disabled={!closedDateInput || saveClosedDatesMutation.isPending}
                  onClick={() => {
                    const next = addOrUpdateStoreClosedDate(storeClosedDates, closedDateInput, closedReasonInput, true);
                    saveClosedDatesMutation.mutate(next);
                  }}
                  sx={{ whiteSpace: 'nowrap', fontWeight: 700 }}
                >
                  Mark Day Closed
                </Button>
              </Stack>

              {isClosedDatesLoading ? (
                <CircularProgress size={22} />
              ) : storeClosedDates.length === 0 ? (
                <Alert severity="success" sx={{ py: 0.5 }}>
                  Store is currently open on all days. Select a date above whenever you want to keep the store closed on a specific day.
                </Alert>
              ) : (
                <Grid container spacing={1.5}>
                  {storeClosedDates.map((entry) => (
                    <Grid size={{ xs: 12, sm: 6, md: 4 }} key={entry.date}>
                      <Box
                        sx={{
                          p: 1.5,
                          borderRadius: 2,
                          border: '1.5px solid',
                          borderColor: entry.isActive ? 'warning.main' : 'divider',
                          bgcolor: entry.isActive ? 'action.hover' : 'background.paper',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 1,
                        }}
                      >
                        <Box sx={{ overflow: 'hidden' }}>
                          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 0.25 }}>
                            <Chip
                              label={`📅 ${entry.date}`}
                              size="small"
                              color={entry.isActive ? 'warning' : 'default'}
                              sx={{ fontWeight: 800 }}
                            />
                            <Chip
                              label={entry.isActive ? 'Closed' : 'Re-Opened'}
                              size="small"
                              color={entry.isActive ? 'error' : 'success'}
                              variant="outlined"
                              sx={{ fontWeight: 700, fontSize: 10 }}
                            />
                          </Stack>
                          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block' }} noWrap>
                            {entry.reason}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center' }}>
                          <Switch
                            size="small"
                            color="warning"
                            checked={entry.isActive}
                            onChange={() => {
                              const next = toggleStoreClosedDateActive(storeClosedDates, entry.date);
                              saveClosedDatesMutation.mutate(next);
                            }}
                          />
                          {isSuperAdmin && (
                            <Button
                              size="small"
                              color="error"
                              sx={{ minWidth: 32, p: 0.5 }}
                              onClick={() => {
                                const next = removeStoreClosedDate(storeClosedDates, entry.date);
                                saveClosedDatesMutation.mutate(next);
                              }}
                            >
                              <DeleteIcon fontSize="small" />
                            </Button>
                          )}
                        </Stack>
                      </Box>
                    </Grid>
                  ))}
                </Grid>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Branches (SuperAdmin only) */}
        {user?.role === 'SuperAdmin' && (
          <Grid size={{ xs: 12 }}>
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <BusinessIcon color="primary" />
                    <Typography sx={{ fontWeight: 700 }}>Branch Management</Typography>
                  </Box>
                  <Button variant="contained" size="small" startIcon={<AddIcon />}
                    onClick={() => { setEditBranch(null); setBranchName(''); setBranchCode(''); setBranchAddress(''); setBranchContact(''); setBranchFormOpen(true); }}>
                    Add Branch
                  </Button>
                </Box>
                <Divider sx={{ mb: 2 }} />
                <Grid container spacing={2}>
                  {(branches as Branch[]).map((b) => (
                    <Grid size={{ xs: 12, sm: 6, md: 4 }} key={b.id}>
                      <Box sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <Box>
                            <Typography sx={{ fontWeight: 700 }}>{b.branchName}</Typography>
                            <Chip label={b.branchCode} size="small" color="secondary" sx={{ my: 0.5 }} />
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{b.address || '-'}</Typography>
                            <Typography variant="caption" color="text.secondary">{b.contactNumber || '-'}</Typography>
                          </Box>
                          <Stack>
                            <Button size="small" onClick={() => openBranchEdit(b)}><EditIcon fontSize="small" /></Button>
                            <Button size="small" color="error" onClick={() => setDeleteBranchId(b.id)}><DeleteIcon fontSize="small" /></Button>
                          </Stack>
                        </Box>
                      </Box>
                    </Grid>
                  ))}
                  {(branches as Branch[]).length === 0 && (
                    <Grid size={{ xs: 12 }}>
                      <Alert severity="info">No branches created yet.</Alert>
                    </Grid>
                  )}
                </Grid>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Home Page Live Activity & Urgency Banner (SuperAdmin & BranchManager) */}
        {(user?.role === 'SuperAdmin' || user?.role === 'BranchManager') && (
          <Grid size={{ xs: 12 }}>
            <Card sx={{ border: '1.5px solid', borderColor: 'primary.light' }}>
              <CardContent sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <CampaignIcon color="warning" />
                    <Box>
                      <Typography sx={{ fontWeight: 800 }}>
                        🔥 Home Page Live Activity &amp; Urgency Banner (Android + Web)
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Show a live activity strip &amp; quick-book banner on the customer Home screen to drive faster orders.
                      </Typography>
                    </Box>
                  </Box>
                  <FormControlLabel
                    control={
                      <Switch
                        color="warning"
                        checked={homePromoDraft.enabled}
                        onChange={(e) => setHomePromoDraft((prev) => ({ ...prev, enabled: e.target.checked }))}
                      />
                    }
                    label={<Typography sx={{ fontWeight: 700, fontSize: 13 }}>{homePromoDraft.enabled ? 'Visible on Home' : 'Hidden'}</Typography>}
                  />
                </Box>
                <Divider sx={{ mb: 2 }} />

                <Grid container spacing={2} sx={{ mb: 2 }}>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      label="Top Live Badge Text"
                      size="small"
                      fullWidth
                      value={homePromoDraft.badgeText}
                      onChange={(e) => setHomePromoDraft((prev) => ({ ...prev, badgeText: e.target.value }))}
                      placeholder="LIVE · SLOTS FILLING FAST"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 8 }}>
                    <TextField
                      label="Banner Headline"
                      size="small"
                      fullWidth
                      value={homePromoDraft.headline}
                      onChange={(e) => setHomePromoDraft((prev) => ({ ...prev, headline: e.target.value }))}
                      placeholder="Today's pickup slots are filling up fast!"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 8 }}>
                    <TextField
                      label="Offer / Urgency Subtext"
                      size="small"
                      fullWidth
                      value={homePromoDraft.subtext}
                      onChange={(e) => setHomePromoDraft((prev) => ({ ...prev, subtext: e.target.value }))}
                      placeholder="Flat ₹50 OFF on 1st Order · FREE Delivery above ₹109"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      label="CTA Button Text"
                      size="small"
                      fullWidth
                      value={homePromoDraft.ctaText}
                      onChange={(e) => setHomePromoDraft((prev) => ({ ...prev, ctaText: e.target.value }))}
                      placeholder="Book Pickup Now →"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      label="Offline / Walk-in Active Customers Offset"
                      type="number"
                      size="small"
                      fullWidth
                      value={homePromoDraft.activeCustomersBase}
                      onChange={(e) =>
                        setHomePromoDraft((prev) => ({
                          ...prev,
                          activeCustomersBase: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                        }))
                      }
                      helperText="Added to real registered app users"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      label="Offline / WhatsApp Orders Today Offset"
                      type="number"
                      size="small"
                      fullWidth
                      value={homePromoDraft.ordersTodayBase}
                      onChange={(e) =>
                        setHomePromoDraft((prev) => ({
                          ...prev,
                          ordersTodayBase: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                        }))
                      }
                      helperText="Added to real orders placed today"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }} sx={{ display: 'flex', alignItems: 'center' }}>
                    <FormControlLabel
                      control={
                        <Switch
                          color="success"
                          checked={homePromoDraft.showLiveStats}
                          onChange={(e) => setHomePromoDraft((prev) => ({ ...prev, showLiveStats: e.target.checked }))}
                        />
                      }
                      label={<Typography sx={{ fontWeight: 600, fontSize: 13 }}>Show Live Stats Chips</Typography>}
                    />
                  </Grid>
                </Grid>

                <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Button
                    variant="contained"
                    color="warning"
                    startIcon={saveHomePromoMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                    disabled={saveHomePromoMutation.isPending}
                    onClick={() => saveHomePromoMutation.mutate(homePromoDraft)}
                    sx={{ fontWeight: 800, textTransform: 'none' }}
                  >
                    {saveHomePromoMutation.isPending ? 'Saving...' : 'Save Home Live Banner'}
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Time Slots & Grivana Priority (SuperAdmin & BranchManager) */}
        {(user?.role === 'SuperAdmin' || user?.role === 'BranchManager') && (
          <Grid size={{ xs: 12 }}>
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <BusinessIcon color="primary" />
                    <Box>
                      <Typography sx={{ fontWeight: 700 }}>Time Slot, Capacity &amp; Live Booked Controls</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Mark specific slots Full/Sold Out or set reserved/offline bookings so customers see real-time remaining slots (e.g. &ldquo;Only 3 Left!&rdquo;).
                      </Typography>
                    </Box>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                    {isSuperAdmin && (
                      <Button variant="outlined" size="small" startIcon={<AddIcon />}
                        onClick={() => { setEditSlot(null); setSlotName(''); setSlotCapacity(slotTab === 1 ? 25 : 20); setSlotActive(true); setSlotFormOpen(true); }}>
                        {slotTab === 1 ? 'Add Priority Slot' : 'Add Time Slot'}
                      </Button>
                    )}
                    <Button
                      variant="contained"
                      color="warning"
                      size="small"
                      startIcon={saveSlotOverridesMutation.isPending ? <CircularProgress size={14} color="inherit" /> : <SaveIcon />}
                      disabled={saveSlotOverridesMutation.isPending}
                      onClick={() => saveSlotOverridesMutation.mutate(slotOverridesDraft)}
                      sx={{ fontWeight: 800, textTransform: 'none' }}
                    >
                      Save Slot Availability
                    </Button>
                  </Stack>
                </Box>

                {/* Override Scope & 1-Click Presets */}
                <Box
                  sx={{
                    p: 1.5,
                    mb: 2,
                    borderRadius: 2,
                    bgcolor: 'action.hover',
                    border: '1px solid',
                    borderColor: 'divider',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 1.5,
                  }}
                >
                  <TextField
                    type="date"
                    size="small"
                    label="Apply to Date (blank = All Days Default)"
                    value={overrideDate}
                    onChange={(e) => setOverrideDate(e.target.value)}
                    slotProps={{ inputLabel: { shrink: true } }}
                    sx={{ minWidth: 230 }}
                  />
                  {overrideDate && (
                    <Button size="small" onClick={() => setOverrideDate('')} sx={{ textTransform: 'none' }}>
                      Switch to All Days Default
                    </Button>
                  )}
                  <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', ml: 'auto' }}>
                    <Chip
                      label="🔥 High Demand Preset (2 Full + 2–5 Left)"
                      size="small"
                      color="warning"
                      clickable
                      sx={{ fontWeight: 700 }}
                      onClick={() =>
                        setSlotOverridesDraft((prev) =>
                          applyBulkSlotPreset(prev, timeSlots as any[], overrideDate, 'HIGH_DEMAND'),
                        )
                      }
                    />
                    <Chip
                      label="❌ Mark All Full"
                      size="small"
                      color="error"
                      variant="outlined"
                      clickable
                      sx={{ fontWeight: 700 }}
                      onClick={() =>
                        setSlotOverridesDraft((prev) =>
                          applyBulkSlotPreset(prev, timeSlots as any[], overrideDate, 'ALL_FULL'),
                        )
                      }
                    />
                    <Chip
                      label="✅ Reset All Open"
                      size="small"
                      color="success"
                      variant="outlined"
                      clickable
                      sx={{ fontWeight: 700 }}
                      onClick={() =>
                        setSlotOverridesDraft((prev) =>
                          applyBulkSlotPreset(prev, timeSlots as any[], overrideDate, 'RESET'),
                        )
                      }
                    />
                  </Box>
                </Box>

                {/* Tabs for Normal vs Grivana Priority */}
                <Tabs value={slotTab} onChange={(_, val) => setSlotTab(val)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
                  <Tab label={`Normal Services (${normalSlots.length})`} sx={{ fontWeight: 700, textTransform: 'none' }} />
                  <Tab label={`⚡ Grivana Priority (${prioritySlots.length})`} sx={{ fontWeight: 700, textTransform: 'none', color: slotTab === 1 ? '#EA580C' : undefined }} />
                </Tabs>

                {slotTab === 1 && (
                  <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2 }}>
                    <strong>⚡ Grivana Priority Express Rules:</strong> Grivana Priority orders are restricted to morning slots <strong>Before 11 AM</strong> with a strict capping limit of <strong>25 orders daily</strong> to guarantee express same-day turnaround.
                  </Alert>
                )}

                <Grid container spacing={2}>
                  {(slotTab === 1 ? prioritySlots : normalSlots).map((ts: any) => {
                    const effectiveMax = slotTab === 1 ? 25 : (Number(ts.maxCapacity) || 20);
                    const slotSetting = getSlotOverrideEntry(slotOverridesDraft, ts.slotName, overrideDate);
                    const remainingPreview = slotSetting.markFull
                      ? 0
                      : Math.max(0, effectiveMax - slotSetting.reservedCount);

                    return (
                      <Grid size={{ xs: 12, sm: 6, md: 4 }} key={ts.id}>
                        <Box sx={{
                          p: 2, border: '1.5px solid',
                          borderColor: slotSetting.markFull
                            ? 'error.main'
                            : remainingPreview <= 5
                              ? 'warning.main'
                              : (slotTab === 1 ? '#FED7AA' : 'divider'),
                          borderRadius: 2,
                          bgcolor: slotSetting.markFull
                            ? 'rgba(239, 68, 68, 0.05)'
                            : (slotTab === 1 ? '#FFFBEB' : (ts.isActive ? 'inherit' : '#F5F5F5')),
                        }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                            <Box>
                              <Typography sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                                {ts.slotName}
                                {slotTab === 1 && <Chip label="⚡ Priority" size="small" sx={{ height: 18, fontSize: 10, bgcolor: '#FFEDD5', color: '#C2410C', fontWeight: 800 }} />}
                                {!ts.isActive && <Chip label="Inactive" size="small" color="default" sx={{ height: 16, fontSize: 10 }} />}
                              </Typography>
                              <Box sx={{ mt: 0.5, display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                                <Typography variant="caption" color="text.secondary">
                                  Cap: <strong>{effectiveMax}</strong>
                                </Typography>
                                <Chip
                                  size="small"
                                  label={
                                    slotSetting.markFull || remainingPreview === 0
                                      ? '❌ Full / Sold Out'
                                      : remainingPreview <= 5
                                        ? `🔥 Only ${remainingPreview} Left!`
                                        : `${remainingPreview} Available`
                                  }
                                  color={
                                    slotSetting.markFull || remainingPreview === 0
                                      ? 'error'
                                      : remainingPreview <= 5
                                        ? 'warning'
                                        : 'success'
                                  }
                                  sx={{ height: 20, fontSize: 10.5, fontWeight: 800 }}
                                />
                              </Box>
                            </Box>
                            {isSuperAdmin && (
                              <Stack direction="row" spacing={0.25}>
                                <Button size="small" sx={{ minWidth: 28, p: 0.5 }} onClick={() => {
                                  setEditSlot(ts);
                                  setSlotName(ts.slotName);
                                  setSlotCapacity(ts.maxCapacity);
                                  setSlotActive(ts.isActive);
                                  setSlotFormOpen(true);
                                }}><EditIcon fontSize="small" /></Button>
                                <Button size="small" color="error" sx={{ minWidth: 28, p: 0.5 }} onClick={() => setDeleteSlotId(ts.id)}><DeleteIcon fontSize="small" /></Button>
                              </Stack>
                            )}
                          </Box>

                          <Divider sx={{ my: 1 }} />

                          <Stack spacing={1}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                Mark Full / Sold Out
                              </Typography>
                              <Switch
                                size="small"
                                color="error"
                                checked={slotSetting.markFull}
                                onChange={(e) =>
                                  setSlotOverridesDraft((prev) =>
                                    setSlotOverrideEntry(prev, ts.slotName, overrideDate, {
                                      markFull: e.target.checked,
                                      reservedCount: e.target.checked ? effectiveMax : Math.min(slotSetting.reservedCount, Math.max(0, effectiveMax - 1)),
                                    }),
                                  )
                                }
                              />
                            </Box>

                            <TextField
                              label="Reserved / Booked Orders"
                              type="number"
                              size="small"
                              fullWidth
                              disabled={slotSetting.markFull}
                              value={slotSetting.markFull ? effectiveMax : slotSetting.reservedCount}
                              slotProps={{ htmlInput: { min: 0, max: effectiveMax } }}
                              onChange={(e) => {
                                const val = Math.min(effectiveMax, Math.max(0, parseInt(e.target.value || '0', 10) || 0));
                                setSlotOverridesDraft((prev) =>
                                  setSlotOverrideEntry(prev, ts.slotName, overrideDate, {
                                    markFull: val >= effectiveMax,
                                    reservedCount: val,
                                  }),
                                );
                              }}
                            />

                            <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                              {[
                                { label: 'Open (0)', full: false, booked: 0 },
                                { label: '5 Left', full: false, booked: Math.max(0, effectiveMax - 5) },
                                { label: '3 Left', full: false, booked: Math.max(0, effectiveMax - 3) },
                                { label: '2 Left', full: false, booked: Math.max(0, effectiveMax - 2) },
                                { label: 'Full', full: true, booked: effectiveMax },
                              ].map((preset) => (
                                <Chip
                                  key={preset.label}
                                  label={preset.label}
                                  size="small"
                                  variant="outlined"
                                  clickable
                                  sx={{ fontSize: 10.5, fontWeight: 700, height: 22 }}
                                  onClick={() =>
                                    setSlotOverridesDraft((prev) =>
                                      setSlotOverrideEntry(prev, ts.slotName, overrideDate, {
                                        markFull: preset.full,
                                        reservedCount: preset.booked,
                                      }),
                                    )
                                  }
                                />
                              ))}
                            </Stack>
                          </Stack>
                        </Box>
                      </Grid>
                    );
                  })}
                  {(slotTab === 1 ? prioritySlots : normalSlots).length === 0 && (
                    <Grid size={{ xs: 12 }}>
                      <Alert severity="info">
                        {slotTab === 1 ? 'No Grivana Priority slots configured before 11 AM.' : 'No standard time slots configured.'}
                      </Alert>
                    </Grid>
                  )}
                </Grid>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Legal & Policies Management (SuperAdmin and BranchManager) */}
        {(user?.role === 'SuperAdmin' || user?.role === 'BranchManager') && (
          <Grid size={{ xs: 12 }}>
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <DescriptionIcon color="primary" />
                    <Typography sx={{ fontWeight: 700 }}>Privacy Policy &amp; Terms of Use Management</Typography>
                  </Box>
                  <Button
                    variant="contained"
                    color="primary"
                    startIcon={updateLegalMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                    disabled={updateLegalMutation.isPending || isLegalLoading || !legalContentText.trim()}
                    onClick={() => updateLegalMutation.mutate({ title: legalTitle, content: legalContentText })}
                  >
                    Save &amp; Publish
                  </Button>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Edit and update the live legal policies stored in the database. Customer mobile apps and web pages reflect these updates dynamically.
                </Typography>

                <Tabs
                  value={legalTab}
                  onChange={(_, val) => setLegalTab(val)}
                  sx={{ mb: 2.5, borderBottom: 1, borderColor: 'divider' }}
                >
                  <Tab label="Privacy Policy" sx={{ fontWeight: 700, textTransform: 'none' }} />
                  <Tab label="Terms of Use" sx={{ fontWeight: 700, textTransform: 'none' }} />
                  <Tab label="FAQs" sx={{ fontWeight: 700, textTransform: 'none' }} />
                  <Tab label="About Grivana" sx={{ fontWeight: 700, textTransform: 'none' }} />
                </Tabs>

                {isLegalLoading ? (
                  <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                  </Box>
                ) : (
                  <Stack spacing={2.5}>
                    <TextField
                      label="Document Title"
                      size="small"
                      fullWidth
                      value={legalTitle}
                      onChange={(e) => setLegalTitle(e.target.value)}
                    />
                    <TextField
                      label="Policy Content (Clauses, Rules & Guidelines)"
                      multiline
                      minRows={10}
                      maxRows={22}
                      fullWidth
                      value={legalContentText}
                      onChange={(e) => setLegalContentText(e.target.value)}
                      helperText="Supports section numbering, bullet points, and plain text."
                    />
                    {currentLegal?.updatedDate && (
                      <Typography variant="caption" color="text.secondary">
                        Last saved in database: {new Date(currentLegal.updatedDate).toLocaleString()}
                      </Typography>
                    )}
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>

      {/* Branch Form Dialog */}
      <Dialog open={branchFormOpen} onClose={() => setBranchFormOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{editBranch ? 'Edit Branch' : 'Add Branch'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Branch Name" size="small" fullWidth value={branchName} onChange={(e) => setBranchName(e.target.value)} />
            <TextField label="Branch Code" size="small" fullWidth value={branchCode} onChange={(e) => setBranchCode(e.target.value)} disabled={!!editBranch} />
            <TextField label="Address" size="small" fullWidth value={branchAddress} onChange={(e) => setBranchAddress(e.target.value)} />
            <TextField label="Contact Number" size="small" fullWidth value={branchContact} onChange={(e) => setBranchContact(e.target.value)} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBranchFormOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={createBranchMutation.isPending || updateBranchMutation.isPending}
            onClick={() => {
              const data = { branchName, branchCode, address: branchAddress, contactNumber: branchContact };
              if (editBranch) updateBranchMutation.mutate({ id: editBranch.id, data });
              else createBranchMutation.mutate(data);
            }}>
            {editBranch ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Time Slot Form Dialog */}
      <Dialog open={slotFormOpen} onClose={() => setSlotFormOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{editSlot ? 'Edit Time Slot' : 'Add Time Slot'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Slot Name (e.g. 9 AM - 10 AM)" size="small" fullWidth value={slotName} onChange={(e) => setSlotName(e.target.value)} />
            <TextField label="Max Orders Capacity" type="number" size="small" fullWidth value={slotCapacity} onChange={(e) => setSlotCapacity(Number(e.target.value))} />
            {editSlot && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <input type="checkbox" id="slot-active-check" checked={slotActive} onChange={(e) => setSlotActive(e.target.checked)} />
                <label htmlFor="slot-active-check" style={{ marginLeft: '8px', cursor: 'pointer', userSelect: 'none' }}>Active / Available for booking</label>
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSlotFormOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={createSlotMutation.isPending || updateSlotMutation.isPending}
            onClick={() => {
              const data = { slotName, maxCapacity: slotCapacity, isActive: slotActive };
              if (editSlot) updateSlotMutation.mutate({ id: editSlot.id, data });
              else createSlotMutation.mutate(data);
            }}>
            {editSlot ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={deleteBranchId !== null} title="Delete Branch"
        message="Delete this branch? Employees assigned to it will be unlinked." confirmLabel="Delete" severity="error"
        onConfirm={() => deleteBranchId !== null && deleteBranchMutation.mutate(deleteBranchId)}
        onCancel={() => setDeleteBranchId(null)} loading={deleteBranchMutation.isPending}
      />

      <ConfirmDialog open={deleteSlotId !== null} title="Delete Time Slot"
        message="Are you sure you want to delete this time slot? This cannot be undone." confirmLabel="Delete" severity="error"
        onConfirm={() => deleteSlotId !== null && deleteSlotMutation.mutate(deleteSlotId)}
        onCancel={() => setDeleteSlotId(null)} loading={deleteSlotMutation.isPending}
      />

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack('')}
        message={snack} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} />
    </Box>
  );
};

export default SettingsPage;
