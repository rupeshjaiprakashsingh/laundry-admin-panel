import type { Banner } from '../../types';

/**
 * Converts Google Drive sharing links (/file/d/<ID>/view, /open?id=<ID>, /uc?id=<ID>)
 * into direct loadable image stream URLs (https://lh3.googleusercontent.com/d/<ID>).
 */
export function normalizeBannerImageUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  const fileDMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (fileDMatch && fileDMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${fileDMatch[1]}`;
  }

  const queryIdMatch = trimmed.match(
    /drive\.google\.com\/(?:open|uc|thumbnail)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i,
  );
  if (queryIdMatch && queryIdMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${queryIdMatch[1]}`;
  }

  return trimmed;
}

/**
 * Sorts banners by displayOrder ascending (1st, 2nd, 3rd...), breaking ties by id ascending.
 */
export function sortBannersByDisplayOrder(banners: Banner[]): Banner[] {
  return [...banners].sort((a, b) => {
    const orderA = a.displayOrder && Number(a.displayOrder) > 0 ? Number(a.displayOrder) : 999999;
    const orderB = b.displayOrder && Number(b.displayOrder) > 0 ? Number(b.displayOrder) : 999999;
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    return (a.id || 0) - (b.id || 0);
  });
}

/**
 * Formats a 1-based banner display order number into a human-friendly badge label.
 */
export function formatOrdinalPosition(order?: number, totalCount?: number): string {
  const n = order && Number(order) > 0 ? Math.floor(Number(order)) : 1;
  if (n === 1) return '#1 · Displays 1st';
  if (totalCount && totalCount > 1 && n === totalCount) {
    return `#${n} · Displays Last`;
  }
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `#${n} · Displays ${n}th`;
  switch (n % 10) {
    case 1:
      return `#${n} · Displays ${n}st`;
    case 2:
      return `#${n} · Displays ${n}nd`;
    case 3:
      return `#${n} · Displays ${n}rd`;
    default:
      return `#${n} · Displays ${n}th`;
  }
}

/**
 * Computes the new displayOrder assignments when swapping two banners (e.g. Move Up / Move Down).
 */
export function buildSwappedBannerOrders(
  sortedBanners: Banner[],
  fromIndex: number,
  toIndex: number,
): Array<{ id: number; displayOrder: number }> {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= sortedBanners.length ||
    toIndex >= sortedBanners.length ||
    fromIndex === toIndex
  ) {
    return [];
  }

  const reordered = [...sortedBanners];
  const [moved] = reordered.splice(fromIndex, 1);
  reordered.splice(toIndex, 0, moved);

  return reordered.map((b, idx) => ({
    id: b.id,
    displayOrder: idx + 1,
  }));
}

/**
 * Compresses an uploaded image file in the browser into a persistent Base64 Data URL
 * so banner images load reliably on Admin Panel, Android App, and Web App.
 */
export function compressImageFileToDataUrl(
  file: File,
  maxWidth = 1200,
  maxHeight = 600,
  quality = 0.84,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = (evt) => {
      const rawDataUrl = evt.target?.result as string;
      if (!rawDataUrl) {
        reject(new Error('Empty image file'));
        return;
      }
      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        resolve(rawDataUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed);
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}
