import { Transaction, TransactionItem } from '../types/pos';

export interface ItemFinancials {
  activeQty: number;
  effectiveUnitSellPrice: number;
  grossSubtotal: number;
  refundedAmount: number;
  netRevenue: number;
  activeHpp: number;
  grossProfit: number;
}

export function calculateItemFinancials(item: TransactionItem): ItemFinancials {
  const activeQty = Math.max(0, item.qty - item.returnedQty);
  const effectiveUnitSellPrice = item.qty > 0 ? item.subtotal / item.qty : 0;
  const grossSubtotal = Math.round(item.subtotal);
  const refundedAmount = Math.round(item.returnedQty * effectiveUnitSellPrice);
  const netRevenue = Math.max(0, grossSubtotal - refundedAmount);
  const activeHpp = Math.round(activeQty * item.unitCostPrice);
  const grossProfit = netRevenue - activeHpp;

  return {
    activeQty,
    effectiveUnitSellPrice,
    grossSubtotal,
    refundedAmount,
    netRevenue,
    activeHpp,
    grossProfit,
  };
}

export interface TransactionFinancials {
  grossRevenue: number;
  totalRefunded: number;
  netRevenue: number;
  totalHpp: number;
  grossProfit: number;
}

export function calculateTransactionFinancials(trx: Transaction): TransactionFinancials {
  let grossRevenue = 0;
  let totalRefunded = 0;
  let totalHpp = 0;

  for (const item of trx.items) {
    const f = calculateItemFinancials(item);
    grossRevenue += f.grossSubtotal;
    totalRefunded += f.refundedAmount;
    totalHpp += f.activeHpp;
  }

  const netRevenue = Math.max(0, grossRevenue - totalRefunded);
  const grossProfit = netRevenue - totalHpp;

  return {
    grossRevenue,
    totalRefunded,
    netRevenue,
    totalHpp,
    grossProfit,
  };
}

export function isSameDay(isoDate: string, reference: Date = new Date()): boolean {
  const d = new Date(isoDate);
  return (
    d.getFullYear() === reference.getFullYear() &&
    d.getMonth() === reference.getMonth() &&
    d.getDate() === reference.getDate()
  );
}
