import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Product,
  StockInItem,
  StockInRecord,
  Supplier,
} from '../types/pos';
import {
  formatDateOnlyID,
  formatNumberID,
  formatRupiah,
  formatStockDisplay,
  generateId,
  generateInvoiceNumber,
} from '../utils/formatters';

interface StockInViewProps {
  products: Product[];
  suppliers: Supplier[];
  stockIns: StockInRecord[];
  preselectedProductId: string | null;
  onClearPreselectedProduct: () => void;
  onRecordStockIn: (record: StockInRecord) => void;
  onSaveSupplier: (supplier: Supplier, isNew: boolean) => void;
  onDeleteSupplier: (supplierId: string) => void;
}

interface DraftStockInLine {
  id: string;
  productId: string;
  sellingUnitId: string;
  qty: string;
  unitCostPrice: string;
  updateProductCost: boolean;
}

export const StockInView: React.FC<StockInViewProps> = ({
  products,
  suppliers,
  stockIns,
  preselectedProductId,
  onClearPreselectedProduct,
  onRecordStockIn,
  onSaveSupplier,
  onDeleteSupplier,
}) => {
  const [activeTab, setActiveTab] = useState<'stock-in' | 'suppliers'>('stock-in');

  // Stock-In Form State
  const [supplierId, setSupplierId] = useState<string>(suppliers[0]?.id || '');
  const [invoiceNumber, setInvoiceNumber] = useState<string>(() =>
    generateInvoiceNumber('SJ')
  );
  const [stockDate, setStockDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftStockInLine[]>(() => {
    const firstProd = products[0];
    const firstUnit = firstProd?.sellingUnits[0];
    return firstProd && firstUnit
      ? [
          {
            id: generateId('siline'),
            productId: firstProd.id,
            sellingUnitId: firstUnit.id,
            qty: '1',
            unitCostPrice: String(firstUnit.costPrice),
            updateProductCost: true,
          },
        ]
      : [];
  });
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Supplier Management State
  const [supplierSearch, setSupplierSearch] = useState('');
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supNotes, setSupNotes] = useState('');
  const [deleteSupplierTarget, setDeleteSupplierTarget] = useState<Supplier | null>(
    null
  );

  // Sync preselectedProductId from Dashboard "Restock Sekarang"
  useEffect(() => {
    if (!preselectedProductId) return;
    const prod = products.find((p) => p.id === preselectedProductId);
    if (prod && prod.sellingUnits.length > 0) {
      const largestUnit = [...prod.sellingUnits].sort(
        (a, b) => b.conversionToBase - a.conversionToBase
      )[0];
      setActiveTab('stock-in');
      setLines([
        {
          id: generateId('siline'),
          productId: prod.id,
          sellingUnitId: largestUnit.id,
          qty: '1',
          unitCostPrice: String(largestUnit.costPrice),
          updateProductCost: true,
        },
      ]);
      setFeedback({
        type: 'success',
        message: `Produk "${prod.name}" telah dipilih untuk restock. Masukkan jumlah dan pilih supplier.`,
      });
    }
    onClearPreselectedProduct();
  }, [preselectedProductId, products, onClearPreselectedProduct]);

  // Keep supplierId valid if suppliers change
  useEffect(() => {
    if (suppliers.length > 0 && !suppliers.some((s) => s.id === supplierId)) {
      setSupplierId(suppliers[0].id);
    }
  }, [suppliers, supplierId]);

  const addDraftLine = () => {
    const firstProd = products[0];
    if (!firstProd) return;
    const firstUnit = firstProd.sellingUnits[0];
    setLines((prev) => [
      ...prev,
      {
        id: generateId('siline'),
        productId: firstProd.id,
        sellingUnitId: firstUnit?.id || '',
        qty: '1',
        unitCostPrice: String(firstUnit?.costPrice || 0),
        updateProductCost: true,
      },
    ]);
  };

  const handleLineProductChange = (lineId: string, nextProductId: string) => {
    const prod = products.find((p) => p.id === nextProductId);
    const defaultUnit = prod
      ? [...prod.sellingUnits].sort(
          (a, b) => b.conversionToBase - a.conversionToBase
        )[0]
      : undefined;

    setLines((prev) =>
      prev.map((line) =>
        line.id === lineId
          ? {
              ...line,
              productId: nextProductId,
              sellingUnitId: defaultUnit?.id || '',
              unitCostPrice: String(defaultUnit?.costPrice || 0),
            }
          : line
      )
    );
  };

  const handleLineUnitChange = (lineId: string, nextUnitId: string) => {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const prod = products.find((p) => p.id === line.productId);
        const unit = prod?.sellingUnits.find((u) => u.id === nextUnitId);
        return {
          ...line,
          sellingUnitId: nextUnitId,
          unitCostPrice: unit ? String(unit.costPrice) : line.unitCostPrice,
        };
      })
    );
  };

  const updateLineField = (
    lineId: string,
    patch: Partial<DraftStockInLine>
  ) => {
    setLines((prev) =>
      prev.map((l) => (l.id === lineId ? { ...l, ...patch } : l))
    );
  };

  const removeLine = (lineId: string) => {
    setLines((prev) => prev.filter((l) => l.id !== lineId));
  };

  const totalDraftCost = useMemo(() => {
    return lines.reduce((acc, line) => {
      const q = Math.max(0, parseFloat(line.qty) || 0);
      const cost = Math.max(0, parseFloat(line.unitCostPrice) || 0);
      return acc + Math.round(q * cost);
    }, 0);
  }, [lines]);

  const handleSubmitStockIn = (e: React.FormEvent) => {
    e.preventDefault();
    const supplier = suppliers.find((s) => s.id === supplierId);
    if (!supplier) {
      setFeedback({
        type: 'error',
        message: 'Pilih supplier terlebih dahulu atau tambahkan supplier baru.',
      });
      return;
    }

    if (lines.length === 0) {
      setFeedback({
        type: 'error',
        message: 'Tambahkan minimal 1 barang yang akan di-restock.',
      });
      return;
    }

    const items: StockInItem[] = [];
    for (const line of lines) {
      const prod = products.find((p) => p.id === line.productId);
      const unit = prod?.sellingUnits.find((u) => u.id === line.sellingUnitId);
      const qtyNum = parseFloat(line.qty);
      const costNum = parseFloat(line.unitCostPrice);

      if (!prod || !unit) {
        setFeedback({
          type: 'error',
          message: 'Produk atau satuan pada salah satu baris tidak valid.',
        });
        return;
      }
      if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
        setFeedback({
          type: 'error',
          message: `Jumlah masuk untuk "${prod.name}" harus lebih dari 0.`,
        });
        return;
      }
      if (!Number.isFinite(costNum) || costNum < 0) {
        setFeedback({
          type: 'error',
          message: `Harga modal untuk "${prod.name}" tidak valid.`,
        });
        return;
      }

      const totalBaseAdded = qtyNum * unit.conversionToBase;
      items.push({
        id: generateId('sii'),
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        sellingUnitId: unit.id,
        unitName: unit.unitName,
        conversionToBase: unit.conversionToBase,
        qty: qtyNum,
        totalBaseAdded,
        unitCostPrice: Math.round(costNum),
        subtotalCost: Math.round(qtyNum * costNum),
        updateProductCost: line.updateProductCost,
      });
    }

    const record: StockInRecord = {
      id: generateId('si'),
      invoiceNumber: invoiceNumber.trim() || generateInvoiceNumber('SJ'),
      date: new Date(`${stockDate}T10:00:00`).toISOString(),
      supplierId: supplier.id,
      supplierName: supplier.name,
      notes: notes.trim(),
      items,
      totalCost: items.reduce((sum, i) => sum + i.subtotalCost, 0),
    };

    onRecordStockIn(record);
    setInvoiceNumber(generateInvoiceNumber('SJ'));
    setNotes('');
    setFeedback({
      type: 'success',
      message: `Stok masuk (${record.invoiceNumber}) berhasil dicatat. Saldo inventaris otomatis bertambah.`,
    });
  };

  // Supplier Modal Handlers
  const openCreateSupplier = () => {
    setEditingSupplierId(null);
    setSupName('');
    setSupPhone('');
    setSupAddress('');
    setSupNotes('');
    setSupplierModalOpen(true);
  };

  const openEditSupplier = (s: Supplier) => {
    setEditingSupplierId(s.id);
    setSupName(s.name);
    setSupPhone(s.phone);
    setSupAddress(s.address);
    setSupNotes(s.notes);
    setSupplierModalOpen(true);
  };

  const handleSaveSupplierForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    const saved: Supplier = {
      id: editingSupplierId || generateId('sup'),
      name: supName.trim(),
      phone: supPhone.trim(),
      address: supAddress.trim(),
      notes: supNotes.trim(),
    };
    onSaveSupplier(saved, !editingSupplierId);
    setSupplierModalOpen(false);
    setFeedback({
      type: 'success',
      message: editingSupplierId
        ? `Data supplier "${saved.name}" diperbarui.`
        : `Supplier baru "${saved.name}" ditambahkan.`,
    });
  };

  const filteredSuppliers = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q)
    );
  }, [suppliers, supplierSearch]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Stok Masuk & Database Supplier
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Catat barang masuk dari supplier dengan konversi satuan otomatis dan pembaruan HPP.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('stock-in')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === 'stock-in'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PackagePlus className="h-4 w-4" />
            <span>Catat Stok Masuk</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('suppliers')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === 'suppliers'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="h-4 w-4" />
            <span>Database Supplier ({suppliers.length})</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {activeTab === 'stock-in' ? (
        <div className="space-y-6">
          {/* Form Catat Stok Masuk */}
          <form
            onSubmit={handleSubmitStockIn}
            className="rounded-xl border border-slate-200 bg-white"
          >
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Formulir Penerimaan Barang (Restock)
              </h2>
              <p className="text-xs text-slate-500">
                Contoh: Masuk 5 Dus (10 Kg) otomatis menambah 50.000 gram ke inventaris.
              </p>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Pilih Supplier *
                  </label>
                  <select
                    required
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                  >
                    {suppliers.length === 0 && (
                      <option value="">Belum ada supplier</option>
                    )}
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    No. Nota / Surat Jalan *
                  </label>
                  <input
                    type="text"
                    required
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tanggal Masuk *
                  </label>
                  <input
                    type="date"
                    required
                    value={stockDate}
                    onChange={(e) => setStockDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Catatan Pengiriman (Opsional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contoh: Kirim via ekspedisi pagi"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Daftar Barang Masuk
                  </span>
                  <button
                    type="button"
                    onClick={addDraftLine}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah Baris Barang</span>
                  </button>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5">Produk</th>
                        <th className="px-3 py-2.5">Satuan Masuk</th>
                        <th className="px-3 py-2.5">Jumlah</th>
                        <th className="px-3 py-2.5">Penambahan Dasar</th>
                        <th className="px-3 py-2.5">Harga Modal / Unit (Rp)</th>
                        <th className="px-3 py-2.5">Update HPP</th>
                        <th className="px-3 py-2.5 text-right">Subtotal</th>
                        <th className="px-3 py-2.5 text-right">Hapus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {lines.map((line) => {
                        const prod = products.find((p) => p.id === line.productId);
                        const unit = prod?.sellingUnits.find(
                          (u) => u.id === line.sellingUnitId
                        );
                        const qtyNum = Math.max(0, parseFloat(line.qty) || 0);
                        const costNum = Math.max(
                          0,
                          parseFloat(line.unitCostPrice) || 0
                        );
                        const addedBase = unit ? qtyNum * unit.conversionToBase : 0;

                        return (
                          <tr key={line.id}>
                            <td className="p-2.5">
                              <select
                                value={line.productId}
                                onChange={(e) =>
                                  handleLineProductChange(line.id, e.target.value)
                                }
                                className="w-full min-w-[200px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-amber-500 focus:outline-none"
                              >
                                {products.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    [{p.sku}] {p.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-2.5">
                              <select
                                value={line.sellingUnitId}
                                onChange={(e) =>
                                  handleLineUnitChange(line.id, e.target.value)
                                }
                                className="w-full min-w-[140px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
                              >
                                {prod?.sellingUnits.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {u.unitName} ({formatNumberID(u.conversionToBase)}{' '}
                                    {prod.baseUnit})
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min="0.01"
                                step="any"
                                value={line.qty}
                                onChange={(e) =>
                                  updateLineField(line.id, { qty: e.target.value })
                                }
                                className="w-20 rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5 font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                              +{formatNumberID(addedBase)} {prod?.baseUnit}
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={line.unitCostPrice}
                                onChange={(e) =>
                                  updateLineField(line.id, {
                                    unitCostPrice: e.target.value,
                                  })
                                }
                                className="w-32 rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={line.updateProductCost}
                                  onChange={(e) =>
                                    updateLineField(line.id, {
                                      updateProductCost: e.target.checked,
                                    })
                                  }
                                  className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                                />
                                <span>Ya</span>
                              </label>
                            </td>
                            <td className="p-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatRupiah(qtyNum * costNum)}
                            </td>
                            <td className="p-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => removeLine(line.id)}
                                disabled={lines.length <= 1}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-slate-50 px-5 py-4">
              <div className="text-sm">
                <span className="text-slate-600">Total Pembelian Modal: </span>
                <span className="font-mono text-lg font-bold text-slate-950 tabular-nums">
                  {formatRupiah(totalDraftCost)}
                </span>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-700"
              >
                <PackagePlus className="h-4 w-4" />
                <span>Simpan Stok Masuk</span>
              </button>
            </div>
          </form>

          {/* Riwayat Stok Masuk */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Riwayat Pembelian & Stok Masuk
              </h2>
              <p className="text-xs text-slate-500">
                Catatan pengiriman barang dari supplier yang telah masuk ke inventaris
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">No. Nota</th>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3">Rincian Barang Masuk</th>
                    <th className="px-4 py-3 text-right">Total Nilai Modal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stockIns.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-6 py-10 text-center text-xs text-slate-500"
                      >
                        Belum ada riwayat stok masuk yang tercatat.
                      </td>
                    </tr>
                  ) : (
                    [...stockIns]
                      .sort(
                        (a, b) =>
                          new Date(b.date).getTime() - new Date(a.date).getTime()
                      )
                      .map((rec) => (
                        <tr key={rec.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatDateOnlyID(rec.date)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                            {rec.invoiceNumber}
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-xs font-semibold text-slate-900">
                              {rec.supplierName}
                            </div>
                            {rec.notes && (
                              <div className="text-[11px] text-slate-500">
                                {rec.notes}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">
                            <div className="space-y-1">
                              {rec.items.map((item) => {
                                const prod = products.find(
                                  (p) => p.id === item.productId
                                );
                                const baseDisplay = prod
                                  ? formatStockDisplay(
                                      item.totalBaseAdded,
                                      prod.baseUnit,
                                      prod.sellingUnits
                                    ).secondary
                                  : `${formatNumberID(item.totalBaseAdded)} unit`;
                                return (
                                  <div key={item.id} className="tabular-nums">
                                    <strong>{item.productName}</strong> —{' '}
                                    {formatNumberID(item.qty)} {item.unitName} (+
                                    {baseDisplay})
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatRupiah(rec.totalCost)}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Database Supplier Tab */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={supplierSearch}
                onChange={(e) => setSupplierSearch(e.target.value)}
                placeholder="Cari nama supplier, nomor HP, atau alamat..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={openCreateSupplier}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Supplier</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredSuppliers.map((sup) => (
              <div
                key={sup.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      {sup.name}
                    </h3>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditSupplier(sup)}
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-amber-700"
                        title="Edit Supplier"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteSupplierTarget(sup)}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Hapus Supplier"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 font-mono text-xs font-semibold text-amber-700">
                    HP/WA: {sup.phone || '-'}
                  </div>
                  <div className="mt-2 text-xs text-slate-600">
                    {sup.address || 'Alamat belum diisi'}
                  </div>
                  {sup.notes && (
                    <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                      {sup.notes}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Add / Edit Supplier */}
      {supplierModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSaveSupplierForm}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingSupplierId ? 'Edit Data Supplier' : 'Tambah Supplier Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Supplier *
                </label>
                <input
                  type="text"
                  required
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  placeholder="Contoh: PT Indocement Distribusi Jaya"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  No. HP / WhatsApp
                </label>
                <input
                  type="text"
                  value={supPhone}
                  onChange={(e) => setSupPhone(e.target.value)}
                  placeholder="0812-xxxx-xxxx"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Alamat Gudang / Kantor
                </label>
                <textarea
                  rows={2}
                  value={supAddress}
                  onChange={(e) => setSupAddress(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Catatan Supplier
                </label>
                <input
                  type="text"
                  value={supNotes}
                  onChange={(e) => setSupNotes(e.target.value)}
                  placeholder="Jadwal kirim, tempo pembayaran, dll."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 px-5 py-4">
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-bold text-white hover:bg-amber-700"
              >
                Simpan Supplier
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Supplier */}
      {deleteSupplierTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              Hapus Supplier?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Hapus <strong>{deleteSupplierTarget.name}</strong> dari database supplier?
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteSupplierTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSupplier(deleteSupplierTarget.id);
                  setDeleteSupplierTarget(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                Hapus Supplier
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
