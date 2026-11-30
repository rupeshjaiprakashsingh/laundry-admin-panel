import React, { useMemo, useState } from 'react';
import {
  Box, Card, CardContent, CardActions, Typography, IconButton, Tooltip, Chip, Button, Grid,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Alert, Stack, Switch, FormControlLabel, CircularProgress,
  Snackbar,
} from '@mui/material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import PageHeader from '../../components/PageHeader';
import { getBanners, createBanner, updateBanner, deleteBanner, uploadBannerImage, resolveImageUrl } from '../../api/banners';
import type { Banner } from '../../types';
import { usePermission } from '../../hooks/useAuth';
import {
  buildSwappedBannerOrders,
  compressImageFileToDataUrl,
  formatOrdinalPosition,
  normalizeBannerImageUrl,
  sortBannersByDisplayOrder,
} from './bannerHelper';

interface BannerFormState {
  title: string;
  subtitle: string;
  imageUrl: string;
  displayOrder: number;
  isActive: boolean;
}

const emptyBanner: BannerFormState = {
  title: '',
  subtitle: '',
  imageUrl: '',
  displayOrder: 1,
  isActive: true,
};

/**
 * Renders the realistic Mobile/Web App Banner preview with background image + dark overlay + text on image.
 */
const BannerVisualPreview: React.FC<{
  imageUrl?: string;
  title?: string;
  subtitle?: string;
  height?: number;
}> = ({ imageUrl, title, subtitle, height = 165 }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedSrc = resolveImageUrl(imageUrl);

  React.useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  return (
    <Box
      sx={{
        position: 'relative',
        height,
        width: '100%',
        overflow: 'hidden',
        background: 'linear-gradient(135deg, #1E3A8A 0%, #3730A3 50%, #4F46E5 100%)',
        display: 'flex',
        alignItems: 'center',
      }}
    >
      {resolvedSrc && !imgFailed && (
        <Box
          component="img"
          src={resolvedSrc}
          alt={title || 'Banner'}
          onError={() => setImgFailed(true)}
          sx={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      )}

      {/* Dark readable gradient overlay for text on image (matches Android item_banner.xml) */}
      <Box
        sx={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          height: '100%',
          background:
            resolvedSrc && !imgFailed
              ? 'linear-gradient(90deg, rgba(15,23,42,0.72) 0%, rgba(15,23,42,0.45) 65%, rgba(15,23,42,0.25) 100%)'
              : 'transparent',
          px: 2.25,
          py: 2,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        {title && (
          <Typography
            sx={{
              color: '#FFFFFF',
              fontWeight: 800,
              fontSize: '0.98rem',
              lineHeight: 1.3,
              textShadow: '0 2px 6px rgba(0,0,0,0.65)',
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {title}
          </Typography>
        )}
        {subtitle && (
          <Typography
            sx={{
              color: 'rgba(255,255,255,0.92)',
              fontWeight: 500,
              fontSize: '0.78rem',
              lineHeight: 1.3,
              mt: 0.6,
              textShadow: '0 1px 4px rgba(0,0,0,0.65)',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

const BannersPage: React.FC = () => {
  const qc = useQueryClient();
  const isSuperAdmin = usePermission('SuperAdmin');
  const [formOpen, setFormOpen] = useState(false);
  const [editBannerData, setEditBannerData] = useState<Banner | null>(null);
  const [form, setForm] = useState<BannerFormState>({ ...emptyBanner });
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  const [snack, setSnack] = useState<{ open: boolean; msg: string; severity: 'success' | 'error' }>({
    open: false,
    msg: '',
    severity: 'success',
  });

  const { data: rawBanners = [], isLoading, error } = useQuery({ queryKey: ['banners'], queryFn: getBanners });

  const sortedBanners = useMemo(() => {
    const normalized = rawBanners.map((b, idx) => ({
      ...b,
      displayOrder: b.displayOrder && Number(b.displayOrder) > 0 ? Number(b.displayOrder) : idx + 1,
    }));
    return sortBannersByDisplayOrder(normalized);
  }, [rawBanners]);

  const createMutation = useMutation({
    mutationFn: (data: Partial<Banner>) => createBanner(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['banners'] });
      setFormOpen(false);
      setForm({ ...emptyBanner });
      setSnack({ open: true, msg: 'Banner created successfully!', severity: 'success' });
    },
    onError: (e: any) =>
      setSnack({ open: true, msg: e?.response?.data?.message || 'Create failed', severity: 'error' }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Banner> }) => updateBanner(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['banners'] });
      setFormOpen(false);
      setEditBannerData(null);
      setSnack({ open: true, msg: 'Banner updated successfully!', severity: 'success' });
    },
    onError: (e: any) =>
      setSnack({ open: true, msg: e?.response?.data?.message || 'Update failed', severity: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteBanner(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['banners'] });
      setDeleteId(null);
      setSnack({ open: true, msg: 'Banner deleted!', severity: 'success' });
    },
    onError: (e: any) => {
      setDeleteId(null);
      setSnack({ open: true, msg: e?.response?.data?.message || 'Delete failed', severity: 'error' });
    },
  });

  const openCreate = () => {
    setEditBannerData(null);
    setForm({
      ...emptyBanner,
      displayOrder: sortedBanners.length + 1,
    });
    setFormOpen(true);
  };

  const openEdit = (b: Banner, index: number) => {
    setEditBannerData(b);
    setForm({
      title: b.title || '',
      subtitle: b.subtitle || '',
      imageUrl: normalizeBannerImageUrl(b.imageUrl),
      displayOrder: b.displayOrder && Number(b.displayOrder) > 0 ? Number(b.displayOrder) : index + 1,
      isActive: b.isActive,
    });
    setFormOpen(true);
  };

  const toggleActive = (b: Banner) => {
    updateMutation.mutate({ id: b.id, data: { isActive: !b.isActive } });
  };

  const handleMoveBanner = async (fromIndex: number, toIndex: number) => {
    const updates = buildSwappedBannerOrders(sortedBanners, fromIndex, toIndex);
    if (updates.length === 0) return;
    setIsReordering(true);
    try {
      await Promise.all(updates.map((u) => updateBanner(u.id, { displayOrder: u.displayOrder })));
      await qc.invalidateQueries({ queryKey: ['banners'] });
      setSnack({
        open: true,
        msg: `Banner display order updated (#${toIndex + 1})!`,
        severity: 'success',
      });
    } catch (e: any) {
      setSnack({
        open: true,
        msg: e?.response?.data?.message || 'Failed to reorder banners',
        severity: 'error',
      });
    } finally {
      setIsReordering(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      // First compress in browser to a crisp, persistent data URL (< ~150KB)
      const compressedDataUrl = await compressImageFileToDataUrl(file);
      try {
        const res = await uploadBannerImage(file);
        if (res?.imageUrl && res.imageUrl.startsWith('data:image/')) {
          setForm((prev) => ({ ...prev, imageUrl: compressedDataUrl }));
        } else {
          // Prefer compressedDataUrl so it survives DigitalOcean ephemeral container restarts
          setForm((prev) => ({ ...prev, imageUrl: compressedDataUrl }));
        }
      } catch {
        setForm((prev) => ({ ...prev, imageUrl: compressedDataUrl }));
      }
      setSnack({ open: true, msg: 'Banner image uploaded and ready!', severity: 'success' });
    } catch {
      setSnack({ open: true, msg: 'Could not read image file. Please try another image.', severity: 'error' });
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = () => {
    if (!form.title.trim() || !form.imageUrl.trim()) return;
    const payload: Partial<Banner> = {
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      imageUrl: normalizeBannerImageUrl(form.imageUrl),
      displayOrder: Math.max(1, Math.floor(Number(form.displayOrder) || 1)),
      isActive: form.isActive,
    };
    if (editBannerData) {
      updateMutation.mutate({ id: editBannerData.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  if (error) return <Alert severity="error">Failed to load banners. Check your API server connection.</Alert>;

  return (
    <Box>
      <PageHeader
        title="Promotional Banners"
        subtitle="Set banner display order (#1 first to last), upload banner images, and customize text overlaid on images"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Banners' }]}
        action={{ label: 'Add Banner', icon: <AddIcon />, onClick: openCreate }}
      />

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : sortedBanners.length === 0 ? (
        <Alert severity="info" sx={{ py: 3 }}>
          No promotional banners defined yet. Click Add Banner to create one!
        </Alert>
      ) : (
        <Grid container spacing={2}>
          {sortedBanners.map((banner, index) => {
            const orderNum = banner.displayOrder && Number(banner.displayOrder) > 0 ? Number(banner.displayOrder) : index + 1;
            const isBase64 = (banner.imageUrl || '').startsWith('data:image/');
            return (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={banner.id}>
                <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>
                  {/* Live Banner Preview with Image + Overlaid Text */}
                  <BannerVisualPreview
                    imageUrl={banner.imageUrl}
                    title={banner.title}
                    subtitle={banner.subtitle}
                    height={160}
                  />

                  {/* Top-Left Banner Display Number Badge (#1 Displays 1st, etc.) */}
                  <Chip
                    label={formatOrdinalPosition(orderNum, sortedBanners.length)}
                    color="primary"
                    size="small"
                    sx={{
                      position: 'absolute',
                      top: 10,
                      left: 10,
                      zIndex: 2,
                      fontWeight: 800,
                      bgcolor: 'rgba(15, 23, 42, 0.82)',
                      color: '#fff',
                      border: '1px solid rgba(255,255,255,0.25)',
                    }}
                  />

                  {/* Top-Right Active / Inactive Badge */}
                  <Chip
                    label={banner.isActive ? 'Active' : 'Inactive'}
                    color={banner.isActive ? 'success' : 'default'}
                    size="small"
                    sx={{
                      position: 'absolute',
                      top: 10,
                      right: 10,
                      zIndex: 2,
                      fontWeight: 700,
                    }}
                  />

                  <CardContent sx={{ flexGrow: 1, py: 1.5, px: 2 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: '0.84rem', mb: 0.4 }} noWrap title={banner.title}>
                      {banner.title}
                    </Typography>
                    {banner.subtitle && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }} noWrap>
                        Subtext: {banner.subtitle}
                      </Typography>
                    )}
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: 'block', wordBreak: 'break-all', fontSize: '0.7rem' }}
                      noWrap
                    >
                      Source: {isBase64 ? '📁 Uploaded Image File (Saved in DB)' : normalizeBannerImageUrl(banner.imageUrl)}
                    </Typography>
                  </CardContent>

                  <CardActions sx={{ justifyContent: 'space-between', px: 1.5, pb: 1.25, pt: 0 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          size="small"
                          checked={banner.isActive}
                          onChange={() => toggleActive(banner)}
                          disabled={updateMutation.isPending}
                        />
                      }
                      label={<Typography variant="body2">Active</Typography>}
                    />
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                      <Tooltip title="Move Earlier (Display First)">
                        <span>
                          <IconButton
                            size="small"
                            disabled={index === 0 || isReordering}
                            onClick={() => handleMoveBanner(index, index - 1)}
                          >
                            <ArrowUpwardIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Move Later (Display Last)">
                        <span>
                          <IconButton
                            size="small"
                            disabled={index === sortedBanners.length - 1 || isReordering}
                            onClick={() => handleMoveBanner(index, index + 1)}
                          >
                            <ArrowDownwardIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Edit Banner Number, Image & Text">
                        <IconButton size="small" color="primary" onClick={() => openEdit(banner, index)}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {isSuperAdmin && (
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" onClick={() => setDeleteId(banner.id)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Stack>
                  </CardActions>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={formOpen} onClose={() => setFormOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editBannerData ? `Edit Banner #${form.displayOrder}` : '➕ Add New Promo Banner'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.25} sx={{ pt: 0.5 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Banner Number (Order) *"
                  value={form.displayOrder}
                  onChange={(e) =>
                    setForm({ ...form, displayOrder: Math.max(1, parseInt(e.target.value, 10) || 1) })
                  }
                  slotProps={{ htmlInput: { min: 1, step: 1 } }}
                  helperText="1 = First, 2 = Second..."
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 8 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Primary Text on Image (Banner Title) *"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder='e.g. First Time Offer - "Enjoy ₹50 off above 5 clothes"'
                  helperText="Displayed in bold white text directly on the banner image"
                />
              </Grid>
            </Grid>

            <TextField
              fullWidth
              size="small"
              label="Secondary Text / Subtitle on Image (Optional)"
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              placeholder="e.g. And ₹100 off above 10 clothes! Tap to schedule pickup"
              helperText="Optional subtext displayed below the main heading on the banner image"
            />

            <Stack spacing={1}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Banner Background Image *
              </Typography>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Button
                  variant="contained"
                  component="label"
                  startIcon={isUploading ? <CircularProgress size={16} color="inherit" /> : <CloudUploadIcon />}
                  disabled={isUploading}
                >
                  {isUploading ? 'Processing Image...' : '📁 Upload Image File'}
                  <input type="file" accept="image/*" hidden onChange={handleFileUpload} />
                </Button>
                <Typography variant="caption" color="text.secondary">
                  Or paste an image URL / Google Drive share link below:
                </Typography>
              </Stack>
              <TextField
                fullWidth
                size="small"
                value={
                  form.imageUrl.startsWith('data:image/')
                    ? '📁 Uploaded local image file (ready to save)'
                    : form.imageUrl
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val.startsWith('📁 Uploaded')) {
                    setForm({ ...form, imageUrl: normalizeBannerImageUrl(val) });
                  }
                }}
                placeholder="https://images.unsplash.com/... or Google Drive image link"
              />
            </Stack>

            {/* Live App Banner Preview (Image + Text Overlay) */}
            <Box
              sx={{
                border: '1px dashed',
                borderColor: 'divider',
                borderRadius: 2,
                p: 1.5,
                bgcolor: 'action.hover',
              }}
            >
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  Live App Banner Preview (Image + Text Overlay)
                </Typography>
                <Chip
                  label={formatOrdinalPosition(form.displayOrder)}
                  size="small"
                  color="primary"
                  sx={{ fontWeight: 700 }}
                />
              </Stack>
              <Box sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: 2 }}>
                <BannerVisualPreview
                  imageUrl={form.imageUrl}
                  title={form.title || 'Your banner text will appear here'}
                  subtitle={form.subtitle}
                  height={155}
                />
              </Box>
            </Box>

            <FormControlLabel
              control={
                <Switch
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
              }
              label="Active (visible on Android & Web app home slider)"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={
              !form.title.trim() ||
              !form.imageUrl.trim() ||
              createMutation.isPending ||
              updateMutation.isPending ||
              isUploading
            }
            startIcon={
              createMutation.isPending || updateMutation.isPending ? (
                <CircularProgress size={16} color="inherit" />
              ) : undefined
            }
          >
            {editBannerData ? 'Save Changes' : 'Create Banner'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteId !== null} onClose={() => setDeleteId(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Banner</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mt: 1 }}>
            This will permanently remove the promotional banner from the database and the app slider.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteId(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            disabled={deleteMutation.isPending}
            onClick={() => deleteId !== null && deleteMutation.mutate(deleteId)}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={snack.open} autoHideDuration={4000} onClose={() => setSnack({ ...snack, open: false })}>
        <Alert severity={snack.severity} onClose={() => setSnack({ ...snack, open: false })}>
          {snack.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default BannersPage;
