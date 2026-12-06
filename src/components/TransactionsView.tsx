import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Printer,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  PaymentMethod,
  ReturnItemLog,
  ReturnRecord,
  Transaction,
  TransactionStatus,
} from '../types/pos';
import {
  calculateItemFinancials,
  calculateTransactionFinancials,
} from '../utils/calculations';
import {
  formatDateTimeID,
  formatNumberID,
  formatRupiah,
  generateId,
} from '../utils/formatters';

interface TransactionsViewProps {
  transactions: Transaction[];
  onShowReceipt: (transaction: Transaction) => void;
  onProcessReturn: (
    transactionId: string,
    returnRecord: ReturnRecord,
    restockByProductId: Record<string, number>
  ) => void;
}

const RETURN_REASONS = [
  'Salah ukuran',
  'Barang cacat',
  'Sisa proyek',
  'Tukar barang lain',
];

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  onShowReceipt,
  onProcessReturn,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState<'Semua' | PaymentMethod>('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | TransactionStatus>(
    'Semua'
  );

  // Return Modal State
  const [returnTarget, setReturnTarget] = useState<Transaction | null>(null);
  const [returnQtys, setReturnQtys] = useState<Record<string, string>>({});
  const [returnReason, setReturnReason] = useState('Sisa proyek');
  const [returnError, setReturnError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...transactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .filter((t) => {
        const matchesMethod =
          methodFilter === 'Semua' || t.paymentMethod === methodFilter;
        const matchesStatus = statusFilter === 'Semua' || t.status === statusFilter;
        const matchesQuery =
          !q ||
          t.invoiceNumber.toLowerCase().includes(q) ||
          t.customerName.toLowerCase().includes(q);
        return matchesMethod && matchesStatus && matchesQuery;
      });
  }, [transactions, searchQuery, methodFilter, statusFilter]);

  const openReturnModal = (trx: Transaction) => {
    const init: Record<string, string> = {};
    for (const item of trx.items) {
      init[item.id] = '0';
    }
    setReturnQtys(init);
    setReturnReason('Sisa proyek');
    setReturnError(null);
    setReturnTarget(trx);
  };

  const returnPreview = useMemo(() => {
    if (!returnTarget) {
      return { totalRefund: 0, itemCount: 0, hasInvalid: false };
    }
    let totalRefund = 0;
    let itemCount = 0;
    let hasInvalid = false;

    for (const item of returnTarget.items) {
      const maxReturnable = Math.max(0, item.qty - item.returnedQty);
      const rawVal = parseFloat(returnQtys[item.id] || '0');
      const qty = Number.isFinite(rawVal) ? rawVal : 0;

      if (qty < 0 || qty > maxReturnable + 0.0001) {
        hasInvalid = true;
      }
      if (qty > 0) {
        const itemFin = calculateItemFinancials(item);
        totalRefund += Math.round(qty * itemFin.effectiveUnitSellPrice);
        itemCount += 1;
      }
    }

    return { totalRefund, itemCount, hasInvalid };
  }, [returnTarget, returnQtys]);

  const handleConfirmReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;

    if (returnPreview.hasInvalid) {
      setReturnError('Jumlah retur melebihi sisa jumlah barang yang bisa diretur.');
      return;
    }

    if (returnPreview.itemCount === 0) {
      setReturnError('Masukkan minimal 1 barang dengan jumlah retur > 0.');
      return;
    }

    if (!returnReason.trim()) {
      setReturnError('Alasan retur wajib diisi.');
      return;
    }

    const returnedItemsLog: ReturnItemLog[] = [];
    const restockByProductId: Record<string, number> = {};

    for (const item of returnTarget.items) {
      const qty = Math.max(0, parseFloat(returnQtys[item.id] || '0') || 0);
      if (qty <= 0) continue;

      const itemFin = calculateItemFinancials(item);
      const refundAmount = Math.round(qty * itemFin.effectiveUnitSellPrice);

      returnedItemsLog.push({
        transactionItemId: item.id,
        productId: item.productId,
        productName: item.productName,
        unitName: item.unitName,
        conversionToBase: item.conversionToBase,
        returnQty: qty,
        refundAmount,
      });

      const baseToAdd = qty * item.conversionToBase;
      restockByProductId[item.productId] =
        (restockByProductId[item.productId] || 0) + baseToAdd;
    }

    const totalRefund = returnedItemsLog.reduce((s, i) => s + i.refundAmount, 0);
    const returnRecord: ReturnRecord = {
      id: generateId('ret'),
      date: new Date().toISOString(),
      reason: returnReason.trim(),
      totalRefund,
      items: returnedItemsLog,
    };

    onProcessReturn(returnTarget.id, returnRecord, restockByProductId);
    setFeedback(
      `Retur untuk nota ${returnTarget.invoiceNumber} senilai ${formatRupiah(totalRefund)} berhasil diproses. Stok otomatis kembali ke inventaris.`
    );
    setReturnTarget(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Riwayat Transaksi & Retur Barang
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Telusuri seluruh nota penjualan, cetak ulang struk, atau proses retur barang ke inventaris.
        </p>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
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

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari No. Invoice atau nama pelanggan..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={methodFilter}
            onChange={(e) =>
              setMethodFilter(e.target.value as 'Semua' | PaymentMethod)
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-amber-500 focus:outline-none"
          >
            <option value="Semua">Semua Pembayaran</option>
            <option value="Tunai">Tunai</option>
            <option value="Transfer Bank">Transfer Bank</option>
            <option value="QRIS">QRIS</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'Semua' | TransactionStatus)
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-amber-500 focus:outline-none"
          >
            <option value="Semua">Semua Status</option>
            <option value="Selesai">Selesai</option>
            <option value="Retur Sebagian">Retur Sebagian</option>
            <option value="Retur Penuh">Retur Penuh</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3.5">No. Invoice & Waktu</th>
                <th className="px-4 py-3.5">Pelanggan</th>
                <th className="px-4 py-3.5">Item Dibeli</th>
                <th className="px-4 py-3.5">Pembayaran</th>
                <th className="px-4 py-3.5 text-right">Omzet Bersih</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center text-xs text-slate-500"
                  >
                    Tidak ada transaksi yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((trx) => {
                  const fin = calculateTransactionFinancials(trx);
                  const canReturn = trx.status !== 'Retur Penuh';

                  return (
                    <tr key={trx.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-slate-900">
                          {trx.invoiceNumber}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                          {formatDateTimeID(trx.date)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-900">
                        {trx.customerName}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <div className="space-y-0.5">
                          {trx.items.map((item) => (
                            <div key={item.id} className="tabular-nums">
                              <span className="font-medium text-slate-800">
                                {item.productName}
                              </span>{' '}
                              ({formatNumberID(item.qty)} {item.unitName}
                              {item.returnedQty > 0 && (
                                <span className="text-red-600">
                                  {' '}
                                  · retur {formatNumberID(item.returnedQty)}
                                </span>
                              )}
                              )
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                        <div>{trx.paymentMethod}</div>
                        {trx.paymentReference && (
                          <div className="text-[11px] text-slate-400">
                            {trx.paymentReference}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="text-xs font-bold text-slate-900">
                          {formatRupiah(fin.netRevenue)}
                        </div>
                        {fin.totalRefunded > 0 && (
                          <div className="text-[11px] text-red-600">
                            Retur: -{formatRupiah(fin.totalRefunded)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${
                            trx.status === 'Selesai'
                              ? 'bg-emerald-50 text-emerald-700'
                              : trx.status === 'Retur Sebagian'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {trx.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onShowReceipt(trx)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>Struk</span>
                          </button>

                          {canReturn && (
                            <button
                              type="button"
                              onClick={() => openReturnModal(trx)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Retur</span>
                            </button>
                          )}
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

      {/* Modal Retur Barang */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <form
            onSubmit={handleConfirmReturn}
            className="my-6 w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Retur Barang — {returnTarget.invoiceNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  Pelanggan: {returnTarget.customerName} · Barang yang diretur otomatis kembali ke stok inventaris.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[65vh] space-y-5 overflow-y-auto p-6">
              {returnError && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{returnError}</span>
                </div>
              )}

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Barang & Satuan</th>
                      <th className="px-3 py-2.5 text-right">Bisa Diretur</th>
                      <th className="px-3 py-2.5 text-right">Harga/Unit</th>
                      <th className="px-3 py-2.5">Jumlah Retur</th>
                      <th className="px-3 py-2.5 text-right">Refund</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {returnTarget.items.map((item) => {
                      const maxRet = Math.max(0, item.qty - item.returnedQty);
                      const fin = calculateItemFinancials(item);
                      const reqRet = Math.max(
                        0,
                        parseFloat(returnQtys[item.id] || '0') || 0
                      );
                      const overLimit = reqRet > maxRet + 0.0001;
                      const lineRefund = Math.round(
                        reqRet * fin.effectiveUnitSellPrice
                      );

                      return (
                        <tr key={item.id}>
                          <td className="p-3">
                            <div className="font-semibold text-slate-900">
                              {item.productName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Satuan: {item.unitName} ({formatNumberID(item.conversionToBase)}{' '}
                              {item.baseUnit})
                            </div>
                          </td>
                          <td className="p-3 text-right font-mono font-semibold text-slate-700 tabular-nums">
                            {formatNumberID(maxRet)} {item.unitName}
                          </td>
                          <td className="p-3 text-right font-mono text-slate-600 tabular-nums">
                            {formatRupiah(fin.effectiveUnitSellPrice)}
                          </td>
                          <td className="p-3">
                            <input
                              type="number"
                              min="0"
                              max={maxRet}
                              step="any"
                              disabled={maxRet <= 0}
                              value={returnQtys[item.id] ?? '0'}
                              onChange={(e) =>
                                setReturnQtys((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              className={`w-24 rounded-md border px-2.5 py-1.5 font-mono text-xs tabular-nums focus:outline-none ${
                                overLimit
                                  ? 'border-red-500 bg-red-50 text-red-700'
                                  : 'border-slate-300 text-slate-900 focus:border-amber-500'
                              }`}
                            />
                          </td>
                          <td className="p-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {formatRupiah(lineRefund)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Alasan Retur *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {RETURN_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReturnReason(r)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        returnReason === r
                          ? 'border-amber-600 bg-amber-50 text-amber-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="Tulis alasan pengembalian barang..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg bg-slate-900 px-4 py-3 text-white">
                <span className="text-xs text-slate-300">
                  Total Dana Dikembalikan (Refund)
                </span>
                <span className="font-mono text-lg font-bold text-amber-400 tabular-nums">
                  {formatRupiah(returnPreview.totalRefund)}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={returnPreview.hasInvalid || returnPreview.itemCount === 0}
                className="rounded-lg bg-amber-600 px-5 py-2 text-sm font-bold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                Konfirmasi Retur & Kembalikan Stok
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
