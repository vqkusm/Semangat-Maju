import React from 'react';
import {
  BarChart3,
  Boxes,
  Hammer,
  LayoutDashboard,
  PackagePlus,
  ReceiptText,
  Settings,
  ShoppingCart,
  X,
} from 'lucide-react';
import { NavSection, StoreProfile } from '../types/pos';

interface SidebarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  lowStockCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  storeProfile: StoreProfile;
  onOpenStoreSettings: () => void;
}

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onNavigate,
  lowStockCount,
  mobileOpen,
  onCloseMobile,
  storeProfile,
  onOpenStoreSettings,
}) => {
  const navItems: NavItemConfig[] = [
    {
      id: 'dashboard',
      label: 'Dashboard & Stok',
      icon: LayoutDashboard,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
    },
    {
      id: 'pos',
      label: 'Kasir (POS)',
      icon: ShoppingCart,
    },
    {
      id: 'inventory',
      label: 'Inventaris & Satuan',
      icon: Boxes,
    },
    {
      id: 'stock-in',
      label: 'Stok Masuk & Supplier',
      icon: PackagePlus,
    },
    {
      id: 'transactions',
      label: 'Riwayat & Retur',
      icon: ReceiptText,
    },
    {
      id: 'reports',
      label: 'Laporan Keuangan',
      icon: BarChart3,
    },
  ];

  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-slate-900 text-slate-100 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-slate-950">
              <Hammer className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-base font-bold tracking-tight text-white">
                {storeProfile.name}
              </div>
              <div className="truncate text-xs text-slate-400">
                Kasir & Inventaris Bangunan
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-slate-950' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`ml-auto inline-flex min-w-[22px] items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                      isActive
                        ? 'bg-slate-950 text-amber-400'
                        : 'bg-red-600 text-white'
                    }`}
                    title={`${item.badge} barang stok menipis`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-slate-800 p-4">
          <button
            type="button"
            onClick={() => {
              onOpenStoreSettings();
              onCloseMobile();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-200 transition-colors hover:border-amber-500/60 hover:bg-slate-800 hover:text-white"
          >
            <Settings className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="truncate">Pengaturan Profil Toko</span>
          </button>

          <div className="rounded-lg bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-300">
            <div className="font-semibold text-white">Standar Konversi Aktif</div>
            <div className="mt-1 text-slate-400">1 Kg = 10 Ons · 1 Ons = 100 Gram</div>
            <div className="mt-0.5 text-slate-400">Penyimpanan Lokal Otomatis</div>
          </div>
        </div>
      </aside>
    </>
  );
};
