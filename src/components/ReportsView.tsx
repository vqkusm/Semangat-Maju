import React, { useMemo, useState } from 'react';
import {
  Award,
  Banknote,
  FileSpreadsheet,
  RotateCcw,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { PaymentMethod, Transaction } from '../types/pos';
import {
  calculateItemFinancials,
  calculateTransactionFinancials,
  isSameDay,
} from '../utils/calculations';
import { exportFinancialReportToExcel } from '../utils/excel';
import { formatNumberID, formatRupiah } from '../utils/formatters';

interface ReportsViewProps {
  transactions: Transaction[];
}

type DateFilterPeriod = 'today' | '7days' | 'month' | 'all';

const PERIOD_LABELS: Record<DateFilterPeriod, string> = {
  today: 'Hari Ini',
  '7days': '7 Hari Terakhir',
  month: 'Bulan Ini',
  all: 'Semua Waktu',
};

export const ReportsView: React.FC<ReportsViewProps> = ({ transactions }) => {
  const [period, setPeriod] = useState<DateFilterPeriod>('all');

  const filteredTransactions = useMemo(() => {
    const now = new Date();
    return transactions.filter((trx) => {
      const d = new Date(trx.date);
      if (period === 'today') {
        return isSameDay(trx.date, now);
      }
      if (period === '7days') {
        const sevenDaysAgo = new Date(now);
        sevenDaysAgo.setDate(now.getDate() - 6);
        sevenDaysAgo.setHours(0, 0, 0, 0);
        return d >= sevenDaysAgo;
      }
      if (period === 'month') {
        return (
          d.getFullYear() === now.getFullYear() &&
          d.getMonth() === now.getMonth()
        );
      }
      return true;
    });
  }, [transactions, period]);

  const reportData = useMemo(() => {
    let grossRevenue = 0;
    let totalRefunds = 0;
    let netRevenue = 0;
    let totalHpp = 0;
    let returnCases = 0;

    const paymentBreakdown: Record<
      PaymentMethod,
      { count: number; netTotal: number }
    > = {
      Tunai: { count: 0, netTotal: 0 },
      'Transfer Bank': { count: 0, netTotal: 0 },
      QRIS: { count: 0, netTotal: 0 },
    };

    const productAgg = new Map<
      string,
      {
        productId: string;
        sku: string;
        name: string;
        baseUnit: string;
        totalBaseSold: number;
        unitCounts: Record<string, number>;
        revenue: number;
        hpp: number;
        profit: number;
      }
    >();

    for (const trx of filteredTransactions) {
      const fin = calculateTransactionFinancials(trx);
      grossRevenue += fin.grossRevenue;
      totalRefunds += fin.totalRefunded;
      netRevenue += fin.netRevenue;
      totalHpp += fin.totalHpp;
      if (trx.totalRefunded > 0) returnCases += 1;

      paymentBreakdown[trx.paymentMethod].count += 1;
      paymentBreakdown[trx.paymentMethod].netTotal += fin.netRevenue;

      for (const item of trx.items) {
        const itemFin = calculateItemFinancials(item);
        if (itemFin.activeQty <= 0) continue;

        const existing = productAgg.get(item.productId) || {
          productId: item.productId,
          sku: item.sku,
          name: item.productName,
          baseUnit: item.baseUnit,
          totalBaseSold: 0,
          unitCounts: {},
          revenue: 0,
          hpp: 0,
          profit: 0,
        };

        existing.totalBaseSold += itemFin.activeQty * item.conversionToBase;
        existing.unitCounts[item.unitName] =
          (existing.unitCounts[item.unitName] || 0) + itemFin.activeQty;
        existing.revenue += itemFin.netRevenue;
        existing.hpp += itemFin.activeHpp;
        existing.profit += itemFin.grossProfit;

        productAgg.set(item.productId, existing);
      }
    }

    const grossProfit = netRevenue - totalHpp;
    const marginPercent = netRevenue > 0 ? (grossProfit / netRevenue) * 100 : 0;

    const topProducts = Array.from(productAgg.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10)
      .map((item, idx) => ({
        rank: idx + 1,
        ...item,
        unitSummary: Object.entries(item.unitCounts)
          .map(([u, q]) => `${formatNumberID(q)} ${u}`)
          .join(', '),
      }));

    return {
      summary: {
        grossRevenue,
        totalRefunds,
        netRevenue,
        totalHpp,
        grossProfit,
        marginPercent,
        returnCases,
        transactionCount: filteredTransactions.length,
      },
      paymentBreakdown,
      topProducts,
    };
  }, [filteredTransactions]);

  const handleExportReport = () => {
    exportFinancialReportToExcel({
      periodLabel: PERIOD_LABELS[period],
      summary: reportData.summary,
      topProducts: reportData.topProducts,
      transactions: filteredTransactions,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Laporan Omzet, Laba Rugi & Barang Terlaris
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Analisis pendapatan bersih, HPP modal barang, margin keuntungan, dan performa produk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            {(Object.keys(PERIOD_LABELS) as DateFilterPeriod[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  period === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {PERIOD_LABELS[key]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
            <span>Export Laporan (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* 4 Financial Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total Omzet Bersih
            </span>
            <span className="rounded-lg bg-amber-50 p-2 text-amber-700">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(reportData.summary.netRevenue)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Pendapatan kotor: {formatRupiah(reportData.summary.grossRevenue)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total HPP / Modal Barang
            </span>
            <span className="rounded-lg bg-slate-100 p-2 text-slate-700">
              <Banknote className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(reportData.summary.totalHpp)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Dari {reportData.summary.transactionCount} transaksi ({PERIOD_LABELS[period]})
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Laba Kotor (Omzet - HPP)
            </span>
            <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {formatRupiah(reportData.summary.grossProfit)}
          </div>
          <div className="mt-1.5 text-xs font-semibold text-emerald-700 tabular-nums">
            Margin Keuntungan: {formatNumberID(reportData.summary.marginPercent, 1)}%
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total Nilai Retur
            </span>
            <span className="rounded-lg bg-red-50 p-2 text-red-600">
              <RotateCcw className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-red-600 tabular-nums">
            {formatRupiah(reportData.summary.totalRefunds)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {reportData.summary.returnCases} nota mengalami retur barang
          </div>
        </div>
      </div>

      {/* Ringkasan Metode Pembayaran & 10 Barang Terlaris */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Payment Method Breakdown */}
        <div className="rounded-xl border border-slate-200 bg-white xl:col-span-4">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-bold text-slate-900">
              Ringkasan Metode Pembayaran
            </h2>
            <p className="text-xs text-slate-500">
              Proporsi omzet bersih per kanal pembayaran
            </p>
          </div>

          <div className="space-y-4 p-5">
            {(['Tunai', 'Transfer Bank', 'QRIS'] as PaymentMethod[]).map(
              (method) => {
                const entry = reportData.paymentBreakdown[method];
                const pct =
                  reportData.summary.netRevenue > 0
                    ? (entry.netTotal / reportData.summary.netRevenue) * 100
                    : 0;
                return (
                  <div key={method} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">
                        {method}{' '}
                        <span className="font-normal text-slate-500 tabular-nums">
                          ({entry.count} nota)
                        </span>
                      </span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatRupiah(entry.netTotal)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          method === 'Tunai'
                            ? 'bg-amber-500'
                            : method === 'Transfer Bank'
                            ? 'bg-slate-800'
                            : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <div className="text-right font-mono text-[11px] text-slate-500 tabular-nums">
                      {formatNumberID(pct, 1)}% dari total omzet
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </div>

        {/* 10 Barang Terlaris */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-8">
          <div className="flex items-center gap-2.5 border-b border-slate-200 px-5 py-4">
            <Award className="h-5 w-5 text-amber-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                10 Barang Terlaris
              </h2>
              <p className="text-xs text-slate-500">
                Peringkat berdasarkan omzet bersih dan rincian satuan terjual
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Nama Barang</th>
                  <th className="px-4 py-3">Rincian Terjual</th>
                  <th className="px-4 py-3 text-right">Omzet</th>
                  <th className="px-4 py-3 text-right">HPP</th>
                  <th className="px-4 py-3 text-right">Laba Kotor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.topProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-12 text-center text-xs text-slate-500"
                    >
                      Belum ada data penjualan pada periode {PERIOD_LABELS[period]}.
                    </td>
                  </tr>
                ) : (
                  reportData.topProducts.map((item) => (
                    <tr key={item.productId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-slate-500 tabular-nums">
                        {item.rank}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-[11px] text-slate-400">
                          {item.sku}
                        </div>
                        <div className="text-xs font-bold text-slate-900">
                          {item.name}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 tabular-nums">
                        <div className="font-medium">{item.unitSummary}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          Total: {formatNumberID(item.totalBaseSold)} {item.baseUnit}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(item.revenue)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {formatRupiah(item.hpp)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-bold text-emerald-700 tabular-nums">
                        {formatRupiah(item.profit)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
