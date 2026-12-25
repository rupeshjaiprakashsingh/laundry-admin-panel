import api from './axios';
import type { Customer } from '../types';
import type { OrderCommunicationMessage } from './orders';

export interface BroadcastNotificationPayload {
  title?: string;
  message: string;
  audience: 'NEW_CUSTOMERS' | 'ALL_CUSTOMERS' | 'SELECTED';
  customerIds?: number[];
  registeredWithinDays?: number;
  includeAppInstalls?: boolean;
}

export interface BroadcastNotificationResponse {
  success: boolean;
  audience: string;
  recipientCount: number;
  publicBroadcastPublished: boolean;
  announcement?: OrderCommunicationMessage | null;
}

export const getCustomers = (): Promise<Customer[]> => api.get('/customers').then((r) => r.data);
export const getCustomer = (id: number): Promise<Customer> => api.get(`/customers/${id}`).then((r) => r.data);
export const updateCustomer = (id: number, data: Partial<Customer>) =>
  api.put(`/customers/${id}`, data).then((r) => r.data);
export const deleteCustomer = (id: number) => api.delete(`/customers/${id}`).then((r) => r.data);
export const deleteAllCustomers = () => api.delete('/customers/all').then((r) => r.data);

export const sendCustomerMessage = (data: {
  customerId: number;
  title?: string;
  message: string;
}) => api.post('/notifications/send-message', data).then((r) => r.data);

export const getCustomerMessages = (customerId: number): Promise<OrderCommunicationMessage[]> =>
  api.get(`/notifications/customer/${customerId}`).then((r) => r.data);

export const broadcastCustomerNotification = (
  data: BroadcastNotificationPayload,
): Promise<BroadcastNotificationResponse> =>
  api.post('/notifications/send-to-customers', data).then((r) => r.data);

export const getPublicAnnouncements = (): Promise<OrderCommunicationMessage[]> =>
  api.get('/notifications/public-announcements').then((r) => r.data);

