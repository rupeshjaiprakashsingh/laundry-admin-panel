export interface SlotOverrideEntry {
  markFull: boolean;
  reservedCount: number;
}

export interface SlotBookingOverridesConfig {
  defaultSlotOverrides: Record<string, SlotOverrideEntry>;
  dateOverrides: Record<string, Record<string, SlotOverrideEntry>>;
}

export interface HomeLivePromoConfig {
  enabled: boolean;
  badgeText: string;
  headline: string;
  subtext: string;
  ctaText: string;
  activeCustomersBase: number;
  ordersTodayBase: number;
  showLiveStats: boolean;
}

export const DEFAULT_HOME_LIVE_PROMO: HomeLivePromoConfig = {
  enabled: true,
  badgeText: 'LIVE · SLOTS FILLING FAST',
  headline: 'Today’s pickup slots are filling up fast!',
  subtext: 'Flat ₹50 OFF on 1st Order · FREE Delivery above ₹109',
  ctaText: 'Book Pickup Now →',
  activeCustomersBase: 0,
  ordersTodayBase: 0,
  showLiveStats: true,
};

export function parseSlotOverrides(raw?: string | null): SlotBookingOverridesConfig {
  const empty: SlotBookingOverridesConfig = { defaultSlotOverrides: {}, dateOverrides: {} };
  if (!raw) return empty;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    return {
      defaultSlotOverrides:
        parsed.defaultSlotOverrides && typeof parsed.defaultSlotOverrides === 'object'
          ? parsed.defaultSlotOverrides
          : {},
      dateOverrides:
        parsed.dateOverrides && typeof parsed.dateOverrides === 'object'
          ? parsed.dateOverrides
          : {},
    };
  } catch {
    return empty;
  }
}

export function getSlotOverrideEntry(
  config: SlotBookingOverridesConfig,
  slotName: string,
  targetDate: string,
): SlotOverrideEntry {
  const cleanDate = (targetDate || '').trim();
  if (cleanDate && config.dateOverrides?.[cleanDate]?.[slotName]) {
    const e = config.dateOverrides[cleanDate][slotName];
    return {
      markFull: Boolean(e.markFull),
      reservedCount: Math.max(0, Math.floor(Number(e.reservedCount) || 0)),
    };
  }
  if (!cleanDate && config.defaultSlotOverrides?.[slotName]) {
    const e = config.defaultSlotOverrides[slotName];
    return {
      markFull: Boolean(e.markFull),
      reservedCount: Math.max(0, Math.floor(Number(e.reservedCount) || 0)),
    };
  }
  return { markFull: false, reservedCount: 0 };
}

export function setSlotOverrideEntry(
  config: SlotBookingOverridesConfig,
  slotName: string,
  targetDate: string,
  entry: SlotOverrideEntry,
): SlotBookingOverridesConfig {
  const cleanDate = (targetDate || '').trim();
  const normalized: SlotOverrideEntry = {
    markFull: Boolean(entry.markFull),
    reservedCount: Math.max(0, Math.floor(Number(entry.reservedCount) || 0)),
  };

  if (cleanDate) {
    const existingDay = { ...(config.dateOverrides?.[cleanDate] || {}) };
    if (!normalized.markFull && normalized.reservedCount === 0) {
      delete existingDay[slotName];
    } else {
      existingDay[slotName] = normalized;
    }
    const nextDateOverrides = { ...(config.dateOverrides || {}) };
    if (Object.keys(existingDay).length === 0) {
      delete nextDateOverrides[cleanDate];
    } else {
      nextDateOverrides[cleanDate] = existingDay;
    }
    return {
      defaultSlotOverrides: { ...(config.defaultSlotOverrides || {}) },
      dateOverrides: nextDateOverrides,
    };
  }

  const nextDefaults = { ...(config.defaultSlotOverrides || {}) };
  if (!normalized.markFull && normalized.reservedCount === 0) {
    delete nextDefaults[slotName];
  } else {
    nextDefaults[slotName] = normalized;
  }
  return {
    defaultSlotOverrides: nextDefaults,
    dateOverrides: { ...(config.dateOverrides || {}) },
  };
}

export function applyBulkSlotPreset(
  config: SlotBookingOverridesConfig,
  slots: Array<{ slotName: string; maxCapacity?: number }>,
  targetDate: string,
  mode: 'ALL_FULL' | 'RESET' | 'HIGH_DEMAND',
): SlotBookingOverridesConfig {
  let next = config;
  slots.forEach((s, idx) => {
    const cap = Math.max(1, Number(s.maxCapacity) || 20);
    if (mode === 'RESET') {
      next = setSlotOverrideEntry(next, s.slotName, targetDate, { markFull: false, reservedCount: 0 });
    } else if (mode === 'ALL_FULL') {
      next = setSlotOverrideEntry(next, s.slotName, targetDate, { markFull: true, reservedCount: cap });
    } else {
      // HIGH_DEMAND: mark first 2 slots full, keep remaining slots at 2-5 slots left
      if (idx < 2) {
        next = setSlotOverrideEntry(next, s.slotName, targetDate, { markFull: true, reservedCount: cap });
      } else {
        const left = Math.min(cap - 1, 2 + (idx % 4)); // 2, 3, 4, or 5 left
        next = setSlotOverrideEntry(next, s.slotName, targetDate, {
          markFull: false,
          reservedCount: Math.max(0, cap - left),
        });
      }
    }
  });
  return next;
}

export function parseHomeLivePromo(raw?: string | null): HomeLivePromoConfig {
  if (!raw) return { ...DEFAULT_HOME_LIVE_PROMO };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_HOME_LIVE_PROMO };
    return {
      enabled: parsed.enabled !== undefined ? Boolean(parsed.enabled) : DEFAULT_HOME_LIVE_PROMO.enabled,
      badgeText: String(parsed.badgeText || DEFAULT_HOME_LIVE_PROMO.badgeText),
      headline: String(parsed.headline || DEFAULT_HOME_LIVE_PROMO.headline),
      subtext: String(parsed.subtext || DEFAULT_HOME_LIVE_PROMO.subtext),
      ctaText: String(parsed.ctaText || DEFAULT_HOME_LIVE_PROMO.ctaText),
      activeCustomersBase: Math.max(0, Math.floor(Number(parsed.activeCustomersBase) || 0)),
      ordersTodayBase: Math.max(0, Math.floor(Number(parsed.ordersTodayBase) || 0)),
      showLiveStats:
        parsed.showLiveStats !== undefined ? Boolean(parsed.showLiveStats) : DEFAULT_HOME_LIVE_PROMO.showLiveStats,
    };
  } catch {
    return { ...DEFAULT_HOME_LIVE_PROMO };
  }
}
