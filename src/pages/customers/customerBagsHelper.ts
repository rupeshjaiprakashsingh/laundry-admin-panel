import type { Customer } from '../../types';

export function getCustomerBagsCount(customer?: Partial<Customer> | null): number {
  if (!customer) return 0;
  const n = Number(customer.bagsAssigned);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export function computeBagAssignmentSummary(customers: Customer[]): {
  totalCustomers: number;
  customersWithBags: number;
  customersWithoutBags: number;
  totalBagsAssigned: number;
} {
  const list = Array.isArray(customers) ? customers : [];
  let customersWithBags = 0;
  let totalBagsAssigned = 0;

  for (const c of list) {
    const bags = getCustomerBagsCount(c);
    if (bags > 0) {
      customersWithBags += 1;
      totalBagsAssigned += bags;
    }
  }

  return {
    totalCustomers: list.length,
    customersWithBags,
    customersWithoutBags: Math.max(0, list.length - customersWithBags),
    totalBagsAssigned,
  };
}

export function filterCustomersByBagTab(
  customers: Customer[],
  tabIndex: number,
  search: string,
): Customer[] {
  const q = (search || '').trim().toLowerCase();
  return (Array.isArray(customers) ? customers : []).filter((c) => {
    const bags = getCustomerBagsCount(c);
    if (tabIndex === 1 && bags <= 0) return false;
    if (tabIndex === 2 && bags > 0) return false;

    if (!q) return true;
    const haystack = `${c.firstName || ''} ${c.lastName || ''} ${c.mobileNumber || ''} ${c.email || ''} ${c.customerCode || ''} ${c.bagNotes || ''}`.toLowerCase();
    return haystack.includes(q);
  });
}
