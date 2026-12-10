import React, { useEffect, useState } from 'react';
import { RotateCcw, Store, X } from 'lucide-react';
import { StoreProfile } from '../types/pos';
import { INITIAL_STORE_PROFILE } from '../utils/seedData';

interface StoreProfileModalProps {
  isOpen: boolean;
  storeProfile: StoreProfile;
  onClose: () => void;
  onSave: (profile: StoreProfile) => void;
}

export const StoreProfileModal: React.FC<StoreProfileModalProps> = ({
  isOpen,
  storeProfile,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(storeProfile.name);
  const [tagline, setTagline] = useState(storeProfile.tagline);
  const [address, setAddress] = useState(storeProfile.address);
  const [phone, setPhone] = useState(storeProfile.phone);
  const [receiptFooterNote, setReceiptFooterNote] = useState(
    storeProfile.receiptFooterNote
  );

  useEffect(() => {
    if (isOpen) {
      setName(storeProfile.name);
      setTagline(storeProfile.tagline);
      setAddress(storeProfile.address);
      setPhone(storeProfile.phone);
      setReceiptFooterNote(storeProfile.receiptFooterNote);
    }
  }, [isOpen, storeProfile]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    onSave({
      name: cleanName,
      tagline: tagline.trim(),
      address: address.trim(),
      phone: phone.trim(),
      receiptFooterNote: receiptFooterNote.trim(),
    });
    onClose();
  };

  const handleResetDefault = () => {
    setName(INITIAL_STORE_PROFILE.name);
    setTagline(INITIAL_STORE_PROFILE.tagline);
    setAddress(INITIAL_STORE_PROFILE.address);
    setPhone(INITIAL_STORE_PROFILE.phone);
    setReceiptFooterNote(INITIAL_STORE_PROFILE.receiptFooterNote);
  };

  const previewAddressLine = [
    address.trim(),
    phone.trim() ? `Telp ${phone.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="my-6 w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Pengaturan Profil Toko Bangunan
              </h3>
              <p className="text-xs text-slate-500">
                Otomatis menyesuaikan tampilan aplikasi dan header/footer struk cetak.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup pengaturan toko"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-4 overflow-y-auto p-6">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nama Toko Bangunan *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: TB. Karya Jaya"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Slogan / Jenis Dagangan (Opsional)
            </label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Contoh: Bahan Bangunan · Alat Listrik · Cat & Besi"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Alamat Toko
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jl. Raya Kalimalang No. 45"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                No. Telepon / WhatsApp
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(021) 864-2190 / 0812-xxxx"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Catatan Kaki Struk / Nota
            </label>
            <textarea
              rows={2}
              value={receiptFooterNote}
              onChange={(e) => setReceiptFooterNote(e.target.value)}
              placeholder="Contoh: Barang yang sudah dibeli dapat diretur sesuai syarat nota."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          {/* Live Struk Preview */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="mb-2 text-[11px] font-semibold text-slate-500">
              Pratinjau Tampilan Header & Footer Struk
            </div>
            <div className="rounded-md border border-dashed border-slate-300 bg-white p-3 text-center font-mono text-xs text-slate-900">
              <div className="text-sm font-bold tracking-tight uppercase">
                {name.trim() || 'NAMA TOKO ANDA'}
              </div>
              {tagline.trim() && (
                <div className="mt-0.5 text-[11px] text-slate-600">
                  {tagline.trim()}
                </div>
              )}
              {previewAddressLine && (
                <div className="mt-0.5 text-[11px] text-slate-600">
                  {previewAddressLine}
                </div>
              )}
              <div className="mt-3 border-t border-dashed border-slate-200 pt-2 text-[11px] text-slate-500">
                <div>
                  Terima kasih telah berbelanja di{' '}
                  {name.trim() || 'toko kami'}.
                </div>
                {receiptFooterNote.trim() && (
                  <div className="mt-0.5">{receiptFooterNote.trim()}</div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={handleResetDefault}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Bawaan</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-amber-600 px-5 py-2 text-sm font-bold text-white hover:bg-amber-700"
            >
              Simpan Profil Toko
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
