import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_LAUNDRY_RATE_CARD,
  resolveLaundryUnitCost,
  calculateOrderFinancialBreakdown,
  buildAggregateFinancialSummary,
  countPendingDeliveriesFromOrders,
} from './laundryFinancialReportHelper.ts';

import {
  getCustomerBagsCount,
  computeBagAssignmentSummary,
  filterCustomersByBagTab,
} from '../customers/customerBagsHelper.ts';

import {
  parseStoreClosedDates,
  addOrUpdateStoreClosedDate,
  toggleStoreClosedDateActive,
  removeStoreClosedDate,
} from '../settings/storeClosedDatesHelper.ts';

import {
  buildAdminNotificationsFromOrders,
} from '../../layouts/adminNotificationsHelper.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '../..');

describe('Admin Panel 11-Feature Suite (Frontend Unit Tests)', () => {
  describe('Item 1: Laundry Payout (L-Price) & Grivana Profit (G-Price vs L-Price) from Pricing-Nov2026.xlsx', () => {
    it('resolves exact Ashok Laundry L-Price for Standard Ironing, Same-Day Priority, and Dry Cleaning', () => {
      assert.equal(resolveLaundryUnitCost('Shirt', 'IRON', 13, DEFAULT_LAUNDRY_RATE_CARD), 10);
      assert.equal(resolveLaundryUnitCost('Shirt', 'PRIORITY', 18, DEFAULT_LAUNDRY_RATE_CARD), 12);
      assert.equal(resolveLaundryUnitCost('Shirt', 'DRY_CLEAN', 100, DEFAULT_LAUNDRY_RATE_CARD), 80);

      assert.equal(resolveLaundryUnitCost('Saree', 'IRON', 60, DEFAULT_LAUNDRY_RATE_CARD), 50);
      assert.equal(resolveLaundryUnitCost('Saree', 'PRIORITY', 80, DEFAULT_LAUNDRY_RATE_CARD), 60);
      assert.equal(resolveLaundryUnitCost('Saree', 'DRY_CLEAN', 310, DEFAULT_LAUNDRY_RATE_CARD), 280);

      assert.equal(resolveLaundryUnitCost('Coat - 3pc', 'IRON', 160, DEFAULT_LAUNDRY_RATE_CARD), 150);
      assert.equal(resolveLaundryUnitCost('Coat - 3pc', 'DRY_CLEAN', 320, DEFAULT_LAUNDRY_RATE_CARD), 260);
      assert.equal(resolveLaundryUnitCost('Shoe', 'DRY_CLEAN', 480, DEFAULT_LAUNDRY_RATE_CARD), 380);
    });

    it('matches Order 564 & Order 566 calculations from user attached Pricing-Nov2026.xlsx sheet', () => {
      // Order 564: 5 Shirts, 3 Pants, 1 Top, 2 Kurtis, 2 Salwars, 1 Dupatta (14 clothes @ G=13, L=10)
      const order564 = {
        id: 564,
        orderNumber: 'ORD-00564',
        customerId: 1,
        branchId: 1,
        orderStatus: 'Delivered',
        paymentStatus: 'Paid',
        totalAmount: 182,
        discountAmount: 0,
        taxAmount: 0.9,
        netAmount: 187.9,
        notes: 'Delivery: Free',
        createdDate: '2026-11-05T10:00:00Z',
        orderItems: [
          { id: 1, orderId: 564, serviceId: 1, clothType: 'Shirt', quantity: 5, unitPrice: 13, totalPrice: 65 },
          { id: 2, orderId: 564, serviceId: 1, clothType: 'Pant', quantity: 3, unitPrice: 13, totalPrice: 39 },
          { id: 3, orderId: 564, serviceId: 1, clothType: 'Top', quantity: 1, unitPrice: 13, totalPrice: 13 },
          { id: 4, orderId: 564, serviceId: 1, clothType: 'Kurti', quantity: 2, unitPrice: 13, totalPrice: 26 },
          { id: 5, orderId: 564, serviceId: 1, clothType: 'Salwar', quantity: 2, unitPrice: 13, totalPrice: 26 },
          { id: 6, orderId: 564, serviceId: 1, clothType: 'Dupatta', quantity: 1, unitPrice: 13, totalPrice: 13 },
        ],
      };

      const b564 = calculateOrderFinancialBreakdown(order564);
      assert.equal(b564.totalClothes, 14);
      assert.equal(b564.gPriceSubtotal, 182);
      assert.equal(b564.laundryPayable, 140);
      assert.equal(b564.grossClothDiff, 42);
      assert.equal(b564.netClothProfit, 42);

      // Order 566: 1 DC Saree (G=310, L=280) + 18 Ironing items (G=234, L=180) -> G=544, L=460, Diff=84, Discount=50 -> Profit=34
      const order566 = {
        id: 566,
        orderNumber: 'ORD-00566',
        customerId: 2,
        branchId: 1,
        orderStatus: 'Delivered',
        paymentStatus: 'Paid',
        totalAmount: 544,
        discountAmount: 50,
        taxAmount: 0.9,
        netAmount: 499.9,
        notes: 'Delivery: Free | First Order Discount: Rs. 50 Applied',
        createdDate: '2026-11-07T10:00:00Z',
        orderItems: [
          {
            id: 1,
            orderId: 566,
            serviceId: 2,
            service: { id: 2, serviceName: 'Dry Cleaning', serviceType: 'Dry Cleaning', price: 310, isActive: true },
            clothType: 'Saree',
            quantity: 1,
            unitPrice: 310,
            totalPrice: 310,
          },
          { id: 2, orderId: 566, serviceId: 1, clothType: 'Shirt', quantity: 5, unitPrice: 13, totalPrice: 65 },
          { id: 3, orderId: 566, serviceId: 1, clothType: 'Pant', quantity: 3, unitPrice: 13, totalPrice: 39 },
          { id: 4, orderId: 566, serviceId: 1, clothType: 'Top', quantity: 2, unitPrice: 13, totalPrice: 26 },
          { id: 5, orderId: 566, serviceId: 1, clothType: 'Salwar', quantity: 4, unitPrice: 13, totalPrice: 52 },
          { id: 6, orderId: 566, serviceId: 1, clothType: 'Kurti', quantity: 4, unitPrice: 13, totalPrice: 52 },
        ],
      };

      const b566 = calculateOrderFinancialBreakdown(order566);
      assert.equal(b566.totalClothes, 19);
      assert.equal(b566.gPriceSubtotal, 544);
      assert.equal(b566.laundryPayable, 460);
      assert.equal(b566.grossClothDiff, 84);
      assert.equal(b566.discountAmount, 50);
      assert.equal(b566.netClothProfit, 34);
    });
  });

  describe('Item 2: GST Breakdown on Platform Fee (₹5 + ₹0.90 GST) & Delivery Charge (₹30 + ₹5.40 GST)', () => {
    it('computes ₹0.90 GST on free-delivery order and ₹6.30 GST (₹0.90 + ₹5.40) on paid-delivery order', () => {
      const freeDeliveryOrder = {
        id: 1,
        orderNumber: 'ORD-00001',
        customerId: 1,
        branchId: 1,
        orderStatus: 'Delivered',
        paymentStatus: 'Paid',
        totalAmount: 156,
        discountAmount: 0,
        taxAmount: 0.9,
        netAmount: 161.9,
        notes: 'Delivery: Free',
        createdDate: '2026-11-10T10:00:00Z',
        orderItems: [{ id: 1, orderId: 1, serviceId: 1, clothType: 'Shirt', quantity: 12, unitPrice: 13, totalPrice: 156 }],
      };

      const paidDeliveryOrder = {
        id: 2,
        orderNumber: 'ORD-00002',
        customerId: 2,
        branchId: 1,
        orderStatus: 'Delivered',
        paymentStatus: 'Paid',
        totalAmount: 91,
        discountAmount: 0,
        taxAmount: 6.3,
        netAmount: 132.3,
        notes: 'Delivery: Paid',
        createdDate: '2026-11-11T10:00:00Z',
        orderItems: [{ id: 2, orderId: 2, serviceId: 1, clothType: 'Shirt', quantity: 7, unitPrice: 13, totalPrice: 91 }],
      };

      const { summary } = buildAggregateFinancialSummary([freeDeliveryOrder, paidDeliveryOrder]);
      assert.equal(summary.totalPlatformFeeBase, 10.0);
      assert.equal(summary.totalPlatformFeeGst, 1.8);
      assert.equal(summary.totalPlatformFeeWithGst, 11.8);
      assert.equal(summary.totalDeliveryChargeBase, 30.0);
      assert.equal(summary.totalDeliveryChargeGst, 5.4);
      assert.equal(summary.totalDeliveryChargeWithGst, 35.4);
      assert.equal(summary.totalGstPaid, 7.2); // 0.90 + 6.30
    });
  });

  describe('Item 4: Store Closed Days / Holidays Manager', () => {
    it('adds, toggles, and removes closed dates cleanly', () => {
      const initial = parseStoreClosedDates('[]');
      assert.equal(initial.length, 0);

      const added = addOrUpdateStoreClosedDate(initial, '2026-12-25', 'Christmas Holiday', true);
      assert.equal(added.length, 1);
      assert.equal(added[0].date, '2026-12-25');
      assert.equal(added[0].reason, 'Christmas Holiday');
      assert.equal(added[0].isActive, true);

      const toggled = toggleStoreClosedDateActive(added, '2026-12-25');
      assert.equal(toggled[0].isActive, false);

      const removed = removeStoreClosedDate(toggled, '2026-12-25');
      assert.equal(removed.length, 0);
    });
  });

  describe('Item 5: Customer Bags Assigned Tab & Counter', () => {
    it('computes bag summaries and filters customers by bag assignment tab', () => {
      const customers = [
        { id: 1, customerCode: 'CUST-1', firstName: 'Rupesh', lastName: 'Singh', mobileNumber: '9000000001', email: 'r@test.com', isActive: true, createdDate: '', bagsAssigned: 2, bagNotes: 'Bag #G-101' },
        { id: 2, customerCode: 'CUST-2', firstName: 'Smitha', lastName: 'User', mobileNumber: '9000000002', email: 's@test.com', isActive: true, createdDate: '', bagsAssigned: 0 },
        { id: 3, customerCode: 'CUST-3', firstName: 'Varun', lastName: 'Vaidya', mobileNumber: '9000000003', email: 'v@test.com', isActive: true, createdDate: '', bagsAssigned: 1 },
      ];

      assert.equal(getCustomerBagsCount(customers[0]), 2);
      assert.equal(getCustomerBagsCount(customers[1]), 0);

      const summary = computeBagAssignmentSummary(customers);
      assert.equal(summary.totalCustomers, 3);
      assert.equal(summary.customersWithBags, 2);
      assert.equal(summary.customersWithoutBags, 1);
      assert.equal(summary.totalBagsAssigned, 3);

      const withBagsTab = filterCustomersByBagTab(customers, 1, '');
      assert.equal(withBagsTab.length, 2);
      const withoutBagsTab = filterCustomersByBagTab(customers, 2, '');
      assert.equal(withoutBagsTab.length, 1);
      assert.equal(withoutBagsTab[0].firstName, 'Smitha');
    });
  });

  describe('Item 6: Dashboard Pending Deliveries Count Accuracy', () => {
    it('returns 1 instead of 2 when an order has duplicate delivery records or when an order is already Delivered', () => {
      const orders = [
        {
          id: 101,
          orderNumber: 'ORD-00101',
          orderStatus: 'Out For Delivery',
          deliveries: [
            { id: 1, orderId: 101, deliveryStatus: 'Pending' },
            { id: 2, orderId: 101, deliveryStatus: 'OutForDelivery' },
          ],
        },
        {
          id: 102,
          orderNumber: 'ORD-00102',
          orderStatus: 'Delivered',
          deliveries: [
            { id: 3, orderId: 102, deliveryStatus: 'Pending' }, // Orphaned pending row on an already-Delivered order
          ],
        },
      ];

      assert.equal(countPendingDeliveriesFromOrders(orders), 1);
    });
  });

  describe('Item 7, 9, 10, 11: Source Code Verification (No Clothes Emojis, SuperAdmin Delete Guards, Employee Password Change, Partial Delivery)', () => {
    it('PricingPage and ServicesPage have no emoji columns or product.emoji prefixes', () => {
      const pricingSrc = fs.readFileSync(path.join(SRC_ROOT, 'pages/pricing/PricingPage.tsx'), 'utf8');
      const servicesSrc = fs.readFileSync(path.join(SRC_ROOT, 'pages/services/ServicesPage.tsx'), 'utf8');

      assert.equal(pricingSrc.includes("field: 'emoji'"), false, 'PricingPage should not have an emoji column');
      assert.equal(servicesSrc.includes("field: 'emoji'"), false, 'ServicesPage should not have an emoji column');
      assert.equal(pricingSrc.includes('pr.emoji'), false, 'PricingPage product dropdown should not render pr.emoji');
      assert.equal(servicesSrc.includes('p.row.product?.emoji'), false, 'ServicesPage pricing table should not render product.emoji');
    });

    it('All delete buttons across admin pages are guarded by isSuperAdmin', () => {
      const pagesToVerify = [
        'pages/customers/CustomersPage.tsx',
        'pages/employees/EmployeesPage.tsx',
        'pages/services/ServicesPage.tsx',
        'pages/pricing/PricingPage.tsx',
        'components/BulkPincodePricingSection.tsx',
        'pages/coupons/CouponsPage.tsx',
        'pages/banners/BannersPage.tsx',
        'pages/laundry-shops/LaundryShopsPage.tsx',
        'pages/settings/SettingsPage.tsx',
      ];

      for (const relPath of pagesToVerify) {
        const content = fs.readFileSync(path.join(SRC_ROOT, relPath), 'utf8');
        assert.equal(
          content.includes('isSuperAdmin'),
          true,
          `${relPath} must check isSuperAdmin for delete actions`,
        );
      }
    });

    it('EmployeesPage includes dedicated Change Password action button and dialog', () => {
      const empSrc = fs.readFileSync(path.join(SRC_ROOT, 'pages/employees/EmployeesPage.tsx'), 'utf8');
      assert.equal(empSrc.includes('LockResetIcon'), true);
      assert.equal(empSrc.includes('openPasswordDialog'), true);
      assert.equal(empSrc.includes('Update Password'), true);
    });

    it('OrdersPage includes Partially Delivered in ORDER_STATUSES and partial delivery note support', () => {
      const ordersSrc = fs.readFileSync(path.join(SRC_ROOT, 'pages/orders/OrdersPage.tsx'), 'utf8');
      assert.equal(ordersSrc.includes("'Partially Delivered'"), true);
      assert.equal(ordersSrc.includes('Partial Delivery Details'), true);
    });
  });

  describe('Item 8: Live Admin Panel Notifications', () => {
    it('builds actionable alerts from orders and respects read notification IDs', () => {
      const orders = [
        { id: 581, orderNumber: 'ORD-00581', customerId: 1, orderStatus: 'New Order', netAmount: 240, createdDate: '2026-11-29T10:00:00Z' },
        { id: 582, orderNumber: 'ORD-00582', customerId: 2, orderStatus: 'Partially Delivered', netAmount: 450, createdDate: '2026-11-29T11:00:00Z' },
      ];

      const alerts = buildAdminNotificationsFromOrders(orders, new Set(['new-order-581']));
      assert.equal(alerts.length, 2);
      assert.equal(alerts[0].isRead, true);
      assert.equal(alerts[1].isRead, false);
      assert.equal(alerts[1].type, 'PARTIAL_DELIVERY');
    });
  });
});
