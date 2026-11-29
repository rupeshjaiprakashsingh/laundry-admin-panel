import api from './axios';
import type { Banner } from '../types';
import { normalizeBannerImageUrl } from '../pages/banners/bannerHelper';

export const getBanners = (): Promise<Banner[]> => api.get('/banners/admin/all').then((r) => r.data);
export const createBanner = (data: Partial<Banner>) => api.post('/banners', data).then((r) => r.data);
export const updateBanner = (id: number, data: Partial<Banner>) =>
  api.put(`/banners/${id}`, data).then((r) => r.data);
export const deleteBanner = (id: number) => api.delete(`/banners/${id}`).then((r) => r.data);

export const uploadBannerImage = (file: File): Promise<{ imageUrl: string }> => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/banners/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }).then((r) => r.data);
};

export const resolveImageUrl = (url?: string): string => {
  if (!url || !url.trim()) return '';
  const normalized = normalizeBannerImageUrl(url);
  if (normalized.startsWith('http://') || normalized.startsWith('https://') || normalized.startsWith('data:image/')) {
    return normalized;
  }
  const apiBase = import.meta.env.VITE_API_URL || 'https://starfish-app-sy95b.ondigitalocean.app/api/v1';
  const rootServer = apiBase.replace(/\/api\/v1\/?$/, '');
  const cleanPath = normalized.startsWith('/') ? normalized : `/${normalized}`;
  return `${rootServer}${cleanPath}`;
};
