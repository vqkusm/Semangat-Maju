import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Building2,
  CheckCircle2,
  Minus,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  CartItem,
  DiscountType,
  PaymentMethod,
  Product,
  ProductCategory,
  SellingUnit,
  Transaction,
  TransactionItem,
} from '../types/pos';
import {
  formatNumberID,
  formatRupiah,
  formatStockDisplay,
  generateId,
  generateInvoiceNumber,
  getStockStatus,
} from '../utils/formatters';

interface PosViewProps {
  products: Product[];
  onCompleteSale: (
    transaction: Transaction,
    deductionsByProductId: Record<string, number>
  ) => void;
  onShowReceipt: (transaction: Transaction) => void;
}

const CATEGORIES: Array<'Semua' | ProductCategory> = [
  'Semua',
  'Berat',
  'Panjang',
  'Satuan/Volume',
];

const QUICK_CASH_AMOUNTS = [50000, 100000, 200000, 500000];

export const PosView: React.FC<PosViewProps> = ({
  products,
  onCompleteSale,
  onShowReceipt,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | ProductCategory>(
    'Semua'
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [unitPickerProduct, setUnitPickerProduct] = useState<Product | null>(null);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);

  // Payment Modal State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [cashReceivedInput, setCashReceivedInput] = useState<string>('');
  const [paymentReference, setPaymentReference] = useState<string>('');
  const [posFeedback, setPosFeedback] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        selectedCategory === 'Semua' || p.category === selectedCategory;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, searchQuery, selectedCategory]);

  // Compute total base units requested per product across all cart lines
  const requestedBaseByProduct = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cart) {
      const product = products.find((p) => p.id === item.productId);
      const unit = product?.sellingUnits.find((u) => u.id === item.sellingUnitId);
      if (!product || !unit) continue;
      const baseUsed = item.qty * unit.conversionToBase;
      map[product.id] = (map[product.id] || 0) + baseUsed;
    }
    return map;
  }, [cart, products]);

  // Compute cart lines with resolved product, unit, prices, discounts, stock check
  const resolvedCart = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return null;
        const unit =
          product.sellingUnits.find((u) => u.id === item.sellingUnitId) ||
          product.sellingUnits[0];
        if (!unit) return null;

        const grossLine = item.qty * unit.sellPrice;
        let discountAmount = 0;
        if (item.discountType === 'percent') {
          const pct = Math.min(100, Math.max(0, item.discountValue));
          discountAmount = Math.round((grossLine * pct) / 100);
        } else {
          discountAmount = Math.min(
            Math.round(grossLine),
            Math.max(0, Math.round(item.discountValue))
          );
        }

        const subtotal = Math.max(0, Math.round(grossLine - discountAmount));
        const totalRequestedForProduct = requestedBaseByProduct[product.id] || 0;
        const exceedsStock = totalRequestedForProduct > product.currentStockInBase + 0.0001;

        return {
          ...item,
          product,
          unit,
          grossLine: Math.round(grossLine),
          discountAmount,
          subtotal,
          exceedsStock,
          totalRequestedForProduct,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, products, requestedBaseByProduct]);

  const cartSummary = useMemo(() => {
    let grossTotal = 0;
    let totalDiscount = 0;
    let totalAmount = 0;
    let hasStockError = false;
    let hasInvalidQty = false;

    for (const line of resolvedCart) {
      grossTotal += line.grossLine;
      totalDiscount += line.discountAmount;
      totalAmount += line.subtotal;
      if (line.exceedsStock) hasStockError = true;
      if (line.qty <= 0 || Number.isNaN(line.qty)) hasInvalidQty = true;
    }

    return {
      grossTotal,
      totalDiscount,
      totalAmount,
      hasStockError,
      hasInvalidQty,
    };
  }, [resolvedCart]);

  const addProductUnitToCart = (product: Product, unit: SellingUnit) => {
    if (product.currentStockInBase <= 0) {
      setPosFeedback(`Stok "${product.name}" sedang habis.`);
      return;
    }

    setPosFeedback(null);
    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (c) => c.productId === product.id && c.sellingUnitId === unit.id
      );
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          qty: Math.round((updated[existingIdx].qty + 1) * 100) / 100,
        };
        return updated;
      }
      return [
        ...prev,
        {
          cartItemId: generateId('cart'),
          productId: product.id,
          sellingUnitId: unit.id,
          qty: 1,
          discountType: 'nominal',
          discountValue: 0,
        },
      ];
    });
    setUnitPickerProduct(null);
  };

  const handleProductCardClick = (product: Product) => {
    if (product.currentStockInBase <= 0) {
      setPosFeedback(`Stok "${product.name}" kosong. Silakan lakukan stok masuk terlebih dahulu.`);
      return;
    }
    if (product.sellingUnits.length === 1) {
      addProductUnitToCart(product, product.sellingUnits[0]);
    } else {
      setUnitPickerProduct(product);
    }
  };

  const updateCartItem = (cartItemId: string, patch: Partial<CartItem>) => {
    setCart((prev) =>
      prev.map((item) =>
        item.cartItemId === cartItemId ? { ...item, ...patch } : item
      )
    );
  };

  const removeCartItem = (cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  };

  const openCheckoutModal = () => {
    if (resolvedCart.length === 0 || cartSummary.hasStockError || cartSummary.hasInvalidQty) {
      return;
    }
    setPaymentMethod('Tunai');
    setCashReceivedInput(String(cartSummary.totalAmount));
    setPaymentReference('');
    setCheckoutModalOpen(true);
  };

  const numericCashReceived = Math.max(0, Number(cashReceivedInput) || 0);
  const changeAmount =
    paymentMethod === 'Tunai'
      ? Math.max(0, numericCashReceived - cartSummary.totalAmount)
      : 0;
  const isCashInsufficient =
    paymentMethod === 'Tunai' && numericCashReceived < cartSummary.totalAmount;

  const handleConfirmPayment = () => {
    if (isCashInsufficient || resolvedCart.length === 0) return;

    const deductionsByProductId: Record<string, number> = {};
    const transactionItems: TransactionItem[] = resolvedCart.map((line) => {
      const baseDeduction = line.qty * line.unit.conversionToBase;
      deductionsByProductId[line.product.id] =
        (deductionsByProductId[line.product.id] || 0) + baseDeduction;

      return {
        id: generateId('ti'),
        productId: line.product.id,
        sku: line.product.sku,
        productName: line.product.name,
        baseUnit: line.product.baseUnit,
        sellingUnitId: line.unit.id,
        unitName: line.unit.unitName,
        conversionToBase: line.unit.conversionToBase,
        qty: line.qty,
        unitCostPrice: line.unit.costPrice,
        unitSellPrice: line.unit.sellPrice,
        discountType: line.discountType,
        discountValue: line.discountValue,
        discountAmount: line.discountAmount,
        subtotal: line.subtotal,
        returnedQty: 0,
      };
    });

    const newTransaction: Transaction = {
      id: generateId('trx'),
      invoiceNumber: generateInvoiceNumber('INV'),
      date: new Date().toISOString(),
      customerName: customerName.trim() || 'Pelanggan Umum',
      paymentMethod,
      paymentReference:
        paymentMethod !== 'Tunai' && paymentReference.trim()
          ? paymentReference.trim()
          : undefined,
      cashReceived:
        paymentMethod === 'Tunai' ? numericCashReceived : cartSummary.totalAmount,
      changeAmount,
      items: transactionItems,
      grossTotal: cartSummary.grossTotal,
      totalDiscount: cartSummary.totalDiscount,
      totalAmount: cartSummary.totalAmount,
      totalRefunded: 0,
      status: 'Selesai',
      returns: [],
    };

    onCompleteSale(newTransaction, deductionsByProductId);
    setCart([]);
    setCustomerName('');
    setCheckoutModalOpen(false);
    setPosFeedback(`Transaksi ${newTransaction.invoiceNumber} berhasil disimpan.`);
    onShowReceipt(newTransaction);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Kasir Penjualan (POS)
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Pilih barang dan satuan jual. Stok otomatis terkonversi dan terpotong dari satuan dasar.
          </p>
        </div>

        {posFeedback && (
          <div className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900">
            <CheckCircle2 className="h-4 w-4 text-amber-600 shrink-0" />
            <span>{posFeedback}</span>
            <button
              type="button"
              onClick={() => setPosFeedback(null)}
              className="ml-1 text-amber-700 hover:text-amber-900"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left/Main Panel: Search + Category Filter + Product Grid */}
        <div className="space-y-4 lg:col-span-7 xl:col-span-8">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama barang atau kode SKU..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      selectedCategory === cat
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
              <ShoppingBag className="mx-auto h-10 w-10 text-slate-300" />
              <div className="mt-3 text-sm font-semibold text-slate-900">
                Barang tidak ditemukan
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Coba ubah kata kunci pencarian atau pilih kategori lain.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredProducts.map((product) => {
                const status = getStockStatus(product);
                const stockDisplay = formatStockDisplay(
                  product.currentStockInBase,
                  product.baseUnit,
                  product.sellingUnits
                );
                const sortedUnits = [...product.sellingUnits].sort(
                  (a, b) => a.conversionToBase - b.conversionToBase
                );
                const lowestUnit = sortedUnits[0];
                const inCartQty = requestedBaseByProduct[product.id] || 0;

                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => handleProductCardClick(product)}
                    disabled={product.currentStockInBase <= 0}
                    className={`group flex flex-col justify-between rounded-xl border bg-white p-4 text-left transition-all ${
                      product.currentStockInBase <= 0
                        ? 'cursor-not-allowed border-slate-200 opacity-60'
                        : 'border-slate-200 hover:border-amber-500 hover:shadow-sm'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-500">
                          {product.sku}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 font-semibold ${
                            status === 'Aman'
                              ? 'bg-emerald-50 text-emerald-700'
                              : status === 'Menipis'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {status}
                        </span>
                      </div>

                      <div className="mt-2 line-clamp-2 text-sm font-bold text-slate-900 group-hover:text-amber-700">
                        {product.name}
                      </div>

                      <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
                        Stok: <span className="font-medium text-slate-700">{stockDisplay.primary}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        ({stockDisplay.secondary})
                      </div>
                    </div>

                    <div className="mt-3 border-t border-slate-100 pt-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {lowestUnit ? formatRupiah(lowestUnit.sellPrice) : '-'}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          /{lowestUnit?.unitName}
                        </span>
                      </div>

                      <div className="mt-1 flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">
                          {product.sellingUnits.length} pilihan satuan
                        </span>
                        {inCartQty > 0 && (
                          <span className="font-mono font-semibold text-amber-700 tabular-nums">
                            Di keranjang: {formatNumberID(inCartQty)} {product.baseUnit}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Panel: Keranjang Belanja */}
        <div className="rounded-xl border border-slate-200 bg-white lg:sticky lg:top-4 lg:col-span-5 xl:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Keranjang Belanja
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {resolvedCart.length} baris item dipilih
              </p>
            </div>

            {resolvedCart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-semibold text-red-600 hover:text-red-700"
              >
                Kosongkan
              </button>
            )}
          </div>

          <div className="border-b border-slate-200 px-4 py-3">
            <label className="block text-xs font-semibold text-slate-700">
              Nama Pelanggan / Proyek (Opsional)
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Pelanggan Umum"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
            {resolvedCart.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <ShoppingBag className="mx-auto h-9 w-9 text-slate-300" />
                <div className="mt-2.5 text-sm font-semibold text-slate-700">
                  Keranjang Masih Kosong
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Klik produk di sebelah kiri untuk menambahkan ke transaksi.
                </p>
              </div>
            ) : (
              resolvedCart.map((line) => (
                <div key={line.cartItemId} className="space-y-2.5 px-4 py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-slate-900">
                        {line.product.name}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {formatRupiah(line.unit.sellPrice)} / {line.unit.unitName} · Potong{' '}
                        {formatNumberID(line.qty * line.unit.conversionToBase)}{' '}
                        {line.product.baseUnit}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCartItem(line.cartItemId)}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label={`Hapus ${line.product.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Satuan Selector + Qty */}
                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-6">
                      <label className="block text-[11px] font-medium text-slate-500">
                        Satuan Jual
                      </label>
                      <select
                        value={line.unit.id}
                        onChange={(e) =>
                          updateCartItem(line.cartItemId, {
                            sellingUnitId: e.target.value,
                          })
                        }
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-amber-500 focus:outline-none"
                      >
                        {line.product.sellingUnits.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.unitName} ({formatRupiah(u.sellPrice)})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-6">
                      <label className="block text-[11px] font-medium text-slate-500">
                        Jumlah (desimal didukung)
                      </label>
                      <div className="mt-0.5 flex items-center rounded-lg border border-slate-300">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartItem(line.cartItemId, {
                              qty: Math.max(0.1, Math.round((line.qty - 0.5) * 100) / 100),
                            })
                          }
                          className="px-2 py-1.5 text-slate-600 hover:bg-slate-100"
                          aria-label="Kurangi jumlah"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={line.qty}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            updateCartItem(line.cartItemId, {
                              qty: Number.isFinite(val) ? Math.max(0, val) : 0,
                            });
                          }}
                          className="w-full min-w-0 bg-transparent px-1 py-1 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateCartItem(line.cartItemId, {
                              qty: Math.round((line.qty + 0.5) * 100) / 100,
                            })
                          }
                          className="px-2 py-1.5 text-slate-600 hover:bg-slate-100"
                          aria-label="Tambah jumlah"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Diskon per Item + Subtotal */}
                  <div className="flex items-end justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <div className="flex rounded-md border border-slate-300 p-0.5 text-[11px]">
                        {(['nominal', 'percent'] as DiscountType[]).map((dtype) => (
                          <button
                            key={dtype}
                            type="button"
                            onClick={() =>
                              updateCartItem(line.cartItemId, {
                                discountType: dtype,
                                discountValue: 0,
                              })
                            }
                            className={`rounded px-1.5 py-0.5 font-semibold ${
                              line.discountType === dtype
                                ? 'bg-slate-900 text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {dtype === 'nominal' ? 'Rp' : '%'}
                          </button>
                        ))}
                      </div>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={line.discountValue || ''}
                        onChange={(e) =>
                          updateCartItem(line.cartItemId, {
                            discountValue: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        placeholder="Diskon"
                        className="w-24 rounded-md border border-slate-300 px-2 py-1 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                      />
                    </div>

                    <div className="text-right">
                      {line.discountAmount > 0 && (
                        <div className="text-[11px] text-slate-400 line-through tabular-nums">
                          {formatRupiah(line.grossLine)}
                        </div>
                      )}
                      <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {formatRupiah(line.subtotal)}
                      </div>
                    </div>
                  </div>

                  {line.exceedsStock && (
                    <div className="flex items-start gap-1.5 rounded-md bg-red-50 px-2.5 py-2 text-[11px] font-medium text-red-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        Stok tidak mencukupi! Diminta{' '}
                        {formatNumberID(line.totalRequestedForProduct)}{' '}
                        {line.product.baseUnit}, tersedia{' '}
                        {formatNumberID(line.product.currentStockInBase)}{' '}
                        {line.product.baseUnit}.
                      </span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="space-y-3 border-t border-slate-200 bg-slate-50/70 p-4">
            <div className="space-y-1 text-xs tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Kotor</span>
                <span className="font-mono font-medium">
                  {formatRupiah(cartSummary.grossTotal)}
                </span>
              </div>
              {cartSummary.totalDiscount > 0 && (
                <div className="flex justify-between text-amber-700">
                  <span>Total Diskon Item</span>
                  <span className="font-mono font-medium">
                    -{formatRupiah(cartSummary.totalDiscount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-950">
                <span>Total Tagihan</span>
                <span className="font-mono">{formatRupiah(cartSummary.totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={openCheckoutModal}
              disabled={
                resolvedCart.length === 0 ||
                cartSummary.hasStockError ||
                cartSummary.hasInvalidQty
              }
              className="w-full rounded-lg bg-amber-600 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              {cartSummary.hasStockError
                ? 'Perbaiki Stok Melebihi Batas'
                : 'Proses Pembayaran'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal: Unit Selector when clicking a multi-unit product */}
      {unitPickerProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="min-w-0">
                <div className="font-mono text-xs text-slate-500">
                  {unitPickerProduct.sku}
                </div>
                <h3 className="truncate text-base font-bold text-slate-900">
                  Pilih Satuan — {unitPickerProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUnitPickerProduct(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 p-5">
              <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 tabular-nums">
                Stok tersedia:{' '}
                <strong className="text-slate-900">
                  {
                    formatStockDisplay(
                      unitPickerProduct.currentStockInBase,
                      unitPickerProduct.baseUnit,
                      unitPickerProduct.sellingUnits
                    ).combined
                  }
                </strong>
              </div>

              {unitPickerProduct.sellingUnits.map((unit) => {
                const maxAvailableInUnit =
                  unitPickerProduct.currentStockInBase / unit.conversionToBase;
                return (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => addProductUnitToCart(unitPickerProduct, unit)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left transition-colors hover:border-amber-500 hover:bg-amber-50/50"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {unit.unitName}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        1 {unit.unitName} = {formatNumberID(unit.conversionToBase)}{' '}
                        {unitPickerProduct.baseUnit} · Maks:{' '}
                        {formatNumberID(maxAvailableInUnit, 2)}
                      </div>
                    </div>
                    <div className="font-mono text-sm font-bold text-amber-700 tabular-nums">
                      {formatRupiah(unit.sellPrice)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Checkout & Payment */}
      {checkoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Konfirmasi Pembayaran
                </h3>
                <p className="text-xs text-slate-500">
                  Pelanggan: {customerName.trim() || 'Pelanggan Umum'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="rounded-xl bg-slate-900 px-5 py-4 text-white">
                <div className="text-xs text-slate-400">Total yang Harus Dibayar</div>
                <div className="mt-1 font-mono text-3xl font-bold text-amber-400 tabular-nums">
                  {formatRupiah(cartSummary.totalAmount)}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Metode Pembayaran
                </label>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'Tunai', icon: Banknote },
                      { id: 'Transfer Bank', icon: Building2 },
                      { id: 'QRIS', icon: QrCode },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border px-3 py-3 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-amber-600 bg-amber-50 text-amber-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{m.id}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {paymentMethod === 'Tunai' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Uang Diterima (Rp)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={cashReceivedInput}
                      onChange={(e) => setCashReceivedInput(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-base font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCashReceivedInput(String(cartSummary.totalAmount))
                      }
                      className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      Uang Pas
                    </button>
                    {QUICK_CASH_AMOUNTS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setCashReceivedInput(String(amt))}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-semibold text-slate-700 hover:bg-slate-100 tabular-nums"
                      >
                        {formatRupiah(amt)}
                      </button>
                    ))}
                  </div>

                  <div
                    className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                      isCashInsufficient
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    <span className="text-xs font-semibold">
                      {isCashInsufficient ? 'Uang Tunai Kurang' : 'Kembalian'}
                    </span>
                    <span className="font-mono text-lg font-bold tabular-nums">
                      {isCashInsufficient
                        ? formatRupiah(cartSummary.totalAmount - numericCashReceived)
                        : formatRupiah(changeAmount)}
                    </span>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Catatan / Referensi {paymentMethod} (Opsional)
                  </label>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder={
                      paymentMethod === 'Transfer Bank'
                        ? 'Contoh: BCA a.n. Budi / No. Ref'
                        : 'Contoh: QRIS GoPay / Dana'
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-5 py-4">
              <button
                type="button"
                onClick={() => setCheckoutModalOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmPayment}
                disabled={isCashInsufficient}
                className="rounded-lg bg-amber-600 px-5 py-2 text-sm font-bold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                Selesaikan & Cetak Nota
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
