import React, { useMemo, useState } from 'react';
import {
  Box, Card, CardContent, Typography, Button, Chip, Stack, Grid,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Alert, CircularProgress, IconButton, Tooltip, Divider,
  Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import AddLocationAltIcon from '@mui/icons-material/AddLocationAlt';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import { applyBulkPincodePricing, deletePincodePrices } from '../api/services';
import { formatCurrency } from '../utils/export';
import type { Product, Service, ServicePrice } from '../types';
import { usePermission } from '../hooks/useAuth';
import {
  buildBulkPreviewRows,
  buildPincodeSummaryList,
  type PincodeGroupSummary,
} from '../pages/services/pincodePricingHelper';

interface BulkPincodePricingSectionProps {
  services: Service[];
  products: Product[];
  prices: ServicePrice[];
  selectedPincodeFilter: string;
  onSelectPincodeFilter: (pincode: string) => void;
  onNotify: (msg: string, severity: 'success' | 'error') => void;
}

const PERCENT_PRESETS = [-25, -20, -15, -10, -5, 0, 5, 10, 15, 20, 25, 30];

const BulkPincodePricingSection: React.FC<BulkPincodePricingSectionProps> = ({
  services,
  products,
  prices,
  selectedPincodeFilter,
  onSelectPincodeFilter,
  onNotify,
}) => {
  const qc = useQueryClient();
  const isSuperAdmin = usePermission('SuperAdmin');

  const activeServices = useMemo(() => services.filter((s) => s.isActive !== false), [services]);
  const activeProducts = useMemo(() => products.filter((p) => p.isActive !== false), [products]);
  const pincodeSummaries = useMemo(() => buildPincodeSummaryList(prices), [prices]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOriginalPincode, setEditingOriginalPincode] = useState<string | null>(null);
  const [pincodeInput, setPincodeInput] = useState('');
  const [percentageInput, setPercentageInput] = useState<string>('0');
  const [selectedServiceIds, setSelectedServiceIds] = useState<number[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [deleteTargetPincode, setDeleteTargetPincode] = useState<string | null>(null);

  const numericPct = useMemo(() => {
    const parsed = parseFloat(percentageInput);
    return Number.isNaN(parsed) ? 0 : parsed;
  }, [percentageInput]);

  const previewRows = useMemo(
    () =>
      buildBulkPreviewRows(
        activeServices,
        activeProducts,
        prices,
        selectedServiceIds,
        selectedProductIds,
        numericPct,
      ),
    [activeServices, activeProducts, prices, selectedServiceIds, selectedProductIds, numericPct],
  );

  const bulkApplyMutation = useMutation({
    mutationFn: applyBulkPincodePricing,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['service-prices'] });
      setDialogOpen(false);
      setEditingOriginalPincode(null);
      const actionText = editingOriginalPincode ? 'updated' : 'added into service';
      onNotify(
        `Pincode ${res?.pincode || pincodeInput} ${actionText} successfully (${res?.totalRulesApplied || previewRows.length} item prices applied)!`,
        'success',
      );
    },
    onError: (e: any) => {
      const msg = e?.response?.data?.message || 'Failed to apply pincode pricing';
      onNotify(Array.isArray(msg) ? msg.join(', ') : msg, 'error');
    },
  });

  const deletePincodeMutation = useMutation({
    mutationFn: (pin: string) => deletePincodePrices(pin),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['service-prices'] });
      if (selectedPincodeFilter === deleteTargetPincode) {
        onSelectPincodeFilter('ALL');
      }
      setDeleteTargetPincode(null);
      onNotify(
        `Pincode ${res?.pincode || ''} deleted (${res?.deletedCount || 0} rules removed).`,
        'success',
      );
    },
    onError: (e: any) => {
      setDeleteTargetPincode(null);
      const msg = e?.response?.data?.message || 'Failed to delete pincode';
      onNotify(Array.isArray(msg) ? msg.join(', ') : msg, 'error');
    },
  });

  const openAddNewPincode = () => {
    setEditingOriginalPincode(null);
    setPincodeInput('');
    setPercentageInput('0');
    setSelectedServiceIds(activeServices.map((s) => s.id));
    setSelectedProductIds(activeProducts.map((p) => p.id));
    setDialogOpen(true);
  };

  const openEditPincode = (summary: PincodeGroupSummary) => {
    setEditingOriginalPincode(summary.pincode);
    setPincodeInput(summary.pincode);
    setPercentageInput(String(summary.estimatedPercentageVsDefault || 0));
    setSelectedServiceIds(
      summary.serviceIds.length > 0 ? summary.serviceIds : activeServices.map((s) => s.id),
    );
    setSelectedProductIds(
      summary.productIds.length > 0 ? summary.productIds : activeProducts.map((p) => p.id),
    );
    setDialogOpen(true);
  };

  const toggleServiceId = (id: number) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleProductId = (id: number) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSaveBulkPincode = () => {
    const cleanPin = pincodeInput.trim().toUpperCase();
    if (!cleanPin) {
      onNotify('Please enter a pincode (e.g. 421103)', 'error');
      return;
    }
    if (selectedServiceIds.length === 0 || selectedProductIds.length === 0) {
      onNotify('Please select at least one service and one product', 'error');
      return;
    }
    if (numericPct <= -100) {
      onNotify('Percentage decrease cannot be -100% or lower', 'error');
      return;
    }

    bulkApplyMutation.mutate({
      pincode: cleanPin,
      previousPincode:
        editingOriginalPincode && editingOriginalPincode !== cleanPin
          ? editingOriginalPincode
          : undefined,
      percentageChange: numericPct,
      serviceIds: selectedServiceIds,
      productIds: selectedProductIds,
      basePincode: 'DEFAULT',
      isActive: true,
    });
  };

  return (
    <Card sx={{ mb: 2, border: '1.5px solid', borderColor: 'primary.light' }}>
      <CardContent sx={{ p: 1.75, '&:last-child': { pb: 1.75 } }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, mb: 1.5 }}
        >
          <Box>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Typography sx={{ fontWeight: 800, fontSize: '0.9rem', color: 'primary.main' }}>
                📍 Serviceable Pincodes & Bulk % Price Manager
              </Typography>
              <Chip
                label={`${pincodeSummaries.filter((p) => !p.isDefault).length} Custom Pincodes`}
                size="small"
                color="primary"
                sx={{ fontWeight: 700 }}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Add a new pincode (e.g. 421103) across All Services & All Products in 1 click with a +% increase or -% decrease from Default prices, or edit/delete any pincode.
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
            {selectedPincodeFilter !== 'ALL' && (
              <Button
                size="small"
                variant="outlined"
                onClick={() => onSelectPincodeFilter('ALL')}
              >
                Show All Pincodes
              </Button>
            )}
            <Button
              size="small"
              variant="contained"
              startIcon={<AddLocationAltIcon />}
              onClick={openAddNewPincode}
              sx={{ fontWeight: 700 }}
            >
              + Add New Pincode (% Pricing)
            </Button>
          </Stack>
        </Stack>

        {/* Pincode Summary Cards Strip */}
        <Grid container spacing={1.25}>
          {pincodeSummaries.map((item) => {
            const isSelected = selectedPincodeFilter === item.pincode;
            const pct = item.estimatedPercentageVsDefault;
            const pctLabel = item.isDefault
              ? 'Base Reference Prices'
              : pct > 0
              ? `+${pct}% vs Default`
              : pct < 0
              ? `${pct}% vs Default`
              : '0% (Same as Default)';

            return (
              <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={item.pincode}>
                <Box
                  sx={{
                    p: 1.25,
                    borderRadius: 2,
                    border: '1.5px solid',
                    borderColor: isSelected ? 'primary.main' : 'divider',
                    bgcolor: isSelected ? 'action.selected' : 'background.paper',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 0.75,
                  }}
                >
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                      <Chip
                        label={item.isDefault ? 'DEFAULT (Base)' : `📍 ${item.pincode}`}
                        color={item.isDefault ? 'secondary' : 'primary'}
                        size="small"
                        onClick={() =>
                          onSelectPincodeFilter(isSelected ? 'ALL' : item.pincode)
                        }
                        sx={{ fontWeight: 800, cursor: 'pointer' }}
                      />
                      <Chip
                        label={pctLabel}
                        size="small"
                        color={pct > 0 ? 'warning' : pct < 0 ? 'success' : 'default'}
                        variant="outlined"
                        sx={{ fontWeight: 700 }}
                      />
                    </Stack>

                    <Stack direction="row" spacing={0.25}>
                      <Tooltip title={isSelected ? 'Clear Pincode Filter' : `Filter table by ${item.pincode}`}>
                        <IconButton
                          size="small"
                          color={isSelected ? 'primary' : 'default'}
                          onClick={() =>
                            onSelectPincodeFilter(isSelected ? 'ALL' : item.pincode)
                          }
                        >
                          <FilterAltIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={`Edit ${item.pincode} (% Price Adjustment or Pincode)`}>
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => openEditPincode(item)}
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {!item.isDefault && isSuperAdmin && (
                        <Tooltip title={`Delete Pincode ${item.pincode} and all its rules`}>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => setDeleteTargetPincode(item.pincode)}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Stack>
                  </Stack>

                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                    <strong>{item.rulesCount}</strong> rules · <strong>{item.serviceIds.length}</strong> services · <strong>{item.productsCount}</strong> clothes
                  </Typography>
                </Box>
              </Grid>
            );
          })}
        </Grid>
      </CardContent>

      {/* Bulk Add / Edit Pincode & Percentage Pricing Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>
          {editingOriginalPincode
            ? `✏️ Edit Pincode ${editingOriginalPincode} — Bulk % Price Adjustment`
            : '📍 Add New Pincode to Services (Bulk % Pricing)'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.25} sx={{ pt: 0.5 }}>
            <Alert severity="info" sx={{ py: 0.75 }}>
              Select services and clothes, enter the pincode (e.g. <strong>421103</strong>), and set how much percentage to <strong>increase (+%)</strong> or <strong>decrease (-%)</strong> from the Default price.
            </Alert>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 5 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Serviceable Pincode *"
                  value={pincodeInput}
                  onChange={(e) => setPincodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. 421103"
                  disabled={editingOriginalPincode === 'DEFAULT'}
                  helperText={
                    editingOriginalPincode && editingOriginalPincode !== 'DEFAULT'
                      ? 'You can also edit this pincode to fix a typo'
                      : 'Enter 6-digit pincode to make serviceable'
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 7 }}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Price Change vs Default Price (%) *"
                  value={percentageInput}
                  onChange={(e) => setPercentageInput(e.target.value)}
                  placeholder="e.g. 10 for +10%, -10 for -10%, 0 for Default"
                  helperText={
                    numericPct > 0
                      ? `📈 +${numericPct}% extra added to Default Price of each cloth`
                      : numericPct < 0
                      ? `📉 ${numericPct}% subtracted (discount) from Default Price of each cloth`
                      : '✅ 0% — Exact same prices as Default Price'
                  }
                />
              </Grid>
            </Grid>

            {/* Quick Percentage Presets */}
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
                Quick Percentage Presets (Click to apply):
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                {PERCENT_PRESETS.map((preset) => {
                  const isActivePreset = numericPct === preset;
                  const label =
                    preset === 0 ? '0% (Default Price)' : preset > 0 ? `+${preset}%` : `${preset}%`;
                  return (
                    <Chip
                      key={preset}
                      label={label}
                      size="small"
                      color={
                        isActivePreset
                          ? 'primary'
                          : preset > 0
                          ? 'warning'
                          : preset < 0
                          ? 'success'
                          : 'default'
                      }
                      variant={isActivePreset ? 'filled' : 'outlined'}
                      onClick={() => setPercentageInput(String(preset))}
                      sx={{ fontWeight: 700, cursor: 'pointer' }}
                    />
                  );
                })}
              </Box>
            </Box>

            <Divider />

            {/* Step 2: Select Services */}
            <Box>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  1. Select Services ({selectedServiceIds.length} of {activeServices.length} selected)
                </Typography>
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<DoneAllIcon />}
                    onClick={() => setSelectedServiceIds(activeServices.map((s) => s.id))}
                  >
                    Select All Services
                  </Button>
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => setSelectedServiceIds([])}
                  >
                    Clear
                  </Button>
                </Stack>
              </Stack>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                {activeServices.map((s) => {
                  const checked = selectedServiceIds.includes(s.id);
                  return (
                    <Chip
                      key={s.id}
                      icon={checked ? <CheckCircleIcon /> : undefined}
                      label={
                        s.serviceName.toLowerCase().includes('priority')
                          ? `⚡ ${s.serviceName}`
                          : s.serviceName
                      }
                      color={checked ? 'primary' : 'default'}
                      variant={checked ? 'filled' : 'outlined'}
                      onClick={() => toggleServiceId(s.id)}
                      sx={{ fontWeight: 700, cursor: 'pointer' }}
                    />
                  );
                })}
              </Box>
            </Box>

            {/* Step 3: Select Products (Clothes) */}
            <Box>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  2. Select Products / Clothes ({selectedProductIds.length} of {activeProducts.length} selected)
                </Typography>
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<DoneAllIcon />}
                    onClick={() => setSelectedProductIds(activeProducts.map((p) => p.id))}
                  >
                    Select All Products
                  </Button>
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => setSelectedProductIds([])}
                  >
                    Clear
                  </Button>
                </Stack>
              </Stack>
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 0.65,
                  maxHeight: 115,
                  overflowY: 'auto',
                  p: 1,
                  borderRadius: 1.5,
                  border: '1px solid',
                  borderColor: 'divider',
                }}
              >
                {activeProducts.map((p) => {
                  const checked = selectedProductIds.includes(p.id);
                  return (
                    <Chip
                      key={p.id}
                      size="small"
                      label={p.name}
                      color={checked ? 'primary' : 'default'}
                      variant={checked ? 'filled' : 'outlined'}
                      onClick={() => toggleProductId(p.id)}
                      sx={{ fontWeight: 600, cursor: 'pointer' }}
                    />
                  );
                })}
              </Box>
            </Box>

            {/* Live Price Calculation Preview Table */}
            <Box>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Live Price Preview for Pincode {pincodeInput.trim() || '...'} ({previewRows.length} items)
                </Typography>
                <Chip
                  label={
                    numericPct > 0
                      ? `+${numericPct}% Increase`
                      : numericPct < 0
                      ? `${numericPct}% Decrease`
                      : '0% (Default)'
                  }
                  size="small"
                  color={numericPct > 0 ? 'warning' : numericPct < 0 ? 'success' : 'default'}
                  sx={{ fontWeight: 800 }}
                />
              </Stack>
              <TableContainer
                sx={{
                  maxHeight: 190,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                }}
              >
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Service</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Cloth / Product</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Default Price</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Adjustment ({numericPct >= 0 ? `+${numericPct}%` : `${numericPct}%`})</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>New Pincode Price</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {previewRows.slice(0, 60).map((row) => (
                      <TableRow key={row.key} hover>
                        <TableCell>{row.serviceName}</TableCell>
                        <TableCell>{row.productName}</TableCell>
                        <TableCell align="right">{formatCurrency(row.basePrice)}</TableCell>
                        <TableCell
                          align="right"
                          sx={{
                            fontWeight: 700,
                            color:
                              row.diffAmount > 0
                                ? 'warning.main'
                                : row.diffAmount < 0
                                ? 'info.main'
                                : 'text.secondary',
                          }}
                        >
                          {row.diffAmount > 0
                            ? `+${formatCurrency(row.diffAmount)}`
                            : row.diffAmount < 0
                            ? `-${formatCurrency(Math.abs(row.diffAmount))}`
                            : '₹0.00'}
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 800, color: 'success.main' }}>
                          {formatCurrency(row.newPrice)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSaveBulkPincode}
            disabled={
              !pincodeInput.trim() ||
              selectedServiceIds.length === 0 ||
              selectedProductIds.length === 0 ||
              bulkApplyMutation.isPending
            }
            startIcon={
              bulkApplyMutation.isPending ? (
                <CircularProgress size={16} color="inherit" />
              ) : undefined
            }
          >
            {editingOriginalPincode
              ? `Save Changes (${previewRows.length} items)`
              : `Apply & Make Pincode ${pincodeInput.trim() || ''} Serviceable (${previewRows.length} items)`}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Entire Pincode Confirmation Dialog */}
      <Dialog
        open={deleteTargetPincode !== null}
        onClose={() => setDeleteTargetPincode(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 800 }}>
          Delete Pincode {deleteTargetPincode}?
        </DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mt: 1 }}>
            This will remove all service price rules for pincode <strong>{deleteTargetPincode}</strong>.
            You can re-add it anytime in 1 click.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTargetPincode(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            disabled={deletePincodeMutation.isPending}
            startIcon={
              deletePincodeMutation.isPending ? (
                <CircularProgress size={16} color="inherit" />
              ) : undefined
            }
            onClick={() =>
              deleteTargetPincode && deletePincodeMutation.mutate(deleteTargetPincode)
            }
          >
            Delete Pincode
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
};

export default BulkPincodePricingSection;
