import React, { useMemo, useState } from 'react';
import {
  Box, Card, CardContent, Typography, Button, Chip, Stack, Grid,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Alert, CircularProgress, IconButton, Tooltip, Divider,
  Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  FormControl, InputLabel, Select, MenuItem, Checkbox, FormControlLabel,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import AddLocationAltIcon from '@mui/icons-material/AddLocationAlt';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import SaveIcon from '@mui/icons-material/Save';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import {
  applyBulkPincodePricing,
  deletePincodePrices,
  type BulkPincodeItemOverride,
} from '../api/services';
import { formatCurrency } from '../utils/export';
import type { Product, Service, ServicePrice } from '../types';
import { usePermission } from '../hooks/useAuth';
import {
  buildBulkPreviewRows,
  buildPincodeSummaryList,
  getOfficialSheetDefaultPrice,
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

  // Per-row editable Default Price & New Pincode Price state (with string draft state so backspace/clear never snaps back!)
  const [customBasePrices, setCustomBasePrices] = useState<Record<string, number>>({});
  const [draftBaseTexts, setDraftBaseTexts] = useState<Record<string, string>>({});
  const [customNewPrices, setCustomNewPrices] = useState<Record<string, number>>({});
  const [draftNewTexts, setDraftNewTexts] = useState<Record<string, string>>({});
  const [alsoSaveDefaultPrices, setAlsoSaveDefaultPrices] = useState<boolean>(true);
  const [previewServiceFilter, setPreviewServiceFilter] = useState<number | 'ALL'>('ALL');
  const [previewClothSearch, setPreviewClothSearch] = useState<string>('');
  const [defaultSavedBanner, setDefaultSavedBanner] = useState<string>('');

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
        customBasePrices,
        customNewPrices,
      ),
    [
      activeServices,
      activeProducts,
      prices,
      selectedServiceIds,
      selectedProductIds,
      numericPct,
      customBasePrices,
      customNewPrices,
    ],
  );

  const visiblePreviewRows = useMemo(() => {
    const q = previewClothSearch.trim().toLowerCase();
    return previewRows.filter((r) => {
      if (previewServiceFilter !== 'ALL' && r.serviceId !== previewServiceFilter) return false;
      if (q && !r.productName.toLowerCase().includes(q) && !r.serviceName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [previewRows, previewServiceFilter, previewClothSearch]);

  const editedCount = Object.keys(customBasePrices).length + Object.keys(customNewPrices).length;

  // Mutation 1: Save Default Prices ONLY (keeps dialog open so user can immediately add a pincode & % after saving default prices!)
  const saveDefaultOnlyMutation = useMutation({
    mutationFn: applyBulkPincodePricing,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['service-prices'] });
      const msg = `✅ Saved ${res?.totalRulesApplied || previewRows.length} Default Prices to database! Now you can enter a Pincode (e.g. 421103) and set its % (0%, +5%, +10%, -10%) to add the pincode.`;
      setDefaultSavedBanner(msg);
      onNotify(`Default Prices saved (${res?.totalRulesApplied || previewRows.length} items updated)!`, 'success');
      if (editingOriginalPincode === 'DEFAULT') {
        setDialogOpen(false);
        setEditingOriginalPincode(null);
      }
    },
    onError: (e: any) => {
      const msg = e?.response?.data?.message || 'Failed to save Default Prices';
      onNotify(Array.isArray(msg) ? msg.join(', ') : msg, 'error');
    },
  });

  // Mutation 2: Apply Pincode + Percentage (and also save edited Default Prices)
  const bulkApplyMutation = useMutation({
    mutationFn: applyBulkPincodePricing,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['service-prices'] });
      setDialogOpen(false);
      setEditingOriginalPincode(null);
      setCustomBasePrices({});
      setDraftBaseTexts({});
      setCustomNewPrices({});
      setDraftNewTexts({});
      setDefaultSavedBanner('');
      const actionText = editingOriginalPincode ? 'updated' : 'added into service';
      const defInfo = res?.defaultUpdatedCount
        ? ` (and saved ${res.defaultUpdatedCount} Default prices)`
        : '';
      onNotify(
        `Pincode ${res?.pincode || pincodeInput} ${actionText} successfully (${res?.totalRulesApplied || previewRows.length} item prices applied)${defInfo}!`,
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

  const resetDraftStates = () => {
    setCustomBasePrices({});
    setDraftBaseTexts({});
    setCustomNewPrices({});
    setDraftNewTexts({});
    setDefaultSavedBanner('');
  };

  const openAddNewPincode = () => {
    setEditingOriginalPincode(null);
    setPincodeInput('');
    setPercentageInput('0');
    setSelectedServiceIds(activeServices.map((s) => s.id));
    setSelectedProductIds(activeProducts.map((p) => p.id));
    resetDraftStates();
    setAlsoSaveDefaultPrices(true);
    setPreviewServiceFilter('ALL');
    setPreviewClothSearch('');
    setDialogOpen(true);
  };

  const openEditDefaultPrices = () => {
    setEditingOriginalPincode('DEFAULT');
    setPincodeInput('DEFAULT');
    setPercentageInput('0');
    setSelectedServiceIds(activeServices.map((s) => s.id));
    setSelectedProductIds(activeProducts.map((p) => p.id));
    resetDraftStates();
    setAlsoSaveDefaultPrices(true);
    setPreviewServiceFilter('ALL');
    setPreviewClothSearch('');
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
    resetDraftStates();
    setAlsoSaveDefaultPrices(true);
    setPreviewServiceFilter('ALL');
    setPreviewClothSearch('');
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

  const handleEditRowDefaultPrice = (key: string, valueStr: string) => {
    setDraftBaseTexts((prev) => ({ ...prev, [key]: valueStr }));
    const num = parseFloat(valueStr);
    if (!Number.isNaN(num) && num > 0) {
      setCustomBasePrices((prev) => ({ ...prev, [key]: num }));
      // Clear manual newPrice override for this row so New Pincode Price automatically recalculates from the edited Default Price + %
      setCustomNewPrices((prev) => {
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setDraftNewTexts((prev) => {
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleBlurRowDefaultPrice = (key: string) => {
    const raw = draftBaseTexts[key];
    if (raw !== undefined) {
      const num = parseFloat(raw);
      if (Number.isNaN(num) || num <= 0) {
        // Restore display if left blank on blur
        setDraftBaseTexts((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }
    }
  };

  const handleEditRowNewPrice = (key: string, valueStr: string) => {
    setDraftNewTexts((prev) => ({ ...prev, [key]: valueStr }));
    const num = parseFloat(valueStr);
    if (!Number.isNaN(num) && num > 0) {
      setCustomNewPrices((prev) => ({ ...prev, [key]: num }));
    }
  };

  const handleBlurRowNewPrice = (key: string) => {
    const raw = draftNewTexts[key];
    if (raw !== undefined) {
      const num = parseFloat(raw);
      if (Number.isNaN(num) || num <= 0) {
        setDraftNewTexts((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }
    }
  };

  const handleAutoFillSheetDefaultRates = () => {
    const nextBase: Record<string, number> = {};
    const nextTexts: Record<string, string> = {};
    for (const s of activeServices) {
      for (const p of activeProducts) {
        const key = `${s.id}_${p.id}`;
        const sheetPrice = getOfficialSheetDefaultPrice(
          s.serviceName,
          s.serviceType,
          p.name,
          s.price,
        );
        nextBase[key] = sheetPrice;
        nextTexts[key] = String(sheetPrice);
      }
    }
    setCustomBasePrices(nextBase);
    setDraftBaseTexts(nextTexts);
    setCustomNewPrices({});
    setDraftNewTexts({});
    onNotify('Loaded official Pricing-Nov2026 sheet rates into Default Prices! Click "Save Default Prices Now" to save them.', 'success');
  };

  // Saves all current Default Prices to the DEFAULT rules in the database right now
  const handleSaveDefaultPricesOnly = () => {
    if (selectedServiceIds.length === 0 || selectedProductIds.length === 0) {
      onNotify('Please select at least one service and one product', 'error');
      return;
    }

    const itemOverrides: BulkPincodeItemOverride[] = previewRows.map((row) => ({
      serviceId: row.serviceId,
      productId: row.productId,
      basePrice: row.basePrice,
      newPrice: row.basePrice,
      updateDefault: true,
    }));

    saveDefaultOnlyMutation.mutate({
      pincode: 'DEFAULT',
      percentageChange: 0,
      serviceIds: selectedServiceIds,
      productIds: selectedProductIds,
      basePincode: 'DEFAULT',
      isActive: true,
      itemOverrides,
    });
  };

  const handleSaveBulkPincode = () => {
    const cleanPin = pincodeInput.trim().toUpperCase();
    // If user didn't enter a pincode yet, save Default Prices directly so their work is never lost!
    if (!cleanPin || cleanPin === 'DEFAULT') {
      handleSaveDefaultPricesOnly();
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

    // Always send all previewRows in itemOverrides so the exact Default Price and New Pincode Price shown in the table are saved!
    const itemOverrides: BulkPincodeItemOverride[] = previewRows.map((row) => ({
      serviceId: row.serviceId,
      productId: row.productId,
      basePrice: row.basePrice,
      newPrice: row.newPrice,
      updateDefault: alsoSaveDefaultPrices,
    }));

    bulkApplyMutation.mutate({
      pincode: cleanPin,
      previousPincode:
        editingOriginalPincode && editingOriginalPincode !== cleanPin && editingOriginalPincode !== 'DEFAULT'
          ? editingOriginalPincode
          : undefined,
      percentageChange: numericPct,
      serviceIds: selectedServiceIds,
      productIds: selectedProductIds,
      basePincode: 'DEFAULT',
      isActive: true,
      itemOverrides,
    });
  };

  const hasCustomPincodeTyped =
    Boolean(pincodeInput.trim()) && pincodeInput.trim().toUpperCase() !== 'DEFAULT';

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
                📍 Serviceable Pincodes &amp; Default / Bulk % Price Manager
              </Typography>
              <Chip
                label={`${pincodeSummaries.filter((p) => !p.isDefault).length} Custom Pincodes`}
                size="small"
                color="primary"
                sx={{ fontWeight: 700 }}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Step 1: Set or edit your Default Prices → Step 2: Add any Pincode (e.g. 421103) with 0%, +% increase, or -% decrease.
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} sx={{ flexShrink: 0, flexWrap: 'wrap' }}>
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
              variant="outlined"
              color="secondary"
              startIcon={<EditIcon />}
              onClick={openEditDefaultPrices}
              sx={{ fontWeight: 700 }}
            >
              1. Set / Edit Default Prices
            </Button>
            <Button
              size="small"
              variant="contained"
              startIcon={<AddLocationAltIcon />}
              onClick={openAddNewPincode}
              sx={{ fontWeight: 700 }}
            >
              + 2. Add New Pincode (% Pricing)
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
                      <Tooltip title={`Edit ${item.pincode} (% Price Adjustment or Default Prices)`}>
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
          {editingOriginalPincode === 'DEFAULT'
            ? '✏️ Step 1: Set & Save DEFAULT Base Prices Across Services & Clothes'
            : editingOriginalPincode
            ? `✏️ Edit Pincode ${editingOriginalPincode} — Default Price & % Price Adjustment`
            : '📍 Set Default Prices & Add Pincode with % Increase / Decrease'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            {defaultSavedBanner ? (
              <Alert severity="success" sx={{ fontWeight: 700 }} onClose={() => setDefaultSavedBanner('')}>
                {defaultSavedBanner}
              </Alert>
            ) : (
              <Alert severity="info" sx={{ py: 0.75 }}>
                <strong>How to use:</strong> ① Edit any <strong>Default Price (₹)</strong> in the table below (or click <em>Load Pricing Sheet Default Rates</em>) and click <strong>💾 Save Default Prices Now</strong> → ② Enter a <strong>Pincode</strong> (e.g. <strong>421103</strong>), choose <strong>0%</strong> or any <strong>+% / -%</strong>, and click <strong>Apply &amp; Add Pincode</strong>!
              </Alert>
            )}

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 5 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Serviceable Pincode (e.g. 421103)"
                  value={pincodeInput}
                  onChange={(e) => setPincodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter Pincode e.g. 421103 (or leave blank to save Default only)"
                  disabled={editingOriginalPincode === 'DEFAULT'}
                  helperText={
                    editingOriginalPincode === 'DEFAULT'
                      ? 'Saving directly to DEFAULT base reference prices'
                      : hasCustomPincodeTyped
                      ? `Will save Default Prices + apply ${numericPct >= 0 ? `+${numericPct}%` : `${numericPct}%`} to Pincode ${pincodeInput.trim()}`
                      : 'Leave blank if you want to save Default Prices first, or enter a 6-digit Pincode'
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
                  onChange={(e) => {
                    setPercentageInput(e.target.value);
                    setCustomNewPrices({});
                    setDraftNewTexts({});
                  }}
                  placeholder="e.g. 0 for Default Price, 10 for +10%, -10 for -10%"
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
                Quick Percentage Presets (Click 0% to use Default Price, or click any +% / -%):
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
                      onClick={() => {
                        setPercentageInput(String(preset));
                        setCustomNewPrices({});
                        setDraftNewTexts({});
                      }}
                      sx={{ fontWeight: 700, cursor: 'pointer' }}
                    />
                  );
                })}
              </Box>
            </Box>

            <Divider />

            {/* Step 1: Select Services */}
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

            {/* Step 2: Select Products (Clothes) */}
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
                  maxHeight: 110,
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

            {/* Step 3: Live Price Calculation & Inline Editable Default / New Price Table */}
            <Box>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
                sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, mb: 1 }}
              >
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                    3. Edit Default Price or New Pincode Price ({visiblePreviewRows.length} of {previewRows.length} items)
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Edit any <strong>Default Price (₹)</strong> box below and click <strong>💾 Save Default Prices Now</strong>, then enter your Pincode &amp; %!
                  </Typography>
                </Box>

                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <Button
                    size="small"
                    variant="outlined"
                    color="secondary"
                    startIcon={<AutoFixHighIcon />}
                    onClick={handleAutoFillSheetDefaultRates}
                    sx={{ fontWeight: 700, textTransform: 'none' }}
                  >
                    Load Pricing Sheet Default Rates
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    color="success"
                    startIcon={
                      saveDefaultOnlyMutation.isPending ? (
                        <CircularProgress size={14} color="inherit" />
                      ) : (
                        <SaveIcon />
                      )
                    }
                    disabled={
                      selectedServiceIds.length === 0 ||
                      selectedProductIds.length === 0 ||
                      saveDefaultOnlyMutation.isPending
                    }
                    onClick={handleSaveDefaultPricesOnly}
                    sx={{ fontWeight: 700, textTransform: 'none' }}
                  >
                    Save Default Prices Now
                  </Button>
                  {editedCount > 0 && (
                    <Button
                      size="small"
                      color="warning"
                      startIcon={<RestartAltIcon />}
                      onClick={resetDraftStates}
                    >
                      Reset
                    </Button>
                  )}
                </Stack>
              </Stack>

              {/* Quick Filter Bar for Preview Table */}
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 1, alignItems: { sm: 'center' } }}>
                <FormControl size="small" sx={{ minWidth: 185 }}>
                  <InputLabel>Filter Table by Service</InputLabel>
                  <Select
                    value={previewServiceFilter}
                    label="Filter Table by Service"
                    onChange={(e) => setPreviewServiceFilter(e.target.value as any)}
                  >
                    <MenuItem value="ALL">All Selected Services ({previewRows.length})</MenuItem>
                    {activeServices
                      .filter((s) => selectedServiceIds.includes(s.id))
                      .map((s) => (
                        <MenuItem key={s.id} value={s.id}>
                          {s.serviceName}
                        </MenuItem>
                      ))}
                  </Select>
                </FormControl>
                <TextField
                  size="small"
                  placeholder="Search cloth name in table (e.g. Shirt, Saree)..."
                  value={previewClothSearch}
                  onChange={(e) => setPreviewClothSearch(e.target.value)}
                  sx={{ flex: 1 }}
                />
                {hasCustomPincodeTyped && (
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={alsoSaveDefaultPrices}
                        onChange={(e) => setAlsoSaveDefaultPrices(e.target.checked)}
                      />
                    }
                    label={
                      <Typography variant="caption" sx={{ fontWeight: 700 }}>
                        Also save Default Prices to DEFAULT
                      </Typography>
                    }
                  />
                )}
              </Stack>

              <TableContainer
                sx={{
                  maxHeight: 270,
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
                      <TableCell align="right" sx={{ fontWeight: 700, width: 155 }}>
                        Default Price (₹) ✏️
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        Adjustment ({numericPct >= 0 ? `+${numericPct}%` : `${numericPct}%`})
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, width: 165 }}>
                        New Pincode Price (₹) ✏️
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {visiblePreviewRows.map((row) => (
                      <TableRow key={row.key} hover>
                        <TableCell sx={{ fontSize: 12, fontWeight: 600 }}>{row.serviceName}</TableCell>
                        <TableCell sx={{ fontSize: 12, fontWeight: 700 }}>{row.productName}</TableCell>
                        <TableCell align="right">
                          <TextField
                            size="small"
                            type="number"
                            value={
                              draftBaseTexts[row.key] !== undefined
                                ? draftBaseTexts[row.key]
                                : row.basePrice
                            }
                            onChange={(e) => handleEditRowDefaultPrice(row.key, e.target.value)}
                            onBlur={() => handleBlurRowDefaultPrice(row.key)}
                            slotProps={{
                              htmlInput: {
                                min: 1,
                                step: '0.5',
                                style: { textAlign: 'right', fontWeight: 700, padding: '4px 8px' },
                              },
                            }}
                            sx={{
                              width: 110,
                              '& .MuiOutlinedInput-root': {
                                bgcolor: row.isBaseOverridden ? 'rgba(245, 158, 11, 0.12)' : 'background.paper',
                              },
                            }}
                          />
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{
                            fontWeight: 700,
                            fontSize: 12,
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
                        <TableCell align="right">
                          <TextField
                            size="small"
                            type="number"
                            value={
                              draftNewTexts[row.key] !== undefined
                                ? draftNewTexts[row.key]
                                : row.newPrice
                            }
                            onChange={(e) => handleEditRowNewPrice(row.key, e.target.value)}
                            onBlur={() => handleBlurRowNewPrice(row.key)}
                            slotProps={{
                              htmlInput: {
                                min: 1,
                                step: '0.5',
                                style: { textAlign: 'right', fontWeight: 800, color: '#059669', padding: '4px 8px' },
                              },
                            }}
                            sx={{
                              width: 115,
                              '& .MuiOutlinedInput-root': {
                                bgcolor: row.isNewPriceOverridden ? 'rgba(16, 185, 129, 0.12)' : 'background.paper',
                              },
                            }}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'space-between', px: 2.5, py: 1.5, flexWrap: 'wrap', gap: 1 }}>
          <Button
            variant="outlined"
            color="success"
            startIcon={
              saveDefaultOnlyMutation.isPending ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <SaveIcon />
              )
            }
            disabled={
              selectedServiceIds.length === 0 ||
              selectedProductIds.length === 0 ||
              saveDefaultOnlyMutation.isPending ||
              bulkApplyMutation.isPending
            }
            onClick={handleSaveDefaultPricesOnly}
            sx={{ fontWeight: 700, textTransform: 'none' }}
          >
            Step 1: Save Default Prices ({previewRows.length} items)
          </Button>

          <Stack direction="row" spacing={1}>
            <Button onClick={() => setDialogOpen(false)}>Close</Button>
            <Button
              variant="contained"
              onClick={handleSaveBulkPincode}
              disabled={
                selectedServiceIds.length === 0 ||
                selectedProductIds.length === 0 ||
                bulkApplyMutation.isPending ||
                saveDefaultOnlyMutation.isPending
              }
              startIcon={
                bulkApplyMutation.isPending || saveDefaultOnlyMutation.isPending ? (
                  <CircularProgress size={16} color="inherit" />
                ) : undefined
              }
              sx={{ fontWeight: 700, textTransform: 'none' }}
            >
              {editingOriginalPincode === 'DEFAULT' || !hasCustomPincodeTyped
                ? `Save Default Prices (${previewRows.length} items)`
                : editingOriginalPincode
                ? `Save Default & Update Pincode ${pincodeInput.trim()} (${previewRows.length} items)`
                : `Step 2: Save Default & Add Pincode ${pincodeInput.trim()} (${previewRows.length} items)`}
            </Button>
          </Stack>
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
