import React, { useState, useMemo } from 'react';
import {
  Box, Grid, Card, CardContent, Typography, Button, Stack, Alert,
  Tabs, Tab, TextField, FormControl, InputLabel, Select, MenuItem,
  Chip, Dialog, DialogTitle, DialogContent, DialogActions, Table,
  TableHead, TableRow, TableCell, TableBody, TableFooter, TableContainer,
  IconButton, Tooltip, Divider,
} from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { useQuery } from '@tanstack/react-query';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, BarElement, ArcElement, Title, Tooltip as ChartTooltip, Legend, Filler,
} from 'chart.js';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import VisibilityIcon from '@mui/icons-material/Visibility';
import TuneIcon from '@mui/icons-material/Tune';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import PageHeader from '../../components/PageHeader';
import { getOrders } from '../../api/orders';
import { getCustomers } from '../../api/customers';
import { formatCurrency, formatDate, exportToExcel, exportToPDF } from '../../utils/export';
import type { Order, Customer } from '../../types';
import {
  DEFAULT_LAUNDRY_RATE_CARD,
  buildAggregateFinancialSummary,
  type LaundryCostRateCardEntry,
  type OrderFinancialBreakdown,
} from './laundryFinancialReportHelper';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, ChartTooltip, Legend, Filler);

const COLORS = ['#6366F1', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];
const RATE_CARD_STORAGE_KEY = 'grivana_laundry_cost_rate_card_v1';

function loadSavedRateCard(): LaundryCostRateCardEntry[] {
  try {
    const raw = localStorage.getItem(RATE_CARD_STORAGE_KEY);
    if (!raw) return DEFAULT_LAUNDRY_RATE_CARD;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LAUNDRY_RATE_CARD;
}

const ReportsPage: React.FC = () => {
  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState('');
  const [shopFilter, setShopFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [rateCard, setRateCard] = useState<LaundryCostRateCardEntry[]>(loadSavedRateCard);
  const [rateCardDialogOpen, setRateCardDialogOpen] = useState(false);
  const [inspectOrder, setInspectOrder] = useState<OrderFinancialBreakdown | null>(null);

  const { data: orders = [], isLoading: oL, error: oE, refetch: refetchOrders } = useQuery({ queryKey: ['orders'], queryFn: getOrders });
  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: getCustomers });

  const filteredOrders = useMemo(() => {
    return (orders as Order[]).filter((o) => {
      if (o.orderStatus === 'Cancelled') return false;
      const shopName = o.laundryShop?.shopName || 'Ashok Laundry (Default)';
      if (shopFilter !== 'ALL' && shopName !== shopFilter) return false;
      if (paymentFilter !== 'ALL' && o.paymentStatus !== paymentFilter) return false;
      if (dateFrom) {
        const orderDate = (o.createdDate || '').slice(0, 10);
        if (orderDate < dateFrom) return false;
      }
      if (dateTo) {
        const orderDate = (o.createdDate || '').slice(0, 10);
        if (orderDate > dateTo) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const cust = `${o.customer?.firstName || ''} ${o.customer?.lastName || ''} ${o.customer?.customerCode || ''} ${o.customer?.mobileNumber || ''}`.toLowerCase();
        if (!o.orderNumber.toLowerCase().includes(q) && !cust.includes(q) && !shopName.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [orders, shopFilter, paymentFilter, dateFrom, dateTo, search]);

  const { rows: financialRows, summary: finSummary } = useMemo(
    () => buildAggregateFinancialSummary(filteredOrders, rateCard, false),
    [filteredOrders, rateCard],
  );

  const allShopNames = useMemo(() => {
    const names = new Set<string>();
    (orders as Order[]).forEach((o) => {
      names.add(o.laundryShop?.shopName || 'Ashok Laundry (Default)');
    });
    return Array.from(names);
  }, [orders]);

  // Flatten item-level rows (exact match to user's attached Pricing-Nov2026 Excel sheet)
  const itemLevelRows = useMemo(() => {
    return financialRows.flatMap((r) =>
      r.items.map((item, idx) => ({
        id: `${r.orderId}-${item.itemId}-${idx}`,
        orderNumber: r.orderNumber,
        orderDate: formatDate(r.orderDate),
        customerName: r.customerName,
        laundryShopName: r.laundryShopName,
        clothType: item.clothType,
        serviceName: item.serviceName,
        quantity: item.quantity,
        gUnitPrice: item.gUnitPrice,
        gTotalPrice: item.gTotalPrice,
        lUnitPrice: item.lUnitPrice,
        lTotalPrice: item.lTotalPrice,
        itemProfit: item.itemProfit,
      })),
    );
  }, [financialRows]);

  const handleSaveRateCard = (updated: LaundryCostRateCardEntry[]) => {
    setRateCard(updated);
    try {
      localStorage.setItem(RATE_CARD_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
  };

  const handleResetRateCard = () => {
    setRateCard(DEFAULT_LAUNDRY_RATE_CARD);
    try {
      localStorage.removeItem(RATE_CARD_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  // Export functions for Tab 0 (Laundry Payout & Profit)
  const exportLaundryPayoutOrderWiseExcel = () => {
    exportToExcel(
      financialRows.map((r) => ({
        'Order #': r.orderNumber,
        Date: formatDate(r.orderDate),
        Customer: r.customerName,
        'Laundry Shop': r.laundryShopName,
        'Order Status': r.orderStatus,
        'Payment Status': r.paymentStatus,
        'No of Clothes': r.totalClothes,
        'G-Price Subtotal (₹)': r.gPriceSubtotal,
        'Payable to Laundry / L-Price Total (₹)': r.laundryPayable,
        'Diff (G-Price - L-Price) (₹)': r.grossClothDiff,
        'Discount (₹)': r.discountAmount,
        'Net Cloth Profit (Diff - Discount) (₹)': r.netClothProfit,
        'Platform Fee Base (₹)': r.platformFeeBase,
        'Delivery Fee Base (₹)': r.deliveryChargeBase,
        'Total GST Paid (₹)': r.totalGstPaid,
        'Total Customer Bill (₹)': r.netAmountCollected,
        'Total Grivana Profit Excl. GST (₹)': r.totalGrivanaProfitWithFeesExclGst,
      })),
      'laundry_payout_and_profit_report',
    );
  };

  const exportLaundryPayoutItemWiseExcel = () => {
    exportToExcel(
      itemLevelRows.map((row) => ({
        'Order #': row.orderNumber,
        Date: row.orderDate,
        Customer: row.customerName,
        'Laundry Shop': row.laundryShopName,
        Service: row.serviceName,
        Clothes: row.clothType,
        'No of Clothes': row.quantity,
        'G-Price (Unit ₹)': row.gUnitPrice,
        'G-Total (₹)': row.gTotalPrice,
        'L-Price (Laundry Cost ₹)': row.lUnitPrice,
        'L-Total (Pay to Laundry ₹)': row.lTotalPrice,
        'Diff / Profit before Discount (₹)': row.itemProfit,
      })),
      'laundry_item_wise_gprice_vs_lprice_sheet',
    );
  };

  const exportLaundryPayoutPDF = () => {
    exportToPDF(
      'Laundry Payout & Grivana Profit Report (G-Price vs L-Price)',
      ['Order #', 'Customer', 'Shop', 'Clothes', 'G-Total', 'Pay Laundry (L)', 'Diff', 'Discount', 'Net Profit'],
      financialRows.map((r) => [
        r.orderNumber,
        r.customerName,
        r.laundryShopName,
        r.totalClothes,
        formatCurrency(r.gPriceSubtotal),
        formatCurrency(r.laundryPayable),
        formatCurrency(r.grossClothDiff),
        formatCurrency(r.discountAmount),
        formatCurrency(r.netClothProfit),
      ]) as any,
      'laundry_payout_and_profit_report',
    );
  };

  // Export functions for Tab 1 (GST Report)
  const exportGstExcel = () => {
    exportToExcel(
      financialRows.map((r) => ({
        'Order #': r.orderNumber,
        Date: formatDate(r.orderDate),
        Customer: r.customerName,
        'Payment Status': r.paymentStatus,
        'Clothes Subtotal (₹)': r.gPriceSubtotal,
        'Discount (₹)': r.discountAmount,
        'Platform Fee Base (₹)': r.platformFeeBase,
        'Platform Fee GST 18% (₹)': r.platformFeeGst,
        'Platform Fee Total Incl. GST (₹)': r.platformFeeTotal,
        'Delivery Charge Base (₹)': r.deliveryChargeBase,
        'Delivery Charge GST 18% (₹)': r.deliveryChargeGst,
        'Delivery Charge Total Incl. GST (₹)': r.deliveryChargeTotal,
        'Combined Platform + Delivery GST (₹)': r.platformAndDeliveryGst,
        'Additional Order GST (₹)': r.additionalOrderGst,
        'Total GST Paid (₹)': r.totalGstPaid,
        'Total Revenue Collected (₹)': r.netAmountCollected,
        'Net Revenue Excl. GST (₹)': parseFloat((r.netAmountCollected - r.totalGstPaid).toFixed(2)),
      })),
      'gst_platform_and_delivery_tax_report',
    );
  };

  const exportGstPDF = () => {
    exportToPDF(
      'GST Tax Report (Platform Fees & Delivery Charges)',
      ['Order #', 'Date', 'Customer', 'Total Revenue', 'PF (₹5)', 'PF GST (18%)', 'Delivery Fee', 'Del. GST (18%)', 'Total GST Paid'],
      financialRows.map((r) => [
        r.orderNumber,
        formatDate(r.orderDate),
        r.customerName,
        formatCurrency(r.netAmountCollected),
        formatCurrency(r.platformFeeBase),
        formatCurrency(r.platformFeeGst),
        formatCurrency(r.deliveryChargeBase),
        formatCurrency(r.deliveryChargeGst),
        formatCurrency(r.totalGstPaid),
      ]) as any,
      'gst_platform_and_delivery_report',
    );
  };

  // Analytics data for Tab 2
  const monthlyData = useMemo(() => {
    const map: Record<string, { month: string; revenue: number; orders: number; laundryCost: number; profit: number }> = {};
    financialRows.forEach((r) => {
      const d = new Date(r.orderDate);
      const key = isNaN(d.getTime()) ? 'Recent' : d.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
      if (!map[key]) map[key] = { month: key, revenue: 0, orders: 0, laundryCost: 0, profit: 0 };
      map[key].revenue += r.netAmountCollected;
      map[key].orders += 1;
      map[key].laundryCost += r.laundryPayable;
      map[key].profit += r.netClothProfit;
    });
    return Object.values(map);
  }, [financialRows]);

  const statusDist = useMemo(() => {
    const map: Record<string, number> = {};
    (orders as Order[]).forEach((o) => { map[o.orderStatus] = (map[o.orderStatus] ?? 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [orders]);

  const topCustomers = useMemo(() => {
    const map: Record<number, { name: string; total: number; count: number }> = {};
    (orders as Order[]).forEach((o) => {
      const c = (customers as Customer[]).find((cu) => cu.id === o.customerId);
      const name = c ? `${c.firstName} ${c.lastName}` : `Customer #${o.customerId}`;
      if (!map[o.customerId]) map[o.customerId] = { name, total: 0, count: 0 };
      map[o.customerId].total += o.netAmount ?? 0;
      map[o.customerId].count += 1;
    });
    return Object.values(map).sort((a, b) => b.total - a.total).slice(0, 6);
  }, [orders, customers]);

  const payoutColumns: GridColDef[] = [
    {
      field: 'orderNumber',
      headerName: 'Order #',
      flex: 0.75,
      minWidth: 78,
      renderCell: (p) => <Typography sx={{ fontWeight: 700, fontSize: 11.5, color: 'primary.main' }}>{p.value}</Typography>,
    },
    {
      field: 'orderDate',
      headerName: 'Date',
      flex: 0.7,
      minWidth: 74,
      renderCell: (p) => <Typography sx={{ fontSize: 11 }}>{formatDate(p.value)}</Typography>,
    },
    {
      field: 'customerName',
      headerName: 'Customer',
      flex: 1.0,
      minWidth: 92,
      renderCell: (p) => (
        <Box sx={{ overflow: 'hidden' }}>
          <Typography sx={{ fontSize: 11.5, fontWeight: 600 }} noWrap>{p.value}</Typography>
          <Typography sx={{ fontSize: 10, color: 'text.secondary' }} noWrap>{p.row.customerCode}</Typography>
        </Box>
      ),
    },
    {
      field: 'laundryShopName',
      headerName: 'Laundry Shop',
      flex: 0.95,
      minWidth: 92,
      renderCell: (p) => <Chip label={p.value} size="small" color="primary" variant="outlined" sx={{ fontWeight: 600, fontSize: 10.5 }} />,
    },
    {
      field: 'totalClothes',
      headerName: 'Clothes',
      flex: 0.55,
      minWidth: 58,
      renderCell: (p) => <Chip label={`${p.value} pcs`} size="small" sx={{ fontWeight: 700, fontSize: 10.5 }} />,
    },
    {
      field: 'gPriceSubtotal',
      headerName: 'G-Price (App)',
      flex: 0.75,
      minWidth: 76,
      renderCell: (p) => <Typography sx={{ fontWeight: 700, fontSize: 11.5 }}>{formatCurrency(p.value)}</Typography>,
    },
    {
      field: 'laundryPayable',
      headerName: 'Pay Laundry (L)',
      flex: 0.8,
      minWidth: 84,
      renderCell: (p) => <Typography sx={{ fontWeight: 800, fontSize: 11.5, color: '#EA580C' }}>{formatCurrency(p.value)}</Typography>,
    },
    {
      field: 'grossClothDiff',
      headerName: 'Diff (G - L)',
      flex: 0.7,
      minWidth: 72,
      renderCell: (p) => <Typography sx={{ fontWeight: 700, fontSize: 11.5, color: 'info.main' }}>{formatCurrency(p.value)}</Typography>,
    },
    {
      field: 'discountAmount',
      headerName: 'Discount',
      flex: 0.65,
      minWidth: 66,
      renderCell: (p) => (
        <Typography sx={{ fontSize: 11.5, fontWeight: 600, color: p.value > 0 ? 'error.main' : 'text.secondary' }}>
          {p.value > 0 ? `-${formatCurrency(p.value)}` : '₹0'}
        </Typography>
      ),
    },
    {
      field: 'netClothProfit',
      headerName: 'Our Profit',
      flex: 0.75,
      minWidth: 76,
      renderCell: (p) => (
        <Chip
          label={formatCurrency(p.value)}
          size="small"
          color={p.value >= 0 ? 'success' : 'error'}
          sx={{ fontWeight: 800, fontSize: 11 }}
        />
      ),
    },
    {
      field: 'actions',
      headerName: 'Items',
      width: 58,
      minWidth: 58,
      sortable: false,
      renderCell: (p) => (
        <Tooltip title="View Clothes G-Price vs L-Price Breakdown">
          <IconButton size="small" color="primary" onClick={() => setInspectOrder(p.row)}>
            <VisibilityIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  const gstColumns: GridColDef[] = [
    {
      field: 'orderNumber',
      headerName: 'Order #',
      flex: 0.8,
      minWidth: 78,
      renderCell: (p) => <Typography sx={{ fontWeight: 700, fontSize: 11.5, color: 'primary.main' }}>{p.value}</Typography>,
    },
    {
      field: 'orderDate',
      headerName: 'Date',
      flex: 0.7,
      minWidth: 74,
      renderCell: (p) => <Typography sx={{ fontSize: 11 }}>{formatDate(p.value)}</Typography>,
    },
    {
      field: 'customerName',
      headerName: 'Customer',
      flex: 1.0,
      minWidth: 92,
      renderCell: (p) => <Typography sx={{ fontSize: 11.5, fontWeight: 600 }} noWrap>{p.value}</Typography>,
    },
    {
      field: 'netAmountCollected',
      headerName: 'Total Revenue',
      flex: 0.8,
      minWidth: 82,
      renderCell: (p) => <Typography sx={{ fontWeight: 800, fontSize: 11.5 }}>{formatCurrency(p.value)}</Typography>,
    },
    {
      field: 'platformFeeBase',
      headerName: 'Platform Fee',
      flex: 0.7,
      minWidth: 72,
      renderCell: (p) => <Typography sx={{ fontSize: 11.5 }}>{formatCurrency(p.value)}</Typography>,
    },
    {
      field: 'platformFeeGst',
      headerName: 'PF GST (18%)',
      flex: 0.75,
      minWidth: 76,
      renderCell: (p) => <Typography sx={{ fontWeight: 700, fontSize: 11.5, color: '#0284C7' }}>{formatCurrency(p.value)}</Typography>,
    },
    {
      field: 'deliveryChargeBase',
      headerName: 'Delivery Fee',
      flex: 0.7,
      minWidth: 72,
      renderCell: (p) => (
        <Typography sx={{ fontSize: 11.5, color: p.value > 0 ? 'text.primary' : 'text.secondary' }}>
          {p.value > 0 ? formatCurrency(p.value) : 'Free (₹0)'}
        </Typography>
      ),
    },
    {
      field: 'deliveryChargeGst',
      headerName: 'Del. GST (18%)',
      flex: 0.75,
      minWidth: 78,
      renderCell: (p) => (
        <Typography sx={{ fontWeight: 700, fontSize: 11.5, color: p.value > 0 ? '#7C3AED' : 'text.secondary' }}>
          {formatCurrency(p.value)}
        </Typography>
      ),
    },
    {
      field: 'totalGstPaid',
      headerName: 'Total GST Paid',
      flex: 0.85,
      minWidth: 86,
      renderCell: (p) => (
        <Chip
          label={formatCurrency(p.value)}
          size="small"
          color="warning"
          sx={{ fontWeight: 800, fontSize: 11 }}
        />
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Financial, Laundry Payout, Profit & GST Reports"
        subtitle="Track how much needs to be paid to Laundry (L-Price), Grivana Profit (G-Price vs L-Price), and GST on Platform Fees & Delivery Charges"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Reports' }]}
      />

      {oE && (orders as Order[]).length === 0 && (
        <Alert
          severity="warning"
           sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => refetchOrders()}>
              Retry Now
            </Button>
          }
        >
          Syncing report data from server... If the backend just restarted, it will load automatically in a few seconds.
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
          <Tab label="💰 1. Laundry Payout & Profit Report (G-Price vs L-Price)" sx={{ fontWeight: 700, textTransform: 'none' }} />
          <Tab label="🧾 2. GST Paid Report (Platform Fees & Delivery Charges)" sx={{ fontWeight: 700, textTransform: 'none' }} />
          <Tab label="📊 3. Sales & Analytics Charts" sx={{ fontWeight: 700, textTransform: 'none' }} />
        </Tabs>

        {/* Shared Filter Bar for Financial & GST Reports */}
        {tab !== 2 && (
          <Box sx={{ p: 1.5 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ alignItems: { xs: 'stretch', sm: 'center' }, flexWrap: 'wrap' }}>
              <TextField
                size="small"
                placeholder="Search order #, customer, shop..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ minWidth: 200, flex: 1 }}
              />
              <FormControl size="small" sx={{ minWidth: 165 }}>
                <InputLabel>Laundry Shop</InputLabel>
                <Select value={shopFilter} label="Laundry Shop" onChange={(e) => setShopFilter(e.target.value)}>
                  <MenuItem value="ALL">All Laundry Shops</MenuItem>
                  {allShopNames.map((name) => (
                    <MenuItem key={name} value={name}>{name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 145 }}>
                <InputLabel>Payment Status</InputLabel>
                <Select value={paymentFilter} label="Payment Status" onChange={(e) => setPaymentFilter(e.target.value)}>
                  <MenuItem value="ALL">All Payments</MenuItem>
                  <MenuItem value="Paid">Paid Only</MenuItem>
                  <MenuItem value="Pending">Pending Only</MenuItem>
                </Select>
              </FormControl>
              <TextField
                size="small"
                type="date"
                label="From Date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                sx={{ width: 145 }}
              />
              <TextField
                size="small"
                type="date"
                label="To Date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                sx={{ width: 145 }}
              />
              {(search || shopFilter !== 'ALL' || paymentFilter !== 'ALL' || dateFrom || dateTo) && (
                <Button
                  size="small"
                  variant="text"
                  onClick={() => {
                    setSearch('');
                    setShopFilter('ALL');
                    setPaymentFilter('ALL');
                    setDateFrom('');
                    setDateTo('');
                  }}
                >
                  Clear
                </Button>
              )}
            </Stack>
          </Box>
        )}
      </Card>

      {/* ─── TAB 0: LAUNDRY PAYOUT & PROFIT REPORT (ITEM 1) ─── */}
      {tab === 0 && (
        <Box>
          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            {[
              {
                label: 'Total Customer Revenue',
                value: formatCurrency(finSummary.totalCustomerRevenue),
                sub: `${finSummary.totalOrders} orders · ${finSummary.totalClothes} clothes`,
                color: '#6366F1',
              },
              {
                label: 'G-Price Clothes Subtotal',
                value: formatCurrency(finSummary.totalGPriceSubtotal),
                sub: 'Customer app rate for clothes',
                color: '#0EA5E9',
              },
              {
                label: 'Needs to be Paid to Laundry (L-Price)',
                value: formatCurrency(finSummary.totalLaundryPayable),
                sub: 'Ashok Laundry / Vendor payout',
                color: '#EA580C',
              },
              {
                label: 'Gross Cloth Diff (G - L)',
                value: formatCurrency(finSummary.totalGrossClothDiff),
                sub: `Before ₹${finSummary.totalDiscounts} discounts`,
                color: '#0284C7',
              },
              {
                label: 'Our Net Cloth Profit (Diff - Disc)',
                value: formatCurrency(finSummary.totalNetClothProfit),
                sub: 'Exact spreadsheet Profit formula',
                color: '#10B981',
              },
              {
                label: 'Total Profit (Incl. Fees, Excl. GST)',
                value: formatCurrency(finSummary.totalGrivanaProfitWithFeesExclGst),
                sub: `Includes ₹${finSummary.totalPlatformFeeBase + finSummary.totalDeliveryChargeBase} base fees`,
                color: '#059669',
              },
            ].map((c) => (
              <Grid size={{ xs: 12, sm: 6, md: 2 }} key={c.label}>
                <Card sx={{ height: '100%', borderLeft: `4px solid ${c.color}` }}>
                  <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block' }}>
                      {c.label}
                    </Typography>
                    <Typography sx={{ fontWeight: 800, fontSize: 18, color: c.color, my: 0.25 }}>
                      {c.value}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5 }}>
                      {c.sub}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>

          {/* Action Toolbar */}
          <Stack direction="row" spacing={1} sx={{ mb: 1.5, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<TuneIcon />}
              onClick={() => setRateCardDialogOpen(true)}
              sx={{ fontWeight: 700, textTransform: 'none' }}
            >
              View / Edit Laundry Cost Rate Card (Ashok Laundry L-Price vs G-Price)
            </Button>
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
              <Button
                size="small"
                variant="contained"
                color="success"
                startIcon={<FileDownloadIcon />}
                onClick={exportLaundryPayoutItemWiseExcel}
                sx={{ fontWeight: 700, textTransform: 'none' }}
              >
                Export Item-Wise Sheet (G-Price vs L-Price Excel)
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<FileDownloadIcon />}
                onClick={exportLaundryPayoutOrderWiseExcel}
                sx={{ fontWeight: 700, textTransform: 'none' }}
              >
                Export Order-Wise Excel
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="error"
                startIcon={<PictureAsPdfIcon />}
                onClick={exportLaundryPayoutPDF}
                sx={{ fontWeight: 700, textTransform: 'none' }}
              >
                Export PDF
              </Button>
            </Stack>
          </Stack>

          {/* Shop-wise Payout Summary */}
          {finSummary.shopWiseSummary.length > 0 && (
            <Card sx={{ mb: 2 }}>
              <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Typography sx={{ fontWeight: 800, fontSize: 13, mb: 1 }}>
                  🏪 Laundry Shop Payout Summary (How much needs to be paid per Laundry Shop)
                </Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 700 }}>Laundry Shop</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>Orders</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>Total Clothes</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>G-Price Subtotal</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 800, color: '#EA580C' }}>Payable to Laundry (L-Price)</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>Gross Diff (G - L)</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>Discounts</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 800, color: 'success.main' }}>Our Net Cloth Profit</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {finSummary.shopWiseSummary.map((s) => (
                        <TableRow key={s.shopName} hover>
                          <TableCell sx={{ fontWeight: 700 }}>{s.shopName}</TableCell>
                          <TableCell align="right">{s.orderCount}</TableCell>
                          <TableCell align="right">{s.clothesCount} pcs</TableCell>
                          <TableCell align="right">{formatCurrency(s.gPriceSubtotal)}</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 800, color: '#EA580C' }}>{formatCurrency(s.laundryPayable)}</TableCell>
                          <TableCell align="right">{formatCurrency(s.grossClothDiff)}</TableCell>
                          <TableCell align="right" sx={{ color: 'error.main' }}>-{formatCurrency(s.discounts)}</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 800, color: 'success.main' }}>{formatCurrency(s.netClothProfit)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          )}

          {/* Order-wise DataGrid */}
          <Card>
            <DataGrid
              rows={financialRows}
              getRowId={(r) => r.orderId}
              columns={payoutColumns}
              loading={oL}
              autoHeight
              pageSizeOptions={[10, 25, 50]}
              disableRowSelectionOnClick
              initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
              sx={{ border: 'none' }}
            />
          </Card>
        </Box>
      )}

      {/* ─── TAB 1: GST PAID REPORT (PLATFORM FEES & DELIVERY CHARGES) (ITEM 2) ─── */}
      {tab === 1 && (
        <Box>
          <Alert severity="info" sx={{ mb: 2 }}>
            <strong>GST Breakdown Formula (from Pricing Sheet):</strong> Platform Fee is <strong>₹5.00 + 18% GST (₹0.90) = ₹5.90</strong> per order.
            When Delivery Charge applies (<strong>₹30.00</strong>), Delivery GST is <strong>18% = ₹5.40</strong> (Total Delivery = <strong>₹35.40</strong>).
            Combined GST on Platform Fee + Paid Delivery = <strong>₹0.90 + ₹5.40 = ₹6.30</strong> per order (or <strong>₹0.90</strong> on Free Delivery orders).
          </Alert>

          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            {[
              {
                label: 'Total Revenue Collected',
                value: formatCurrency(finSummary.totalCustomerRevenue),
                sub: `Across ${finSummary.totalOrders} orders`,
                color: '#6366F1',
              },
              {
                label: 'Platform Fee GST (18%)',
                value: formatCurrency(finSummary.totalPlatformFeeGst),
                sub: `Base PF: ${formatCurrency(finSummary.totalPlatformFeeBase)} · Total PF: ${formatCurrency(finSummary.totalPlatformFeeWithGst)}`,
                color: '#0284C7',
              },
              {
                label: 'Delivery Charges GST (18%)',
                value: formatCurrency(finSummary.totalDeliveryChargeGst),
                sub: `Base Delivery: ${formatCurrency(finSummary.totalDeliveryChargeBase)} · Total Del: ${formatCurrency(finSummary.totalDeliveryChargeWithGst)}`,
                color: '#7C3AED',
              },
              {
                label: 'Total GST Paid (Platform + Delivery)',
                value: formatCurrency(finSummary.totalGstPaid),
                sub: finSummary.totalCustomerRevenue > 0
                  ? `${((finSummary.totalGstPaid / finSummary.totalCustomerRevenue) * 100).toFixed(2)}% of Total Revenue`
                  : '0% of Total Revenue',
                color: '#EA580C',
              },
              {
                label: 'Net Revenue Excluding GST',
                value: formatCurrency(parseFloat((finSummary.totalCustomerRevenue - finSummary.totalGstPaid).toFixed(2))),
                sub: 'Total Revenue minus GST Paid',
                color: '#10B981',
              },
            ].map((c) => (
              <Grid size={{ xs: 12, sm: 6, md: 2.4 }} key={c.label}>
                <Card sx={{ height: '100%', borderLeft: `4px solid ${c.color}` }}>
                  <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block' }}>
                      {c.label}
                    </Typography>
                    <Typography sx={{ fontWeight: 800, fontSize: 18, color: c.color, my: 0.25 }}>
                      {c.value}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5 }}>
                      {c.sub}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>

          <Stack direction="row" spacing={1} sx={{ mb: 1.5, justifyContent: 'flex-end' }}>
            <Button
              size="small"
              variant="contained"
              color="primary"
              startIcon={<FileDownloadIcon />}
              onClick={exportGstExcel}
              sx={{ fontWeight: 700, textTransform: 'none' }}
            >
              Export GST Breakdown Excel
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="error"
              startIcon={<PictureAsPdfIcon />}
              onClick={exportGstPDF}
              sx={{ fontWeight: 700, textTransform: 'none' }}
            >
              Export GST Breakdown PDF
            </Button>
          </Stack>

          <Card>
            <DataGrid
              rows={financialRows}
              getRowId={(r) => r.orderId}
              columns={gstColumns}
              loading={oL}
              autoHeight
              pageSizeOptions={[10, 25, 50]}
              disableRowSelectionOnClick
              initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
              sx={{ border: 'none' }}
            />
          </Card>
        </Box>
      )}

      {/* ─── TAB 2: ANALYTICS CHARTS ─── */}
      {tab === 2 && (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, lg: 8 }}>
            <Card>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                  Monthly Revenue vs Laundry Payout &amp; Profit
                </Typography>
                <Box sx={{ height: 260 }}>
                  <Line
                    data={{
                      labels: monthlyData.map((m) => m.month),
                      datasets: [
                        {
                          label: 'Revenue (₹)',
                          data: monthlyData.map((m) => m.revenue),
                          borderColor: '#6366F1',
                          backgroundColor: 'rgba(99,102,241,0.12)',
                          tension: 0.35,
                        },
                        {
                          label: 'Laundry Cost (₹)',
                          data: monthlyData.map((m) => m.laundryCost),
                          borderColor: '#EA580C',
                          backgroundColor: 'rgba(234,88,12,0.12)',
                          tension: 0.35,
                        },
                        {
                          label: 'Net Profit (₹)',
                          data: monthlyData.map((m) => m.profit),
                          borderColor: '#10B981',
                          backgroundColor: 'rgba(16,185,129,0.12)',
                          tension: 0.35,
                        },
                      ],
                    }}
                    options={{ responsive: true, maintainAspectRatio: false }}
                  />
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, lg: 4 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Order Status Breakdown</Typography>
                <Box sx={{ height: 240, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Doughnut
                    data={{
                      labels: statusDist.map((s) => s.name),
                      datasets: [
                        {
                          data: statusDist.map((s) => s.value),
                          backgroundColor: COLORS,
                          borderWidth: 0,
                        },
                      ],
                    }}
                    options={{ responsive: true, maintainAspectRatio: false }}
                  />
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12 }}>
            <Card>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Top Customers by Spend</Typography>
                <Box sx={{ height: 240 }}>
                  <Bar
                    data={{
                      labels: topCustomers.map((c) => c.name),
                      datasets: [
                        {
                          label: 'Total Spent (₹)',
                          data: topCustomers.map((c) => c.total),
                          backgroundColor: '#6366F1',
                          borderRadius: 6,
                        },
                      ],
                    }}
                    options={{ responsive: true, maintainAspectRatio: false }}
                  />
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* ─── DIALOG: ORDER ITEM-BY-ITEM G-PRICE VS L-PRICE BREAKDOWN ─── */}
      <Dialog open={!!inspectOrder} onClose={() => setInspectOrder(null)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>
          Order #{inspectOrder?.orderNumber} — Laundry Payout & Profit Breakdown
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            Customer: {inspectOrder?.customerName} ({inspectOrder?.customerCode}) · Shop: {inspectOrder?.laundryShopName}
          </Typography>
        </DialogTitle>
        <DialogContent dividers>
          {inspectOrder && (
            <Box>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Clothes</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Service</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>No of Clothes</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>G-Price</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>G-Total</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, color: '#EA580C' }}>L-Price (Laundry)</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, color: '#EA580C' }}>L-Total (Pay Laundry)</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, color: 'success.main' }}>Diff (G - L)</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {inspectOrder.items.map((item) => (
                      <TableRow key={item.itemId} hover>
                        <TableCell sx={{ fontWeight: 600 }}>{item.clothType}</TableCell>
                        <TableCell><Chip label={item.serviceName} size="small" sx={{ fontSize: 10.5 }} /></TableCell>
                        <TableCell align="right">{item.quantity}</TableCell>
                        <TableCell align="right">{formatCurrency(item.gUnitPrice)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>{formatCurrency(item.gTotalPrice)}</TableCell>
                        <TableCell align="right" sx={{ color: '#EA580C' }}>{formatCurrency(item.lUnitPrice)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 800, color: '#EA580C' }}>{formatCurrency(item.lTotalPrice)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700, color: 'success.main' }}>{formatCurrency(item.itemProfit)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={2} sx={{ fontWeight: 800 }}>Order Totals</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800 }}>{inspectOrder.totalClothes} pcs</TableCell>
                      <TableCell />
                      <TableCell align="right" sx={{ fontWeight: 800 }}>{formatCurrency(inspectOrder.gPriceSubtotal)}</TableCell>
                      <TableCell />
                      <TableCell align="right" sx={{ fontWeight: 800, color: '#EA580C' }}>{formatCurrency(inspectOrder.laundryPayable)}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, color: 'info.main' }}>{formatCurrency(inspectOrder.grossClothDiff)}</TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              </TableContainer>

              <Divider sx={{ my: 1.5 }} />
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={{ fontSize: 12 }}>
                    <strong>Gross Cloth Diff (G - L):</strong> {formatCurrency(inspectOrder.grossClothDiff)}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: 'error.main' }}>
                    <strong>Less Customer Discount:</strong> -{formatCurrency(inspectOrder.discountAmount)}
                  </Typography>
                  <Typography sx={{ fontSize: 13.5, fontWeight: 800, color: 'success.main', mt: 0.5 }}>
                    <strong>Net Cloth Profit (Diff - Discount):</strong> {formatCurrency(inspectOrder.netClothProfit)}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={{ fontSize: 12 }}>
                    <strong>Platform Fee:</strong> {formatCurrency(inspectOrder.platformFeeBase)} + {formatCurrency(inspectOrder.platformFeeGst)} (18% GST) = {formatCurrency(inspectOrder.platformFeeTotal)}
                  </Typography>
                  <Typography sx={{ fontSize: 12 }}>
                    <strong>Delivery Charge:</strong> {formatCurrency(inspectOrder.deliveryChargeBase)} + {formatCurrency(inspectOrder.deliveryChargeGst)} (18% GST) = {formatCurrency(inspectOrder.deliveryChargeTotal)}
                  </Typography>
                  <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#EA580C', mt: 0.5 }}>
                    <strong>Total GST Paid on Order:</strong> {formatCurrency(inspectOrder.totalGstPaid)}
                  </Typography>
                </Grid>
              </Grid>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setInspectOrder(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* ─── DIALOG: LAUNDRY RATE CARD (L-PRICE VS G-PRICE) ─── */}
      <Dialog open={rateCardDialogOpen} onClose={() => setRateCardDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Typography sx={{ fontWeight: 800 }}>Ashok Laundry Rate Card (L-Price vs App G-Price)</Typography>
            <Typography variant="caption" color="text.secondary">
              Loaded from Pricing-Nov2026.xlsx. You can adjust any L-Price below if vendor rates change.
            </Typography>
          </Box>
          <Button size="small" startIcon={<RestartAltIcon />} onClick={handleResetRateCard}>
            Reset to Default Sheet
          </Button>
        </DialogTitle>
        <DialogContent dividers>
          <TableContainer sx={{ maxHeight: 420 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Cloth Type</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: '#EA580C' }}>Ironing L-Price (₹)</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Ironing G-Price (₹)</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: '#EA580C' }}>Same Day L-Price (₹)</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Same Day G-Price (₹)</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: '#EA580C' }}>Dry Clean L-Price (₹)</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Dry Clean G-Price (₹)</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rateCard.map((row, idx) => (
                  <TableRow key={row.clothType} hover>
                    <TableCell sx={{ fontWeight: 700 }}>{row.clothType}</TableCell>
                    <TableCell align="right">
                      <TextField
                        size="small"
                        type="number"
                        value={row.ironingLPrice}
                        onChange={(e) => {
                          const next = [...rateCard];
                          next[idx] = { ...next[idx], ironingLPrice: Number(e.target.value) || 0 };
                          handleSaveRateCard(next);
                        }}
                        sx={{ width: 78 }}
                      />
                    </TableCell>
                    <TableCell align="right">{formatCurrency(row.ironingGPrice)}</TableCell>
                    <TableCell align="right">
                      <TextField
                        size="small"
                        type="number"
                        value={row.priorityLPrice}
                        onChange={(e) => {
                          const next = [...rateCard];
                          next[idx] = { ...next[idx], priorityLPrice: Number(e.target.value) || 0 };
                          handleSaveRateCard(next);
                        }}
                        sx={{ width: 78 }}
                      />
                    </TableCell>
                    <TableCell align="right">{formatCurrency(row.priorityGPrice)}</TableCell>
                    <TableCell align="right">
                      <TextField
                        size="small"
                        type="number"
                        value={row.dryCleanLPrice}
                        onChange={(e) => {
                          const next = [...rateCard];
                          next[idx] = { ...next[idx], dryCleanLPrice: Number(e.target.value) || 0 };
                          handleSaveRateCard(next);
                        }}
                        sx={{ width: 78 }}
                      />
                    </TableCell>
                    <TableCell align="right">{formatCurrency(row.dryCleanGPrice)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => setRateCardDialogOpen(false)}>Done</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ReportsPage;
