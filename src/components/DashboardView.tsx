import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  PackageCheck,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { NavSection, Product, Transaction } from '../types/pos';
import { calculateTransactionFinancials, isSameDay } from '../utils/calculations';
import {
  formatDateTimeID,
  formatNumberID,
  formatRupiah,
  formatStockDisplay,
  getStockStatus,
} from '../utils/formatters';

interface DashboardViewProps {
  products: Product[];
  transactions: Transaction[];
  onNavigate: (section: NavSection) => void;
  onRestockProduct: (productId: string) => void;
  onViewTransaction: (transaction: Transaction) => void;
}

type CalcMode = 'berat' | 'panjang';

const WEIGHT_UNITS = [
  { id: 'ton', label: 'Ton', factorToBase: 1_000_000, note: '1.000 Kg' },
  { id: 'kuintal', label: 'Kuintal', factorToBase: 100_000, note: '100 Kg' },
  { id: 'kg', label: 'Kilogram (Kg)', factorToBase: 1_000, note: '10 Ons' },
  { id: 'ons', label: 'Ons', factorToBase: 100, note: '100 Gram' },
  { id: 'gram', label: 'Gram', factorToBase: 1, note: 'Satuan dasar' },
];

const LENGTH_UNITS = [
  { id: 'roll100', label: 'Roll (100m)', factorToBase: 10_000, note: '100 Meter' },
  { id: 'roll50', label: 'Roll (50m)', factorToBase: 5_000, note: '50 Meter' },
  { id: 'batang4', label: 'Batang (4m)', factorToBase: 400, note: '4 Meter' },
  { id: 'meter', label: 'Meter (m)', factorToBase: 100, note: '100 Cm' },
  { id: 'cm', label: 'Centimeter (cm)', factorToBase: 1, note: 'Satuan dasar' },
  { id: 'mm', label: 'Milimeter (mm)', factorToBase: 0.1, note: '0,1 Cm' },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  products,
  transactions,
  onNavigate,
  onRestockProduct,
  onViewTransaction,
}) => {
  const [calcMode, setCalcMode] = useState<CalcMode>('berat');
  const [calcValue, setCalcValue] = useState<string>('2.5');
  const [calcUnitId, setCalcUnitId] = useState<string>('kg');

  const todayStats = useMemo(() => {
    const today = new Date();
    let omzetHariIni = 0;
    let labaHariIni = 0;
    let jumlahTransaksiHariIni = 0;

    for (const trx of transactions) {
      if (isSameDay(trx.date, today)) {
        const fin = calculateTransactionFinancials(trx);
        omzetHariIni += fin.netRevenue;
        labaHariIni += fin.grossProfit;
        jumlahTransaksiHariIni += 1;
      }
    }

    return { omzetHariIni, labaHariIni, jumlahTransaksiHariIni };
  }, [transactions]);

  const lowStockProducts = useMemo(() => {
    return products
      .filter((p) => p.currentStockInBase <= p.minStockAlertInBase)
      .sort((a, b) => {
        const ratioA = a.minStockAlertInBase > 0 ? a.currentStockInBase / a.minStockAlertInBase : 0;
        const ratioB = b.minStockAlertInBase > 0 ? b.currentStockInBase / b.minStockAlertInBase : 0;
        return ratioA - ratioB;
      });
  }, [products]);

  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);
  }, [transactions]);

  const activeUnits = calcMode === 'berat' ? WEIGHT_UNITS : LENGTH_UNITS;
  const currentUnit =
    activeUnits.find((u) => u.id === calcUnitId) || activeUnits[0];
  const numericInput = parseFloat(calcValue.replace(',', '.'));
  const validInput = Number.isFinite(numericInput) && numericInput >= 0 ? numericInput : 0;
  const baseValue = validInput * currentUnit.factorToBase;

  const handleSwitchCalcMode = (mode: CalcMode) => {
    setCalcMode(mode);
    setCalcUnitId(mode === 'berat' ? 'kg' : 'roll50');
    setCalcValue(mode === 'berat' ? '2.5' : '1');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard & Pemantauan Stok
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ringkasan penjualan harian, peringatan stok menipis, dan konversi satuan toko bangunan.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('pos')}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-amber-700 whitespace-nowrap shrink-0"
        >
          <ShoppingCart className="h-4 w-4" />
          <span>Buka Kasir (POS)</span>
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Omzet Hari Ini
            </span>
            <span className="rounded-lg bg-amber-50 p-2 text-amber-700">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(todayStats.omzetHariIni)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {todayStats.jumlahTransaksiHariIni} transaksi hari ini
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Laba Bersih Hari Ini
            </span>
            <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {formatRupiah(todayStats.labaHariIni)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Omzet dikurangi HPP modal barang
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total Item Produk
            </span>
            <span className="rounded-lg bg-slate-100 p-2 text-slate-700">
              <PackageCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {products.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Terdaftar dalam katalog multi-satuan
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Stok Menipis / Habis
            </span>
            <span
              className={`rounded-lg p-2 ${
                lowStockProducts.length > 0
                  ? 'bg-red-50 text-red-600'
                  : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div
            className={`mt-3 font-mono text-2xl font-bold tabular-nums ${
              lowStockProducts.length > 0 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {lowStockProducts.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {lowStockProducts.length > 0
              ? 'Perlu segera restock dari supplier'
              : 'Semua stok berada di batas aman'}
          </div>
        </div>
      </div>

      {/* Main Content Split: Low Stock Alerts + Unit Conversion Calculator */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Peringatan Stok Hampir Habis */}
        <div className="rounded-xl border border-slate-200 bg-white xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <AlertTriangle
                className={`h-5 w-5 ${
                  lowStockProducts.length > 0 ? 'text-red-600' : 'text-emerald-600'
                }`}
              />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Peringatan Stok Hampir Habis
                </h2>
                <p className="text-xs text-slate-500">
                  Barang dengan stok sama dengan atau di bawah batas minimum
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap"
            >
              Lihat Semua Inventaris →
            </button>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <PackageCheck className="mx-auto h-10 w-10 text-emerald-500" />
              <div className="mt-3 text-sm font-semibold text-slate-900">
                Stok Semua Barang Aman
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Belum ada barang yang menyentuh batas minimum peringatan stok.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowStockProducts.map((product) => {
                const status = getStockStatus(product);
                const stockDisplay = formatStockDisplay(
                  product.currentStockInBase,
                  product.baseUnit,
                  product.sellingUnits
                );
                const minDisplay = formatStockDisplay(
                  product.minStockAlertInBase,
                  product.baseUnit,
                  product.sellingUnits
                );

                return (
                  <div
                    key={product.id}
                    className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          {product.sku}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${
                            status === 'Habis'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {status === 'Habis' ? 'Stok Habis' : 'Stok Menipis'}
                        </span>
                      </div>
                      <div className="truncate text-sm font-bold text-slate-900">
                        {product.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
                        <span>
                          Sisa:{' '}
                          <strong className="text-red-600">
                            {stockDisplay.combined}
                          </strong>
                        </span>
                        <span>Batas Min: {minDisplay.combined}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRestockProduct(product.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      <span>Restock Sekarang</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Kalkulator Konversi Satuan */}
        <div className="rounded-xl border border-slate-200 bg-white xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <Calculator className="h-5 w-5 text-amber-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Kalkulator Konversi Satuan
                </h2>
                <p className="text-xs text-slate-500">
                  Cek cepat standar berat (1 Ons = 100g) & panjang
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4 p-5">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleSwitchCalcMode('berat')}
                className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                  calcMode === 'berat'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Satuan Berat (Kg / Ons)
              </button>
              <button
                type="button"
                onClick={() => handleSwitchCalcMode('panjang')}
                className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                  calcMode === 'panjang'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Satuan Panjang (Roll / m)
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nilai Jumlah
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={calcValue}
                  onChange={(e) => setCalcValue(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  placeholder="Contoh: 2.5"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Dari Satuan
                </label>
                <select
                  value={currentUnit.id}
                  onChange={(e) => setCalcUnitId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                >
                  {activeUnits.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200">
              <div className="bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-600">
                Hasil Konversi Setara
              </div>
              <div className="divide-y divide-slate-100">
                {activeUnits.map((unit) => {
                  const converted = baseValue / unit.factorToBase;
                  const isSource = unit.id === currentUnit.id;
                  return (
                    <div
                      key={unit.id}
                      className={`flex items-center justify-between px-3.5 py-2.5 text-xs ${
                        isSource ? 'bg-amber-50/60 font-semibold' : 'bg-white'
                      }`}
                    >
                      <div>
                        <span className="text-slate-900">{unit.label}</span>
                        <span className="ml-2 text-slate-400">({unit.note})</span>
                      </div>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatNumberID(converted, 4)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Transactions Quick Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Transaksi Penjualan Terbaru
            </h2>
            <p className="text-xs text-slate-500">
              5 transaksi terakhir yang tercatat di kasir
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="text-xs font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap"
          >
            Semua Riwayat →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-5 py-3">No. Invoice</th>
                <th className="px-5 py-3">Waktu</th>
                <th className="px-5 py-3">Pelanggan</th>
                <th className="px-5 py-3">Metode</th>
                <th className="px-5 py-3 text-right">Omzet Bersih</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentTransactions.map((trx) => {
                const fin = calculateTransactionFinancials(trx);
                return (
                  <tr key={trx.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900">
                      {trx.invoiceNumber}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateTimeID(trx.date)}
                    </td>
                    <td className="px-5 py-3 text-xs font-medium text-slate-900">
                      {trx.customerName}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {trx.paymentMethod}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(fin.netRevenue)}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold ${
                          trx.status === 'Selesai'
                            ? 'bg-emerald-50 text-emerald-700'
                            : trx.status === 'Retur Sebagian'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {trx.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onViewTransaction(trx)}
                        className="text-xs font-semibold text-amber-700 hover:text-amber-800"
                      >
                        Lihat Struk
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
  );
};
