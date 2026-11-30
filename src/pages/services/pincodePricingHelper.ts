import type { Product, Service, ServicePrice } from '../../types';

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
