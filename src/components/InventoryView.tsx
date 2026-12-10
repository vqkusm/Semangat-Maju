import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Product,
  ProductCategory,
  SellingUnit,
  StockInRecord,
  StoreProfile,
  Supplier,
  Transaction,
} from '../types/pos';
import {
  downloadExcelTemplate,
  exportFullJsonBackup,
  exportProductsToExcel,
  FullBackupData,
  importProductsFromExcel,
} from '../utils/excel';
import {
  formatNumberID,
  formatRupiah,
  formatStockDisplay,
  generateId,
  getStockStatus,
} from '../utils/formatters';

interface InventoryViewProps {
  products: Product[];
  suppliers: Supplier[];
  transactions: Transaction[];
  stockIns: StockInRecord[];
  storeProfile: StoreProfile;
  onSaveProduct: (product: Product, isNew: boolean) => void;
  onDeleteProduct: (productId: string) => void;
  onBulkUpdateProducts: (products: Product[]) => void;
  onRestoreBackup: (backup: FullBackupData) => void;
}

const DEFAULT_BASE_BY_CAT: Record<ProductCategory, string> = {
  Berat: 'gram',
  Panjang: 'cm',
  'Satuan/Volume': 'pcs',
};

export const InventoryView: React.FC<InventoryViewProps> = ({
  products,
  suppliers,
  transactions,
  stockIns,
  storeProfile,
  onSaveProduct,
  onDeleteProduct,
  onBulkUpdateProducts,
  onRestoreBackup,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | ProductCategory>(
    'Semua'
  );
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aman' | 'Menipis' | 'Habis'>(
    'Semua'
  );

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modal Add/Edit Product
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Berat');
  const [baseUnit, setBaseUnit] = useState('gram');
  const [currentStockInBase, setCurrentStockInBase] = useState('0');
  const [minStockAlertInBase, setMinStockAlertInBase] = useState('1000');
  const [sellingUnits, setSellingUnits] = useState<SellingUnit[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const status = getStockStatus(p);
      const matchesCat =
        categoryFilter === 'Semua' || p.category === categoryFilter;
      const matchesStatus = statusFilter === 'Semua' || status === statusFilter;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return matchesCat && matchesStatus && matchesSearch;
    });
  }, [products, searchQuery, categoryFilter, statusFilter]);

  const openCreateModal = () => {
    setEditingProductId(null);
    setSku('');
    setName('');
    setCategory('Berat');
    setBaseUnit('gram');
    setCurrentStockInBase('10000');
    setMinStockAlertInBase('2000');
    setSellingUnits([
      {
        id: generateId('unit'),
        unitName: 'Kg',
        conversionToBase: 1000,
        costPrice: 15000,
        sellPrice: 18500,
      },
      {
        id: generateId('unit'),
        unitName: 'Ons',
        conversionToBase: 100,
        costPrice: 1500,
        sellPrice: 2200,
      },
    ]);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProductId(product.id);
    setSku(product.sku);
    setName(product.name);
    setCategory(product.category);
    setBaseUnit(product.baseUnit);
    setCurrentStockInBase(String(product.currentStockInBase));
    setMinStockAlertInBase(String(product.minStockAlertInBase));
    setSellingUnits(product.sellingUnits.map((u) => ({ ...u })));
    setFormError(null);
    setModalOpen(true);
  };

  const handleCategoryChange = (nextCat: ProductCategory) => {
    setCategory(nextCat);
    if (!editingProductId) {
      setBaseUnit(DEFAULT_BASE_BY_CAT[nextCat]);
    }
  };

  const addUnitRow = () => {
    setSellingUnits((prev) => [
      ...prev,
      {
        id: generateId('unit'),
        unitName: '',
        conversionToBase: 1,
        costPrice: 0,
        sellPrice: 0,
      },
    ]);
  };

  const applyPresetUnits = (preset: 'berat' | 'panjang') => {
    if (preset === 'berat') {
      setCategory('Berat');
      setBaseUnit('gram');
      setSellingUnits([
        {
          id: generateId('unit'),
          unitName: 'Dus (10 Kg)',
          conversionToBase: 10000,
          costPrice: 0,
          sellPrice: 0,
        },
        {
          id: generateId('unit'),
          unitName: 'Kg',
          conversionToBase: 1000,
          costPrice: 0,
          sellPrice: 0,
        },
        {
          id: generateId('unit'),
          unitName: 'Ons',
          conversionToBase: 100,
          costPrice: 0,
          sellPrice: 0,
        },
      ]);
    } else {
      setCategory('Panjang');
      setBaseUnit('cm');
      setSellingUnits([
        {
          id: generateId('unit'),
          unitName: 'Roll (50m)',
          conversionToBase: 5000,
          costPrice: 0,
          sellPrice: 0,
        },
        {
          id: generateId('unit'),
          unitName: 'Meter',
          conversionToBase: 100,
          costPrice: 0,
          sellPrice: 0,
        },
      ]);
    }
  };

  const updateUnitRow = (
    unitId: string,
    field: keyof SellingUnit,
    value: string | number
  ) => {
    setSellingUnits((prev) =>
      prev.map((u) => (u.id === unitId ? { ...u, [field]: value } : u))
    );
  };

  const removeUnitRow = (unitId: string) => {
    setSellingUnits((prev) => prev.filter((u) => u.id !== unitId));
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSku = sku.trim().toUpperCase();
    const cleanName = name.trim();
    const cleanBase = baseUnit.trim();
    const stockNum = parseFloat(currentStockInBase);
    const minNum = parseFloat(minStockAlertInBase);

    if (!cleanSku || !cleanName || !cleanBase) {
      setFormError('Kode SKU, Nama Barang, dan Satuan Dasar wajib diisi.');
      return;
    }

    const duplicateSku = products.find(
      (p) => p.sku.toUpperCase() === cleanSku && p.id !== editingProductId
    );
    if (duplicateSku) {
      setFormError(`Kode SKU "${cleanSku}" sudah digunakan oleh ${duplicateSku.name}.`);
      return;
    }

    if (Number.isNaN(stockNum) || stockNum < 0 || Number.isNaN(minNum) || minNum < 0) {
      setFormError('Nilai stok dan batas minimum harus berupa angka >= 0.');
      return;
    }

    if (sellingUnits.length === 0) {
      setFormError('Minimal harus memiliki 1 satuan jual pada tabel konversi.');
      return;
    }

    for (const u of sellingUnits) {
      if (!u.unitName.trim() || u.conversionToBase <= 0) {
        setFormError('Setiap baris satuan wajib memiliki nama satuan dan konversi > 0.');
        return;
      }
      if (u.costPrice < 0 || u.sellPrice <= 0) {
        setFormError(`Harga jual satuan "${u.unitName}" harus lebih dari Rp 0.`);
        return;
      }
    }

    const savedProduct: Product = {
      id: editingProductId || generateId('prod'),
      sku: cleanSku,
      name: cleanName,
      category,
      baseUnit: cleanBase,
      currentStockInBase: stockNum,
      minStockAlertInBase: minNum,
      sellingUnits: sellingUnits.map((u) => ({
        ...u,
        unitName: u.unitName.trim(),
      })),
      updatedAt: new Date().toISOString(),
    };

    onSaveProduct(savedProduct, !editingProductId);
    setModalOpen(false);
    setFeedback({
      type: 'success',
      message: editingProductId
        ? `Produk "${savedProduct.name}" berhasil diperbarui.`
        : `Produk baru "${savedProduct.name}" berhasil ditambahkan.`,
    });
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const result = await importProductsFromExcel(file, products);
      onBulkUpdateProducts(result.mergedProducts);
      setFeedback({
        type: 'success',
        message: `Import Excel berhasil: ${result.addedCount} produk baru ditambahkan, ${result.updatedCount} produk diperbarui.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal membaca file Excel. Pastikan format sesuai template.',
      });
    }
  };

  const handleJsonRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FullBackupData;
      if (
        !parsed ||
        !Array.isArray(parsed.products) ||
        !Array.isArray(parsed.suppliers) ||
        !Array.isArray(parsed.transactions)
      ) {
        throw new Error('Struktur file backup JSON tidak valid.');
      }
      onRestoreBackup(parsed);
      setFeedback({
        type: 'success',
        message: `Restore JSON berhasil (${parsed.products.length} produk, ${parsed.transactions.length} transaksi).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal melakukan restore file JSON.',
      });
    }
  };

  const previewStock = formatStockDisplay(
    Math.max(0, parseFloat(currentStockInBase) || 0),
    baseUnit || 'unit',
    sellingUnits
  );

  const previewMinStock = formatStockDisplay(
    Math.max(0, parseFloat(minStockAlertInBase) || 0),
    baseUnit || 'unit',
    sellingUnits
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Inventaris, Konversi Satuan & Excel
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola stok berbasis satuan dasar, harga bertingkat (grosir hingga eceran), dan impor/ekspor Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Produk</span>
          </button>

          <button
            type="button"
            onClick={() => exportProductsToExcel(products)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>Export Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={() => excelInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Upload className="h-4 w-4 text-amber-600" />
            <span>Import Excel</span>
          </button>

          <button
            type="button"
            onClick={downloadExcelTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-slate-600" />
            <span>Template Excel</span>
          </button>

          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleExcelImport}
            className="hidden"
          />
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json"
            onChange={handleJsonRestore}
            className="hidden"
          />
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

      {/* Search, Filter & JSON Backup Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 xl:flex-row xl:items-center">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari SKU atau nama barang..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'Semua' | ProductCategory)
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-amber-500 focus:outline-none"
            >
              <option value="Semua">Semua Kategori</option>
              <option value="Berat">Kategori: Berat</option>
              <option value="Panjang">Kategori: Panjang</option>
              <option value="Satuan/Volume">Kategori: Satuan/Volume</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as 'Semua' | 'Aman' | 'Menipis' | 'Habis'
                )
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-amber-500 focus:outline-none"
            >
              <option value="Semua">Semua Status Stok</option>
              <option value="Aman">Status: Aman</option>
              <option value="Menipis">Status: Menipis</option>
              <option value="Habis">Status: Habis</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-slate-100 pt-3 xl:border-t-0 xl:pt-0">
          <button
            type="button"
            onClick={() =>
              exportFullJsonBackup({
                storeProfile,
                products,
                suppliers,
                transactions,
                stockIns,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
          >
            <DatabaseBackup className="h-3.5 w-3.5" />
            <span>Backup JSON</span>
          </button>
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Restore JSON</span>
          </button>
        </div>
      </div>

      {/* Product Inventory Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3.5">SKU & Nama Barang</th>
                <th className="px-4 py-3.5">Kategori</th>
                <th className="px-4 py-3.5">Stok Tersedia</th>
                <th className="px-4 py-3.5">Batas Min.</th>
                <th className="px-4 py-3.5">Harga Eceran Terkecil</th>
                <th className="px-4 py-3.5">Harga Grosir Terbesar</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-xs text-slate-500">
                    Tidak ada produk yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const status = getStockStatus(product);
                  const stockFmt = formatStockDisplay(
                    product.currentStockInBase,
                    product.baseUnit,
                    product.sellingUnits
                  );
                  const minFmt = formatStockDisplay(
                    product.minStockAlertInBase,
                    product.baseUnit,
                    product.sellingUnits
                  );
                  const sortedUnits = [...product.sellingUnits].sort(
                    (a, b) => a.conversionToBase - b.conversionToBase
                  );
                  const smallestUnit = sortedUnits[0];
                  const largestUnit = sortedUnits[sortedUnits.length - 1];

                  return (
                    <tr key={product.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-xs font-semibold text-slate-500">
                          {product.sku}
                        </div>
                        <div className="mt-0.5 font-semibold text-slate-900">
                          {product.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {product.sellingUnits.length} satuan:{' '}
                          {product.sellingUnits.map((u) => u.unitName).join(' · ')}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {product.category}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        <div className="text-xs font-bold text-slate-900">
                          {stockFmt.primary}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          ({stockFmt.secondary})
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        <div>{minFmt.primary}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          ({minFmt.secondary})
                        </div>
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        {smallestUnit ? (
                          <div>
                            <div className="font-mono text-xs font-semibold text-slate-900">
                              {formatRupiah(smallestUnit.sellPrice)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              per {smallestUnit.unitName}
                            </div>
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        {largestUnit ? (
                          <div>
                            <div className="font-mono text-xs font-semibold text-slate-900">
                              {formatRupiah(largestUnit.sellPrice)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              per {largestUnit.unitName}
                            </div>
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${
                            status === 'Aman'
                              ? 'bg-emerald-50 text-emerald-700'
                              : status === 'Menipis'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700"
                            title="Edit Produk"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(product)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                            title="Hapus Produk"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveForm}
            className="my-6 w-full max-w-4xl rounded-xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {editingProductId
                    ? 'Edit Produk & Konversi Satuan'
                    : 'Tambah Produk Baru'}
                </h3>
                <p className="text-xs text-slate-500">
                  Atur satuan dasar dan harga jual bertingkat untuk eceran maupun grosir.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[72vh] space-y-6 overflow-y-auto p-6">
              {formError && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Kode SKU *
                  </label>
                  <input
                    type="text"
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="Contoh: PKU-5CM"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nama Barang *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Paku Kayu 5 cm"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Kategori *
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      handleCategoryChange(e.target.value as ProductCategory)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="Berat">Berat</option>
                    <option value="Panjang">Panjang</option>
                    <option value="Satuan/Volume">Satuan/Volume</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Satuan Dasar *
                  </label>
                  <input
                    type="text"
                    required
                    value={baseUnit}
                    onChange={(e) => setBaseUnit(e.target.value)}
                    placeholder="gram / cm / kg / pcs"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                  />
                  <div className="mt-1 text-[11px] text-slate-500">
                    Rekomendasi: gram (Berat), cm (Panjang), pcs/kg (Satuan)
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Stok Saat Ini ({baseUnit || 'dasar'}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={currentStockInBase}
                    onChange={(e) => setCurrentStockInBase(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                  />
                  <div className="mt-1 text-[11px] font-medium text-amber-700 tabular-nums">
                    Setara: {previewStock.combined}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Batas Minimum Peringatan ({baseUnit || 'dasar'}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={minStockAlertInBase}
                    onChange={(e) => setMinStockAlertInBase(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                  />
                  <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                    Setara: {previewMinStock.combined}
                  </div>
                </div>
              </div>

              {/* Dynamic Multi-Unit & Tiered Pricing Builder */}
              <div className="space-y-3 border-t border-slate-200 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Tabel Konversi & Harga Bertingkat
                    </h4>
                    <p className="text-xs text-slate-500">
                      Tentukan nilai konversi tiap satuan ke <strong>{baseUnit || 'satuan dasar'}</strong> (misal: 1 Kg = 1000 gram, 1 Ons = 100 gram).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => applyPresetUnits('berat')}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Preset Berat (Dus/Kg/Ons)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPresetUnits('panjang')}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Preset Panjang (Roll/Meter)
                    </button>
                    <button
                      type="button"
                      onClick={addUnitRow}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Tambah Satuan</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5">Nama Satuan</th>
                        <th className="px-3 py-2.5">
                          Konversi (per {baseUnit || 'dasar'})
                        </th>
                        <th className="px-3 py-2.5">Harga Modal / HPP (Rp)</th>
                        <th className="px-3 py-2.5">Harga Jual (Rp)</th>
                        <th className="px-3 py-2.5 text-right">Margin</th>
                        <th className="px-3 py-2.5 text-right">Hapus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sellingUnits.map((unit) => {
                        const margin =
                          unit.sellPrice > 0
                            ? ((unit.sellPrice - unit.costPrice) / unit.sellPrice) * 100
                            : 0;
                        return (
                          <tr key={unit.id}>
                            <td className="p-2.5">
                              <input
                                type="text"
                                required
                                value={unit.unitName}
                                onChange={(e) =>
                                  updateUnitRow(unit.id, 'unitName', e.target.value)
                                }
                                placeholder="Contoh: Dus (10 Kg)"
                                className="w-full min-w-[140px] rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min="0.01"
                                step="any"
                                required
                                value={unit.conversionToBase}
                                onChange={(e) =>
                                  updateUnitRow(
                                    unit.id,
                                    'conversionToBase',
                                    Math.max(0, parseFloat(e.target.value) || 0)
                                  )
                                }
                                className="w-28 rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                required
                                value={unit.costPrice}
                                onChange={(e) =>
                                  updateUnitRow(
                                    unit.id,
                                    'costPrice',
                                    Math.max(0, parseFloat(e.target.value) || 0)
                                  )
                                }
                                className="w-32 rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min="1"
                                step="any"
                                required
                                value={unit.sellPrice}
                                onChange={(e) =>
                                  updateUnitRow(
                                    unit.id,
                                    'sellPrice',
                                    Math.max(0, parseFloat(e.target.value) || 0)
                                  )
                                }
                                className="w-32 rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5 text-right font-mono tabular-nums">
                              <span
                                className={
                                  margin >= 10
                                    ? 'text-emerald-700 font-semibold'
                                    : margin > 0
                                    ? 'text-amber-700 font-semibold'
                                    : 'text-red-600 font-semibold'
                                }
                              >
                                {formatNumberID(margin, 1)}%
                              </span>
                            </td>
                            <td className="p-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => removeUnitRow(unit.id)}
                                disabled={sellingUnits.length <= 1}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                                title="Hapus satuan"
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

            <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 px-5 py-2 text-sm font-bold text-white hover:bg-amber-700"
              >
                {editingProductId ? 'Simpan Perubahan' : 'Simpan Produk Baru'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              Hapus Produk dari Inventaris?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Anda yakin ingin menghapus <strong>{deleteTarget.name}</strong> (
              <span className="font-mono">{deleteTarget.sku}</span>)? Riwayat transaksi lama tetap tersimpan aman.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProduct(deleteTarget.id);
                  setFeedback({
                    type: 'success',
                    message: `Produk "${deleteTarget.name}" telah dihapus.`,
                  });
                  setDeleteTarget(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                Ya, Hapus Produk
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
