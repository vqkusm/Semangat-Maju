export type ProductCategory = 'Berat' | 'Panjang' | 'Satuan/Volume';

export interface SellingUnit {
  id: string;
  unitName: string;
  conversionToBase: number;
  costPrice: number;
  sellPrice: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  baseUnit: string;
  currentStockInBase: number;
  minStockAlertInBase: number;
  sellingUnits: SellingUnit[];
  updatedAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
}

export type PaymentMethod = 'Tunai' | 'Transfer Bank' | 'QRIS';
export type TransactionStatus = 'Selesai' | 'Retur Sebagian' | 'Retur Penuh';
export type DiscountType = 'nominal' | 'percent';

export interface TransactionItem {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  baseUnit: string;
  sellingUnitId: string;
  unitName: string;
  conversionToBase: number;
  qty: number;
  unitCostPrice: number;
  unitSellPrice: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  subtotal: number;
  returnedQty: number;
}

export interface ReturnItemLog {
  transactionItemId: string;
  productId: string;
  productName: string;
  unitName: string;
  conversionToBase: number;
  returnQty: number;
  refundAmount: number;
}

export interface ReturnRecord {
  id: string;
  date: string;
  reason: string;
  totalRefund: number;
  items: ReturnItemLog[];
}

export interface Transaction {
  id: string;
  invoiceNumber: string;
  date: string;
  customerName: string;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  cashReceived: number;
  changeAmount: number;
  items: TransactionItem[];
  grossTotal: number;
  totalDiscount: number;
  totalAmount: number;
  totalRefunded: number;
  status: TransactionStatus;
  returns: ReturnRecord[];
}

export interface StockInItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  sellingUnitId: string;
  unitName: string;
  conversionToBase: number;
  qty: number;
  totalBaseAdded: number;
  unitCostPrice: number;
  subtotalCost: number;
  updateProductCost: boolean;
}

export interface StockInRecord {
  id: string;
  invoiceNumber: string;
  date: string;
  supplierId: string;
  supplierName: string;
  notes: string;
  items: StockInItem[];
  totalCost: number;
}

export type NavSection =
  | 'dashboard'
  | 'pos'
  | 'inventory'
  | 'stock-in'
  | 'transactions'
  | 'reports';

export interface CartItem {
  cartItemId: string;
  productId: string;
  sellingUnitId: string;
  qty: number;
  discountType: DiscountType;
  discountValue: number;
}

export interface StoreProfile {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  receiptFooterNote: string;
}

