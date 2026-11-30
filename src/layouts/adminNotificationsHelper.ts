import type { Order } from '../types';

export interface AdminPanelAlertItem {
  id: string;
  type: 'NEW_ORDER' | 'PARTIAL_DELIVERY' | 'PENDING_PICKUP' | 'PENDING_DELIVERY';
  title: string;
  subtitle: string;
  path: string;
  createdAt: string;
  isRead: boolean;
}

/**
 * Generates live admin panel notifications from orders and marks read/unread state.
 */
export function buildAdminNotificationsFromOrders(
  orders: Order[],
  readIds: Set<string> = new Set(),
): AdminPanelAlertItem[] {
  if (!Array.isArray(orders)) return [];
  const items: AdminPanelAlertItem[] = [];

  for (const o of orders) {
    if (!o) continue;
    const customerName = o.customer
      ? `${o.customer.firstName || ''} ${o.customer.lastName || ''}`.trim()
      : `Customer #${o.customerId}`;

    // 1. New Orders needing pickup assignment
    if (o.orderStatus === 'New Order') {
      const id = `new-order-${o.id}`;
      items.push({
        id,
        type: 'NEW_ORDER',
        title: `🆕 New Order #${o.orderNumber}`,
        subtitle: `${customerName} · ₹${Number(o.netAmount || 0).toFixed(0)}`,
        path: '/orders',
        createdAt: o.createdDate || '',
        isRead: readIds.has(id),
      });
    }

    // 2. Partially Delivered Orders (e.g. Ironing delivered, Dry Cleaning pending)
    if (o.orderStatus === 'Partially Delivered') {
      const id = `partial-delivery-${o.id}`;
      items.push({
        id,
        type: 'PARTIAL_DELIVERY',
        title: `📦 Partial Delivery #${o.orderNumber}`,
        subtitle: `${customerName} · Remaining clothes pending delivery`,
        path: '/orders',
        createdAt: o.createdDate || '',
        isRead: readIds.has(id),
      });
    }

    // 3. Pickup Scheduled
    if (o.orderStatus === 'Pickup Scheduled') {
      const id = `pickup-scheduled-${o.id}`;
      items.push({
        id,
        type: 'PENDING_PICKUP',
        title: `🚚 Pickup Scheduled #${o.orderNumber}`,
        subtitle: `${customerName} · Awaiting clothes pickup`,
        path: '/pickups',
        createdAt: o.createdDate || '',
        isRead: readIds.has(id),
      });
    }

    // 4. Active Pending Delivery (deduplicated latest delivery per active order)
    if (
      o.orderStatus !== 'Delivered' &&
      o.orderStatus !== 'Cancelled' &&
      Array.isArray(o.deliveries) &&
      o.deliveries.length > 0
    ) {
      const sorted = [...o.deliveries].sort((a, b) => (b.id || 0) - (a.id || 0));
      const latest = sorted[0];
      if (latest && (latest.deliveryStatus === 'Pending' || latest.deliveryStatus === 'OutForDelivery')) {
        const id = `pending-delivery-${o.id}-${latest.id}`;
        items.push({
          id,
          type: 'PENDING_DELIVERY',
          title: `🛵 Pending Delivery #${o.orderNumber}`,
          subtitle: `${customerName} · Status: ${latest.deliveryStatus}`,
          path: '/deliveries',
          createdAt: o.createdDate || '',
          isRead: readIds.has(id),
        });
      }
    }
  }

  return items.slice(0, 25);
}
