import type { Order } from '../../types';

export interface LaundryCostRateCardEntry {
  clothType: string;
  ironingLPrice: number;
  ironingGPrice: number;
  priorityLPrice: number;
  priorityGPrice: number;
  dryCleanLPrice: number;
  dryCleanGPrice: number;
}

/**
 * Official Ashok Laundry (L-Price) vs App Cost (G-Price) Rate Card from Pricing-Nov2026.xlsx
 */
export const DEFAULT_LAUNDRY_RATE_CARD: LaundryCostRateCardEntry[] = [
  { clothType: 'Shirt', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Pant', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Top', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Kurti', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Kurta', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Mens Kurta', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Salwar', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Dupatta', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Blouse', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 50, dryCleanGPrice: 80 },
  { clothType: 'T-Shirt', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Shorts', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Bermuda', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Pillow Cover', ironingLPrice: 10, ironingGPrice: 13, priorityLPrice: 12, priorityGPrice: 18, dryCleanLPrice: 80, dryCleanGPrice: 90 },
  { clothType: 'Saree', ironingLPrice: 50, ironingGPrice: 60, priorityLPrice: 60, priorityGPrice: 80, dryCleanLPrice: 280, dryCleanGPrice: 310 },
  { clothType: 'Saree - Roll Press', ironingLPrice: 80, ironingGPrice: 120, priorityLPrice: 90, priorityGPrice: 130, dryCleanLPrice: 280, dryCleanGPrice: 310 },
  { clothType: 'Coat - 3pc', ironingLPrice: 150, ironingGPrice: 160, priorityLPrice: 160, priorityGPrice: 180, dryCleanLPrice: 260, dryCleanGPrice: 320 },
  { clothType: 'Coat - 1pc', ironingLPrice: 100, ironingGPrice: 110, priorityLPrice: 120, priorityGPrice: 140, dryCleanLPrice: 200, dryCleanGPrice: 250 },
  { clothType: 'Suit / Blazer', ironingLPrice: 100, ironingGPrice: 110, priorityLPrice: 120, priorityGPrice: 140, dryCleanLPrice: 200, dryCleanGPrice: 250 },
  { clothType: 'Sherwani -2pc', ironingLPrice: 80, ironingGPrice: 90, priorityLPrice: 100, priorityGPrice: 120, dryCleanLPrice: 200, dryCleanGPrice: 250 },
  { clothType: 'Jacket', ironingLPrice: 40, ironingGPrice: 50, priorityLPrice: 50, priorityGPrice: 70, dryCleanLPrice: 150, dryCleanGPrice: 170 },
  { clothType: 'Sweater', ironingLPrice: 30, ironingGPrice: 40, priorityLPrice: 40, priorityGPrice: 60, dryCleanLPrice: 120, dryCleanGPrice: 150 },
  { clothType: 'Dhoti', ironingLPrice: 40, ironingGPrice: 50, priorityLPrice: 50, priorityGPrice: 70, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Anarkali', ironingLPrice: 30, ironingGPrice: 50, priorityLPrice: 40, priorityGPrice: 60, dryCleanLPrice: 300, dryCleanGPrice: 400 },
  { clothType: 'Bed Sheet', ironingLPrice: 30, ironingGPrice: 50, priorityLPrice: 40, priorityGPrice: 60, dryCleanLPrice: 150, dryCleanGPrice: 180 },
  { clothType: 'Bedsheet', ironingLPrice: 30, ironingGPrice: 50, priorityLPrice: 40, priorityGPrice: 60, dryCleanLPrice: 150, dryCleanGPrice: 180 },
  { clothType: 'Ghaghra', ironingLPrice: 50, ironingGPrice: 60, priorityLPrice: 60, priorityGPrice: 80, dryCleanLPrice: 180, dryCleanGPrice: 220 },
  { clothType: 'Ghaghra Choli', ironingLPrice: 80, ironingGPrice: 90, priorityLPrice: 90, priorityGPrice: 110, dryCleanLPrice: 240, dryCleanGPrice: 300 },
  { clothType: 'Gown', ironingLPrice: 40, ironingGPrice: 50, priorityLPrice: 50, priorityGPrice: 70, dryCleanLPrice: 240, dryCleanGPrice: 300 },
  { clothType: 'Steam Press', ironingLPrice: 30, ironingGPrice: 40, priorityLPrice: 40, priorityGPrice: 60, dryCleanLPrice: 80, dryCleanGPrice: 100 },
  { clothType: 'Curtain -Small', ironingLPrice: 50, ironingGPrice: 60, priorityLPrice: 60, priorityGPrice: 70, dryCleanLPrice: 300, dryCleanGPrice: 380 },
  { clothType: 'Curtain -Big', ironingLPrice: 90, ironingGPrice: 100, priorityLPrice: 100, priorityGPrice: 120, dryCleanLPrice: 300, dryCleanGPrice: 380 },
  { clothType: 'Curtain', ironingLPrice: 90, ironingGPrice: 100, priorityLPrice: 100, priorityGPrice: 120, dryCleanLPrice: 300, dryCleanGPrice: 380 },
  { clothType: 'Shoe', ironingLPrice: 80, ironingGPrice: 100, priorityLPrice: 90, priorityGPrice: 120, dryCleanLPrice: 380, dryCleanGPrice: 480 },
];

export type ServiceCategoryType = 'IRON' | 'PRIORITY' | 'DRY_CLEAN';

export function detectServiceCategory(
  serviceName?: string,
  serviceType?: string,
  clothType?: string,
  unitPrice?: number,
  orderNotes?: string,
): ServiceCategoryType {
  const sName = (serviceName || '').toLowerCase();
  const sType = (serviceType || '').toLowerCase();
  const cType = (clothType || '').toLowerCase();
  const notes = (orderNotes || '').toLowerCase();

  if (
    sName.includes('dry') ||
    sType.includes('dry') ||
    sName === 'dc' ||
    sType === 'dc' ||
    cType.includes('dry clean') ||
    cType.startsWith('dc ')
  ) {
    return 'DRY_CLEAN';
  }

  // If unitPrice for standard everyday cloth (Shirt/Pant/Top/Saree) is at dry-clean price level (>= 75 for Shirt/Pant or >= 250 for Saree)
  if (
    unitPrice &&
    unitPrice >= 75 &&
    (cType.includes('shirt') ||
      cType.includes('pant') ||
      cType.includes('top') ||
      cType.includes('kurti') ||
      cType.includes('kurta') ||
      cType.includes('salwar') ||
      cType.includes('dupatta') ||
      cType.includes('blouse') ||
      cType.includes('saree') ||
      cType.includes('anarkali') ||
      cType.includes('shoe') ||
      cType.includes('curtain'))
  ) {
    // Check that it's not Coat/Sherwani/Roll Press standard ironing
    if (!cType.includes('coat') && !cType.includes('suit') && !cType.includes('sherwani') && !cType.includes('roll')) {
      if (cType.includes('saree') && unitPrice >= 200) return 'DRY_CLEAN';
      if (!cType.includes('saree') && !cType.includes('curtain') && unitPrice >= 75) return 'DRY_CLEAN';
      if (cType.includes('curtain') && unitPrice >= 200) return 'DRY_CLEAN';
    }
  }

  if (
    sName.includes('priority') ||
    sType.includes('priority') ||
    sName.includes('same day') ||
    sType.includes('same day') ||
    notes.includes('priority')
  ) {
    return 'PRIORITY';
  }

  return 'IRON';
}

function normalizeClothKey(name: string): string {
  return (name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Resolves the Laundry Cost (L-Price) per piece for a given cloth type and service category.
 */
export function resolveLaundryUnitCost(
  clothType: string,
  category: ServiceCategoryType,
  customerUnitPrice: number,
  rateCard: LaundryCostRateCardEntry[] = DEFAULT_LAUNDRY_RATE_CARD,
): number {
  const cleanName = (clothType || '').trim();
  const normTarget = normalizeClothKey(cleanName);

  // 1. Exact normalized match
  let entry = rateCard.find((r) => normalizeClothKey(r.clothType) === normTarget);

  // 2. Specific keyword match
  if (!entry) {
    const lower = cleanName.toLowerCase();
    if (lower.includes('roll press')) {
      entry = rateCard.find((r) => r.clothType === 'Saree - Roll Press');
    } else if (lower.includes('3pc') || lower.includes('3 piece') || lower.includes('3-piece')) {
      entry = rateCard.find((r) => r.clothType === 'Coat - 3pc');
    } else if (lower.includes('1pc') || lower.includes('1 piece') || lower.includes('1-piece') || lower.includes('blazer') || lower.includes('coat')) {
      entry = rateCard.find((r) => r.clothType === 'Coat - 1pc');
    } else if (lower.includes('ghaghra') && lower.includes('choli')) {
      entry = rateCard.find((r) => r.clothType === 'Ghaghra Choli');
    } else if (lower.includes('ghaghra') || lower.includes('lehenga')) {
      entry = rateCard.find((r) => r.clothType === 'Ghaghra');
    } else if (lower.includes('curtain') && lower.includes('small')) {
      entry = rateCard.find((r) => r.clothType === 'Curtain -Small');
    } else if (lower.includes('curtain')) {
      entry = rateCard.find((r) => r.clothType === 'Curtain -Big');
    } else if (lower.includes('t-shirt') || lower.includes('tshirt') || lower.includes('tee')) {
      entry = rateCard.find((r) => r.clothType === 'T-Shirt');
    } else if (lower.includes('shirt')) {
      entry = rateCard.find((r) => r.clothType === 'Shirt');
    } else if (lower.includes('pant') || lower.includes('trouser') || lower.includes('jeans')) {
      entry = rateCard.find((r) => r.clothType === 'Pant');
    } else if (lower.includes('saree') || lower.includes('sari')) {
      entry = rateCard.find((r) => r.clothType === 'Saree');
    } else if (lower.includes('kurta') || lower.includes('kurti')) {
      entry = rateCard.find((r) => r.clothType === 'Kurti');
    } else if (lower.includes('bed') && lower.includes('sheet')) {
      entry = rateCard.find((r) => r.clothType === 'Bed Sheet');
    } else if (lower.includes('pillow')) {
      entry = rateCard.find((r) => r.clothType === 'Pillow Cover');
    } else if (lower.includes('sherwani')) {
      entry = rateCard.find((r) => r.clothType === 'Sherwani -2pc');
    } else {
      entry = rateCard.find(
        (r) =>
          normTarget.includes(normalizeClothKey(r.clothType)) ||
          normalizeClothKey(r.clothType).includes(normTarget),
      );
    }
  }

  if (entry) {
    if (category === 'DRY_CLEAN') return entry.dryCleanLPrice;
    if (category === 'PRIORITY') return entry.priorityLPrice;
    return entry.ironingLPrice;
  }

  // Safe fallback if custom/unlisted cloth type
  const gPrice = Number(customerUnitPrice) || 0;
  if (gPrice <= 0) return 0;
  if (category === 'DRY_CLEAN') return Math.max(0, Math.round(gPrice * 0.8));
  if (category === 'PRIORITY') return Math.max(0, gPrice - 6);
  return Math.max(0, gPrice - 3);
}

export interface OrderItemFinancialBreakdown {
  itemId: number;
  clothType: string;
  serviceName: string;
  category: ServiceCategoryType;
  quantity: number;
  gUnitPrice: number;
  gTotalPrice: number;
  lUnitPrice: number;
  lTotalPrice: number;
  itemProfit: number;
}

export interface OrderFinancialBreakdown {
  orderId: number;
  orderNumber: string;
  orderDate: string;
  customerName: string;
  customerCode: string;
  customerMobile: string;
  laundryShopId?: number;
  laundryShopName: string;
  orderStatus: string;
  paymentStatus: string;
  totalClothes: number;
  items: OrderItemFinancialBreakdown[];
  // Cloth revenue & laundry payout
  gPriceSubtotal: number;
  laundryPayable: number;
  grossClothDiff: number;
  discountAmount: number;
  netClothProfit: number; // GrossClothDiff - Discount (matches user's "Profit" column in Excel)
  // Fees & GST breakdown
  platformFeeBase: number;
  platformFeeGst: number;
  platformFeeTotal: number;
  deliveryChargeBase: number;
  deliveryChargeGst: number;
  deliveryChargeTotal: number;
  platformAndDeliveryGst: number;
  additionalOrderGst: number;
  totalGstPaid: number;
  // Grand totals
  netAmountCollected: number;
  totalGrivanaProfitWithFeesExclGst: number;
}

export interface AggregateFinancialSummary {
  totalOrders: number;
  totalClothes: number;
  totalCustomerRevenue: number;
  totalGPriceSubtotal: number;
  totalLaundryPayable: number;
  totalGrossClothDiff: number;
  totalDiscounts: number;
  totalNetClothProfit: number;
  totalPlatformFeeBase: number;
  totalPlatformFeeGst: number;
  totalPlatformFeeWithGst: number;
  totalDeliveryChargeBase: number;
  totalDeliveryChargeGst: number;
  totalDeliveryChargeWithGst: number;
  totalPlatformAndDeliveryGst: number;
  totalAdditionalOrderGst: number;
  totalGstPaid: number;
  totalGrivanaProfitWithFeesExclGst: number;
  shopWiseSummary: Array<{
    shopName: string;
    orderCount: number;
    clothesCount: number;
    gPriceSubtotal: number;
    laundryPayable: number;
    grossClothDiff: number;
    discounts: number;
    netClothProfit: number;
  }>;
}

/**
 * Computes full financial, laundry payout, profit, and GST breakdown for a single order.
 */
export function calculateOrderFinancialBreakdown(
  order: Order,
  rateCard: LaundryCostRateCardEntry[] = DEFAULT_LAUNDRY_RATE_CARD,
): OrderFinancialBreakdown {
  const rawItems = order.orderItems || [];
  const items: OrderItemFinancialBreakdown[] = rawItems.map((item, idx) => {
    const serviceName = item.service?.serviceName || item.service?.serviceType || 'Ironing';
    const category = detectServiceCategory(
      item.service?.serviceName,
      item.service?.serviceType,
      item.clothType,
      item.unitPrice,
      order.notes,
    );
    const quantity = Number(item.quantity) || 0;
    const gUnitPrice = Number(item.unitPrice) || 0;
    const gTotalPrice = parseFloat((Number(item.totalPrice) || gUnitPrice * quantity).toFixed(2));
    const lUnitPrice = resolveLaundryUnitCost(item.clothType, category, gUnitPrice, rateCard);
    const lTotalPrice = parseFloat((lUnitPrice * quantity).toFixed(2));
    const itemProfit = parseFloat((gTotalPrice - lTotalPrice).toFixed(2));

    return {
      itemId: item.id || idx + 1,
      clothType: item.clothType,
      serviceName: category === 'DRY_CLEAN' ? 'DC' : category === 'PRIORITY' ? 'Same Day / Priority' : serviceName,
      category,
      quantity,
      gUnitPrice,
      gTotalPrice,
      lUnitPrice,
      lTotalPrice,
      itemProfit,
    };
  });

  const totalClothes = items.reduce((sum, i) => sum + i.quantity, 0);
  const computedGSubtotal = items.reduce((sum, i) => sum + i.gTotalPrice, 0);
  const gPriceSubtotal = parseFloat(
    (computedGSubtotal > 0 ? computedGSubtotal : Number(order.totalAmount) || 0).toFixed(2),
  );
  const laundryPayable = parseFloat(items.reduce((sum, i) => sum + i.lTotalPrice, 0).toFixed(2));
  const grossClothDiff = parseFloat((gPriceSubtotal - laundryPayable).toFixed(2));
  const discountAmount = parseFloat((Number(order.discountAmount) || 0).toFixed(2));
  const netClothProfit = parseFloat((grossClothDiff - discountAmount).toFixed(2));

  // Platform Fee is ₹5.00 + 18% GST (₹0.90) = ₹5.90
  const platformFeeBase = 5.0;
  const platformFeeGst = 0.9;
  const platformFeeTotal = 5.9;

  // Determine whether delivery charge (₹30 + ₹5.40 GST) applied to this order
  const explicitDelivery = (order as any).deliveryCharge;
  const isPriorityOrder =
    items.some((i) => i.category === 'PRIORITY') ||
    Boolean(order.notes && order.notes.toLowerCase().includes('priority'));
  const recordedTax = Number(order.taxAmount) || 0;

  let deliveryChargeBase = 0;
  if (typeof explicitDelivery === 'number') {
    deliveryChargeBase = explicitDelivery;
  } else if (recordedTax >= 5.5) {
    deliveryChargeBase = 30.0;
  } else if (order.notes && order.notes.includes('Delivery: Paid')) {
    deliveryChargeBase = 30.0;
  } else if (order.notes && order.notes.includes('Delivery: Free')) {
    deliveryChargeBase = 0.0;
  } else if (isPriorityOrder || (totalClothes > 0 && totalClothes < 10 && gPriceSubtotal <= 300)) {
    deliveryChargeBase = 30.0;
  }

  const deliveryChargeGst = deliveryChargeBase > 0 ? parseFloat((deliveryChargeBase * 0.18).toFixed(2)) : 0.0;
  const deliveryChargeTotal = parseFloat((deliveryChargeBase + deliveryChargeGst).toFixed(2));

  const platformAndDeliveryGst = parseFloat((platformFeeGst + deliveryChargeGst).toFixed(2));
  const additionalOrderGst =
    recordedTax > platformAndDeliveryGst
      ? parseFloat((recordedTax - platformAndDeliveryGst).toFixed(2))
      : 0.0;
  const totalGstPaid = parseFloat((platformAndDeliveryGst + additionalOrderGst).toFixed(2));

  const netAmountCollected = parseFloat((Number(order.netAmount) || 0).toFixed(2));
  const totalGrivanaProfitWithFeesExclGst = parseFloat(
    (netClothProfit + platformFeeBase + deliveryChargeBase).toFixed(2),
  );

  const customerName = order.customer
    ? `${order.customer.firstName || ''} ${order.customer.lastName || ''}`.trim()
    : `Customer #${order.customerId}`;

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    orderDate: order.createdDate,
    customerName: customerName || '—',
    customerCode: order.customer?.customerCode || '—',
    customerMobile: order.customer?.mobileNumber || '—',
    laundryShopId: order.laundryShopId,
    laundryShopName: order.laundryShop?.shopName || 'Ashok Laundry (Default)',
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    totalClothes,
    items,
    gPriceSubtotal,
    laundryPayable,
    grossClothDiff,
    discountAmount,
    netClothProfit,
    platformFeeBase,
    platformFeeGst,
    platformFeeTotal,
    deliveryChargeBase,
    deliveryChargeGst,
    deliveryChargeTotal,
    platformAndDeliveryGst,
    additionalOrderGst,
    totalGstPaid,
    netAmountCollected,
    totalGrivanaProfitWithFeesExclGst,
  };
}

/**
 * Aggregates financial breakdowns across a list of orders (excluding Cancelled orders by default).
 */
export function buildAggregateFinancialSummary(
  orders: Order[],
  rateCard: LaundryCostRateCardEntry[] = DEFAULT_LAUNDRY_RATE_CARD,
  includeCancelled = false,
): { rows: OrderFinancialBreakdown[]; summary: AggregateFinancialSummary } {
  const activeOrders = includeCancelled
    ? orders
    : orders.filter((o) => o.orderStatus !== 'Cancelled');

  const rows = activeOrders.map((o) => calculateOrderFinancialBreakdown(o, rateCard));

  const shopMap = new Map<
    string,
    {
      shopName: string;
      orderCount: number;
      clothesCount: number;
      gPriceSubtotal: number;
      laundryPayable: number;
      grossClothDiff: number;
      discounts: number;
      netClothProfit: number;
    }
  >();

  let totalClothes = 0;
  let totalCustomerRevenue = 0;
  let totalGPriceSubtotal = 0;
  let totalLaundryPayable = 0;
  let totalGrossClothDiff = 0;
  let totalDiscounts = 0;
  let totalNetClothProfit = 0;
  let totalPlatformFeeBase = 0;
  let totalPlatformFeeGst = 0;
  let totalPlatformFeeWithGst = 0;
  let totalDeliveryChargeBase = 0;
  let totalDeliveryChargeGst = 0;
  let totalDeliveryChargeWithGst = 0;
  let totalPlatformAndDeliveryGst = 0;
  let totalAdditionalOrderGst = 0;
  let totalGstPaid = 0;
  let totalGrivanaProfitWithFeesExclGst = 0;

  for (const r of rows) {
    totalClothes += r.totalClothes;
    totalCustomerRevenue += r.netAmountCollected;
    totalGPriceSubtotal += r.gPriceSubtotal;
    totalLaundryPayable += r.laundryPayable;
    totalGrossClothDiff += r.grossClothDiff;
    totalDiscounts += r.discountAmount;
    totalNetClothProfit += r.netClothProfit;
    totalPlatformFeeBase += r.platformFeeBase;
    totalPlatformFeeGst += r.platformFeeGst;
    totalPlatformFeeWithGst += r.platformFeeTotal;
    totalDeliveryChargeBase += r.deliveryChargeBase;
    totalDeliveryChargeGst += r.deliveryChargeGst;
    totalDeliveryChargeWithGst += r.deliveryChargeTotal;
    totalPlatformAndDeliveryGst += r.platformAndDeliveryGst;
    totalAdditionalOrderGst += r.additionalOrderGst;
    totalGstPaid += r.totalGstPaid;
    totalGrivanaProfitWithFeesExclGst += r.totalGrivanaProfitWithFeesExclGst;

    const existingShop = shopMap.get(r.laundryShopName) || {
      shopName: r.laundryShopName,
      orderCount: 0,
      clothesCount: 0,
      gPriceSubtotal: 0,
      laundryPayable: 0,
      grossClothDiff: 0,
      discounts: 0,
      netClothProfit: 0,
    };
    existingShop.orderCount += 1;
    existingShop.clothesCount += r.totalClothes;
    existingShop.gPriceSubtotal = parseFloat((existingShop.gPriceSubtotal + r.gPriceSubtotal).toFixed(2));
    existingShop.laundryPayable = parseFloat((existingShop.laundryPayable + r.laundryPayable).toFixed(2));
    existingShop.grossClothDiff = parseFloat((existingShop.grossClothDiff + r.grossClothDiff).toFixed(2));
    existingShop.discounts = parseFloat((existingShop.discounts + r.discountAmount).toFixed(2));
    existingShop.netClothProfit = parseFloat((existingShop.netClothProfit + r.netClothProfit).toFixed(2));
    shopMap.set(r.laundryShopName, existingShop);
  }

  return {
    rows,
    summary: {
      totalOrders: rows.length,
      totalClothes,
      totalCustomerRevenue: parseFloat(totalCustomerRevenue.toFixed(2)),
      totalGPriceSubtotal: parseFloat(totalGPriceSubtotal.toFixed(2)),
      totalLaundryPayable: parseFloat(totalLaundryPayable.toFixed(2)),
      totalGrossClothDiff: parseFloat(totalGrossClothDiff.toFixed(2)),
      totalDiscounts: parseFloat(totalDiscounts.toFixed(2)),
      totalNetClothProfit: parseFloat(totalNetClothProfit.toFixed(2)),
      totalPlatformFeeBase: parseFloat(totalPlatformFeeBase.toFixed(2)),
      totalPlatformFeeGst: parseFloat(totalPlatformFeeGst.toFixed(2)),
      totalPlatformFeeWithGst: parseFloat(totalPlatformFeeWithGst.toFixed(2)),
      totalDeliveryChargeBase: parseFloat(totalDeliveryChargeBase.toFixed(2)),
      totalDeliveryChargeGst: parseFloat(totalDeliveryChargeGst.toFixed(2)),
      totalDeliveryChargeWithGst: parseFloat(totalDeliveryChargeWithGst.toFixed(2)),
      totalPlatformAndDeliveryGst: parseFloat(totalPlatformAndDeliveryGst.toFixed(2)),
      totalAdditionalOrderGst: parseFloat(totalAdditionalOrderGst.toFixed(2)),
      totalGstPaid: parseFloat(totalGstPaid.toFixed(2)),
      totalGrivanaProfitWithFeesExclGst: parseFloat(totalGrivanaProfitWithFeesExclGst.toFixed(2)),
      shopWiseSummary: Array.from(shopMap.values()),
    },
  };
}

/**
 * Deduplicates pending deliveries from orders using the exact same logic across DashboardPage and DeliveriesPage:
 * - Excludes orders whose orderStatus is already 'Delivered' or 'Cancelled'
 * - Takes only the latest delivery record (highest id) per order
 * - Counts orders where the latest delivery record has deliveryStatus in ['Pending', 'OutForDelivery']
 */
export function countPendingDeliveriesFromOrders(orders: Order[]): number {
  if (!Array.isArray(orders)) return 0;
  let count = 0;
  for (const o of orders) {
    if (!o || o.orderStatus === 'Delivered' || o.orderStatus === 'Cancelled') continue;
    if (!Array.isArray(o.deliveries) || o.deliveries.length === 0) continue;
    const sorted = [...o.deliveries].sort((a, b) => (b.id || 0) - (a.id || 0));
    const latest = sorted[0];
    if (latest && (latest.deliveryStatus === 'Pending' || latest.deliveryStatus === 'OutForDelivery')) {
      count += 1;
    }
  }
  return count;
}
