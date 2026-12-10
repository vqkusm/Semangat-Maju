import React from 'react';
import { Pencil, Printer, X } from 'lucide-react';
import { StoreProfile, Transaction } from '../types/pos';
import { formatDateTimeID, formatNumberID, formatRupiah } from '../utils/formatters';

interface ReceiptModalProps {
  transaction: Transaction | null;
  storeProfile: StoreProfile;
  onClose: () => void;
  onOpenStoreSettings?: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  transaction,
  storeProfile,
  onClose,
  onOpenStoreSettings,
}) => {
  if (!transaction) return null;

  const handlePrint = () => {
    window.print();
  };

  const addressLine = [
    storeProfile.address.trim(),
    storeProfile.phone.trim() ? `Telp ${storeProfile.phone.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Struk / Nota Pembayaran
            </h3>
            <p className="text-xs text-slate-500">
              Siap dicetak pada printer kasir atau disimpan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Tutup struk"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto bg-slate-50 p-5">
          <div
            id="printable-receipt"
            className="mx-auto max-w-sm rounded-lg border border-slate-200 bg-white p-5 font-mono text-xs text-slate-900"
          >
            <div className="border-b border-dashed border-slate-300 pb-3 text-center">
              <div className="text-base font-bold tracking-tight uppercase">
                {storeProfile.name}
              </div>
              {storeProfile.tagline.trim() && (
                <div className="mt-0.5 text-[11px] text-slate-600">
                  {storeProfile.tagline}
                </div>
              )}
              {addressLine && (
                <div className="mt-0.5 text-[11px] text-slate-600">
                  {addressLine}
                </div>
              )}
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-300 py-3 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">No. Nota</span>
                <span className="font-semibold">{transaction.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tanggal</span>
                <span>{formatDateTimeID(transaction.date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pelanggan</span>
                <span className="font-medium">{transaction.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pembayaran</span>
                <span>{transaction.paymentMethod}</span>
              </div>
              {transaction.paymentReference && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Referensi</span>
                  <span>{transaction.paymentReference}</span>
                </div>
              )}
            </div>

            <div className="space-y-2.5 border-b border-dashed border-slate-300 py-3">
              {transaction.items.map((item) => (
                <div key={item.id} className="space-y-0.5">
                  <div className="font-semibold text-slate-900">
                    {item.productName}
                  </div>
                  <div className="flex justify-between text-[11px] tabular-nums">
                    <span className="text-slate-600">
                      {formatNumberID(item.qty)} {item.unitName} ×{' '}
                      {formatRupiah(item.unitSellPrice)}
                    </span>
                    <span className="font-medium">
                      {formatRupiah(item.qty * item.unitSellPrice)}
                    </span>
                  </div>
                  {item.discountAmount > 0 && (
                    <div className="flex justify-between text-[11px] text-amber-700 tabular-nums">
                      <span>Diskon Item</span>
                      <span>-{formatRupiah(item.discountAmount)}</span>
                    </div>
                  )}
                  {item.returnedQty > 0 && (
                    <div className="flex justify-between text-[11px] text-red-600 tabular-nums">
                      <span>
                        Diretur ({formatNumberID(item.returnedQty)} {item.unitName})
                      </span>
                      <span>
                        -{formatRupiah((item.subtotal / item.qty) * item.returnedQty)}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="space-y-1.5 border-b border-dashed border-slate-300 py-3 tabular-nums">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-600">Subtotal Kotor</span>
                <span>{formatRupiah(transaction.grossTotal)}</span>
              </div>
              {transaction.totalDiscount > 0 && (
                <div className="flex justify-between text-[11px] text-amber-700">
                  <span>Total Diskon</span>
                  <span>-{formatRupiah(transaction.totalDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-slate-950">
                <span>TOTAL BAYAR</span>
                <span>{formatRupiah(transaction.totalAmount)}</span>
              </div>
              {transaction.paymentMethod === 'Tunai' && (
                <>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-600">Tunai Diterima</span>
                    <span>{formatRupiah(transaction.cashReceived)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] font-semibold">
                    <span>Kembalian</span>
                    <span>{formatRupiah(transaction.changeAmount)}</span>
                  </div>
                </>
              )}
              {transaction.totalRefunded > 0 && (
                <div className="flex justify-between pt-1 text-[11px] font-semibold text-red-600">
                  <span>Total Retur Dikembalikan</span>
                  <span>-{formatRupiah(transaction.totalRefunded)}</span>
                </div>
              )}
            </div>

            <div className="pt-3 text-center text-[11px] text-slate-500">
              <div>Terima kasih telah berbelanja di {storeProfile.name}.</div>
              {storeProfile.receiptFooterNote.trim() && (
                <div className="mt-0.5">{storeProfile.receiptFooterNote}</div>
              )}
            </div>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-4">
          {onOpenStoreSettings ? (
            <button
              type="button"
              onClick={onOpenStoreSettings}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-amber-700"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Ubah Info Toko</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak Struk</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
