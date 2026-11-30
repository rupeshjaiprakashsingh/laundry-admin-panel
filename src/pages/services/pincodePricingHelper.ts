import type { Product, Service, ServicePrice } from '../../types';

const OFFICIAL_SHEET_RATES: Array<{
  clothType: string;
  ironingGPrice: number;
  priorityGPrice: number;
  dryCleanGPrice: number;
}> = [
  { clothType: 'Shirt', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 100 },
  { clothType: 'Pant', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 100 },
  { clothType: 'Top', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 100 },
  { clothType: 'Kurti', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 100 },
  { clothType: 'Kurta', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 100 },
  { clothType: 'Mens Kurta', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 100 },
  { clothType: 'Salwar', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 100 },
  { clothType: 'Dupatta', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 100 },
  { clothType: 'Blouse', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 80 },
  { clothType: 'T-Shirt', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 100 },
  { clothType: 'Shorts', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 100 },
  { clothType: 'Bermuda', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 100 },
  { clothType: 'Pillow Cover', ironingGPrice: 13, priorityGPrice: 18, dryCleanGPrice: 90 },
  { clothType: 'Saree', ironingGPrice: 60, priorityGPrice: 80, dryCleanGPrice: 310 },
  { clothType: 'Saree - Roll Press', ironingGPrice: 120, priorityGPrice: 130, dryCleanGPrice: 310 },
  { clothType: 'Coat - 3pc', ironingGPrice: 160, priorityGPrice: 180, dryCleanGPrice: 320 },
  { clothType: 'Coat - 1pc', ironingGPrice: 110, priorityGPrice: 140, dryCleanGPrice: 250 },
  { clothType: 'Suit / Blazer', ironingGPrice: 110, priorityGPrice: 140, dryCleanGPrice: 250 },
  { clothType: 'Sherwani -2pc', ironingGPrice: 90, priorityGPrice: 120, dryCleanGPrice: 250 },
  { clothType: 'Jacket', ironingGPrice: 50, priorityGPrice: 70, dryCleanGPrice: 170 },
  { clothType: 'Sweater', ironingGPrice: 40, priorityGPrice: 60, dryCleanGPrice: 150 },
  { clothType: 'Dhoti', ironingGPrice: 50, priorityGPrice: 70, dryCleanGPrice: 100 },
  { clothType: 'Anarkali', ironingGPrice: 50, priorityGPrice: 60, dryCleanGPrice: 400 },
  { clothType: 'Bed Sheet', ironingGPrice: 50, priorityGPrice: 60, dryCleanGPrice: 180 },
  { clothType: 'Bedsheet', ironingGPrice: 50, priorityGPrice: 60, dryCleanGPrice: 180 },
  { clothType: 'Ghaghra', ironingGPrice: 60, priorityGPrice: 80, dryCleanGPrice: 220 },
  { clothType: 'Ghaghra Choli', ironingGPrice: 90, priorityGPrice: 110, dryCleanGPrice: 300 },
  { clothType: 'Gown', ironingGPrice: 50, priorityGPrice: 70, dryCleanGPrice: 300 },
  { clothType: 'Steam Press', ironingGPrice: 40, priorityGPrice: 60, dryCleanGPrice: 100 },
  { clothType: 'Curtain -Small', ironingGPrice: 60, priorityGPrice: 70, dryCleanGPrice: 380 },
  { clothType: 'Curtain -Big', ironingGPrice: 100, priorityGPrice: 120, dryCleanGPrice: 380 },
  { clothType: 'Curtain', ironingGPrice: 100, priorityGPrice: 120, dryCleanGPrice: 380 },
  { clothType: 'Shoe', ironingGPrice: 100, priorityGPrice: 120, dryCleanGPrice: 480 },
];

export interface PincodeGroupSummary {
  pincode: string;
  rulesCount: number;
  serviceIds: number[];
  serviceNames: string[];
  productIds: number[];
  productsCount: number;
  estimatedPercentageVsDefault: number;
  isDefault: boolean;
}

export interface BulkPricePreviewRow {
  key: string;
  serviceId: number;
  serviceName: string;
  productId: number;
  productName: string;
  productEmoji: string;
  basePrice: number;
  diffAmount: number;
  newPrice: number;
  isBaseOverridden?: boolean;
  isNewPriceOverridden?: boolean;
}

/**
 * Pure helper: calculates adjusted price after applying a positive (+) or negative (-) percentage.
 */
export function calculateAdjustedPrice(basePrice: number, percentageChange: number): number {
  const safeBase = Number(basePrice) > 0 ? Number(basePrice) : 15;
  const pct = Number(percentageChange) || 0;
  const raw = safeBase * (1 + pct / 100);
  const rounded = Math.round(raw * 100) / 100;
  return Math.max(1, rounded);
}

function normalizeClothKey(name: string): string {
  return (name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Resolves the official App Cost (G-Price) from Pricing-Nov2026.xlsx for a service + cloth type.
 */
export function getOfficialSheetDefaultPrice(
  serviceName: string,
  serviceType: string,
  productName: string,
  fallbackServicePrice = 15,
): number {
  const sName = (serviceName || '').toLowerCase();
  const sType = (serviceType || '').toLowerCase();
  const isDryClean = sName.includes('dry') || sType.includes('dry') || sName === 'dc' || sType === 'dc';
  const isPriority = sName.includes('priority') || sType.includes('priority') || sName.includes('same day') || sType.includes('same day');
  const category = isDryClean ? 'DRY_CLEAN' : isPriority ? 'PRIORITY' : 'IRON';
  const cleanName = (productName || '').trim();
  const normTarget = normalizeClothKey(cleanName);

  let entry = OFFICIAL_SHEET_RATES.find((r) => normalizeClothKey(r.clothType) === normTarget);
  if (!entry) {
    const lower = cleanName.toLowerCase();
    if (lower.includes('roll press')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Saree - Roll Press');
    } else if (lower.includes('3pc') || lower.includes('3 piece') || lower.includes('3-piece')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Coat - 3pc');
    } else if (lower.includes('1pc') || lower.includes('1 piece') || lower.includes('1-piece') || lower.includes('blazer') || lower.includes('coat')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Coat - 1pc');
    } else if (lower.includes('ghaghra') && lower.includes('choli')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Ghaghra Choli');
    } else if (lower.includes('ghaghra') || lower.includes('lehenga')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Ghaghra');
    } else if (lower.includes('curtain') && lower.includes('small')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Curtain -Small');
    } else if (lower.includes('curtain')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Curtain -Big');
    } else if (lower.includes('t-shirt') || lower.includes('tshirt') || lower.includes('tee')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'T-Shirt');
    } else if (lower.includes('shirt')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Shirt');
    } else if (lower.includes('pant') || lower.includes('trouser') || lower.includes('jeans')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Pant');
    } else if (lower.includes('saree') || lower.includes('sari')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Saree');
    } else if (lower.includes('kurta') || lower.includes('kurti')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Kurti');
    } else if (lower.includes('bed') && lower.includes('sheet')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Bed Sheet');
    } else if (lower.includes('pillow')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Pillow Cover');
    } else if (lower.includes('sherwani')) {
      entry = OFFICIAL_SHEET_RATES.find((r) => r.clothType === 'Sherwani -2pc');
    }
  }

  if (entry) {
    if (category === 'DRY_CLEAN') return entry.dryCleanGPrice;
    if (category === 'PRIORITY') return entry.priorityGPrice;
    return entry.ironingGPrice;
  }

  return Number(fallbackServicePrice) > 0 ? Number(fallbackServicePrice) : 15;
}

/**
 * Groups all service prices by pincode and computes each pincode's service count, product count,
 * and estimated percentage adjustment relative to DEFAULT prices.
 */
export function buildPincodeSummaryList(prices: ServicePrice[]): PincodeGroupSummary[] {
  const defaultPriceMap = new Map<string, number>();
  for (const r of prices) {
    const pin = (r.pincode || 'DEFAULT').trim().toUpperCase();
    if (pin === 'DEFAULT') {
      defaultPriceMap.set(`${r.serviceId}_${r.productId}`, Number(r.price) || 0);
    }
  }

  const groups = new Map<
    string,
    {
      rulesCount: number;
      serviceIds: Set<number>;
      serviceNames: Set<string>;
      productIds: Set<number>;
      pctSum: number;
      pctCount: number;
    }
  >();

  for (const r of prices) {
    const pin = (r.pincode || 'DEFAULT').trim().toUpperCase() || 'DEFAULT';
    let g = groups.get(pin);
    if (!g) {
      g = {
        rulesCount: 0,
        serviceIds: new Set(),
        serviceNames: new Set(),
        productIds: new Set(),
        pctSum: 0,
        pctCount: 0,
      };
      groups.set(pin, g);
    }
    g.rulesCount++;
    g.serviceIds.add(Number(r.serviceId));
    if (r.service?.serviceName) {
      g.serviceNames.add(r.service.serviceName);
    }
    g.productIds.add(Number(r.productId));

    if (pin !== 'DEFAULT') {
      const defPrice = defaultPriceMap.get(`${r.serviceId}_${r.productId}`);
      if (defPrice && defPrice > 0) {
        const pct = ((Number(r.price) - defPrice) / defPrice) * 100;
        g.pctSum += pct;
        g.pctCount++;
      }
    }
  }

  const summaries: PincodeGroupSummary[] = [];
  for (const [pincode, g] of groups.entries()) {
    const avgPct = g.pctCount > 0 ? Math.round((g.pctSum / g.pctCount) * 10) / 10 : 0;
    summaries.push({
      pincode,
      rulesCount: g.rulesCount,
      serviceIds: Array.from(g.serviceIds),
      serviceNames: Array.from(g.serviceNames),
      productIds: Array.from(g.productIds),
      productsCount: g.productIds.size,
      estimatedPercentageVsDefault: pincode === 'DEFAULT' ? 0 : avgPct,
      isDefault: pincode === 'DEFAULT',
    });
  }

  return summaries.sort((a, b) => {
    if (a.isDefault) return -1;
    if (b.isDefault) return 1;
    return a.pincode.localeCompare(b.pincode);
  });
}

/**
 * Generates live before/after calculation preview rows for selected Services & Products,
 * supporting inline per-row Default Price overrides (customBasePrices) and New Price overrides (customNewPrices).
 */
export function buildBulkPreviewRows(
  services: Service[],
  products: Product[],
  prices: ServicePrice[],
  selectedServiceIds: number[],
  selectedProductIds: number[],
  percentageChange: number,
  customBasePrices: Record<string, number> = {},
  customNewPrices: Record<string, number> = {},
): BulkPricePreviewRow[] {
  const defaultPriceMap = new Map<string, number>();
  const fallbackComboPriceMap = new Map<string, number>();

  for (const r of prices) {
    const pin = (r.pincode || 'DEFAULT').trim().toUpperCase();
    const key = `${r.serviceId}_${r.productId}`;
    const priceNum = Number(r.price) || 0;
    if (pin === 'DEFAULT' && priceNum > 0) {
      defaultPriceMap.set(key, priceNum);
    } else if (priceNum > 0 && !fallbackComboPriceMap.has(key)) {
      fallbackComboPriceMap.set(key, priceNum);
    }
  }

  const sSet = new Set(selectedServiceIds.map(Number));
  const pSet = new Set(selectedProductIds.map(Number));

  const targetServices = services.filter((s) => sSet.has(Number(s.id)));
  const targetProducts = products.filter((p) => pSet.has(Number(p.id)));

  const rows: BulkPricePreviewRow[] = [];
  for (const s of targetServices) {
    for (const p of targetProducts) {
      const key = `${s.id}_${p.id}`;
      const isBaseOverridden =
        customBasePrices[key] !== undefined && Number(customBasePrices[key]) > 0;
      const basePrice = isBaseOverridden
        ? Number(customBasePrices[key])
        : (defaultPriceMap.get(key) ??
           fallbackComboPriceMap.get(key) ??
           (Number(s.price) > 0 ? Number(s.price) : 15));

      const isNewPriceOverridden =
        customNewPrices[key] !== undefined && Number(customNewPrices[key]) > 0;
      const newPrice = isNewPriceOverridden
        ? Math.round(Number(customNewPrices[key]) * 100) / 100
        : calculateAdjustedPrice(basePrice, percentageChange);

      const diffAmount = Math.round((newPrice - basePrice) * 100) / 100;
      rows.push({
        key,
        serviceId: s.id,
        serviceName: s.serviceName,
        productId: p.id,
        productName: p.name,
        productEmoji: '',
        basePrice,
        diffAmount,
        newPrice,
        isBaseOverridden,
        isNewPriceOverridden,
      });
    }
  }
  return rows;
}
