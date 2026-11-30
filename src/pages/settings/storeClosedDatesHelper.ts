export interface StoreClosedDateEntry {
  date: string; // YYYY-MM-DD
  reason: string;
  isActive: boolean;
}

export function parseStoreClosedDates(rawJson?: string | null): StoreClosedDateEntry[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(item.date.trim()))
      .map((item) => ({
        date: item.date.trim().slice(0, 10),
        reason: typeof item.reason === 'string' && item.reason.trim() ? item.reason.trim() : 'Store Closed / Holiday',
        isActive: item.isActive !== false,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
}

export function addOrUpdateStoreClosedDate(
  entries: StoreClosedDateEntry[],
  date: string,
  reason: string,
  isActive = true,
): StoreClosedDateEntry[] {
  const cleanDate = (date || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    return entries;
  }
  const cleanReason = (reason || '').trim() || 'Store Closed / Holiday';
  const list = Array.isArray(entries) ? [...entries] : [];
  const idx = list.findIndex((item) => item.date === cleanDate);
  if (idx >= 0) {
    list[idx] = { date: cleanDate, reason: cleanReason, isActive };
  } else {
    list.push({ date: cleanDate, reason: cleanReason, isActive });
  }
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

export function toggleStoreClosedDateActive(
  entries: StoreClosedDateEntry[],
  date: string,
): StoreClosedDateEntry[] {
  const cleanDate = (date || '').trim().slice(0, 10);
  return (Array.isArray(entries) ? entries : []).map((item) =>
    item.date === cleanDate ? { ...item, isActive: !item.isActive } : item,
  );
}

export function removeStoreClosedDate(
  entries: StoreClosedDateEntry[],
  date: string,
): StoreClosedDateEntry[] {
  const cleanDate = (date || '').trim().slice(0, 10);
  return (Array.isArray(entries) ? entries : []).filter((item) => item.date !== cleanDate);
}
