import { useEffect, useMemo, useState } from 'react';
import { Menu } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { PosView } from './components/PosView';
import { ReceiptModal } from './components/ReceiptModal';
import { ReportsView } from './components/ReportsView';
import { Sidebar } from './components/Sidebar';
import { StockInView } from './components/StockInView';
import { StoreProfileModal } from './components/StoreProfileModal';
import { TransactionsView } from './components/TransactionsView';
import {
  NavSection,
  Product,
  ReturnRecord,
  StockInRecord,
  StoreProfile,
  Supplier,
  Transaction,
  TransactionStatus,
} from './types/pos';
import { FullBackupData } from './utils/excel';
import {
  INITIAL_PRODUCTS,
  INITIAL_STOCK_INS,
  INITIAL_STORE_PROFILE,
  INITIAL_SUPPLIERS,
  INITIAL_TRANSACTIONS,
  loadFromStorage,
  saveToStorage,
  STORAGE_KEYS,
} from './utils/seedData';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>(() =>
    loadFromStorage<Product[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS)
  );
  const [suppliers, setSuppliers] = useState<Supplier[]>(() =>
    loadFromStorage<Supplier[]>(STORAGE_KEYS.SUPPLIERS, INITIAL_SUPPLIERS)
  );
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    loadFromStorage<Transaction[]>(
      STORAGE_KEYS.TRANSACTIONS,
      INITIAL_TRANSACTIONS
    )
  );
  const [stockIns, setStockIns] = useState<StockInRecord[]>(() =>
    loadFromStorage<StockInRecord[]>(STORAGE_KEYS.STOCK_INS, INITIAL_STOCK_INS)
  );
  const [storeProfile, setStoreProfile] = useState<StoreProfile>(() =>
    loadFromStorage<StoreProfile>(
      STORAGE_KEYS.STORE_PROFILE,
      INITIAL_STORE_PROFILE
    )
  );

  const [preselectedRestockProductId, setPreselectedRestockProductId] =
    useState<string | null>(null);
  const [receiptTransaction, setReceiptTransaction] = useState<Transaction | null>(
    null
  );
  const [storeSettingsOpen, setStoreSettingsOpen] = useState(false);

  // Automatic localStorage persistence
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.PRODUCTS, products);
  }, [products]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.SUPPLIERS, suppliers);
  }, [suppliers]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.TRANSACTIONS, transactions);
  }, [transactions]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.STOCK_INS, stockIns);
  }, [stockIns]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.STORE_PROFILE, storeProfile);
    document.title = `${storeProfile.name} — Sistem Kasir & Inventaris Toko Bangunan`;
  }, [storeProfile]);

  const lowStockCount = useMemo(
    () =>
      products.filter((p) => p.currentStockInBase <= p.minStockAlertInBase)
        .length,
    [products]
  );

  const handleRestockFromDashboard = (productId: string) => {
    setPreselectedRestockProductId(productId);
    setActiveSection('stock-in');
  };

  const handleCompleteSale = (
    newTransaction: Transaction,
    deductionsByProductId: Record<string, number>
  ) => {
    setProducts((prev) =>
      prev.map((p) => {
        const deduct = deductionsByProductId[p.id];
        if (!deduct) return p;
        return {
          ...p,
          currentStockInBase: Math.max(
            0,
            Math.round((p.currentStockInBase - deduct) * 100) / 100
          ),
          updatedAt: new Date().toISOString(),
        };
      })
    );
    setTransactions((prev) => [newTransaction, ...prev]);
  };

  const handleSaveProduct = (savedProduct: Product, isNew: boolean) => {
    setProducts((prev) =>
      isNew
        ? [savedProduct, ...prev]
        : prev.map((p) => (p.id === savedProduct.id ? savedProduct : p))
    );
  };

  const handleDeleteProduct = (productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
  };

  const handleRecordStockIn = (record: StockInRecord) => {
    setProducts((prev) =>
      prev.map((p) => {
        const matchingItems = record.items.filter((i) => i.productId === p.id);
        if (matchingItems.length === 0) return p;

        let addedBase = 0;
        let updatedUnits = p.sellingUnits;

        for (const item of matchingItems) {
          addedBase += item.totalBaseAdded;
          if (item.updateProductCost) {
            updatedUnits = updatedUnits.map((u) =>
              u.id === item.sellingUnitId
                ? { ...u, costPrice: item.unitCostPrice }
                : u
            );
          }
        }

        return {
          ...p,
          currentStockInBase:
            Math.round((p.currentStockInBase + addedBase) * 100) / 100,
          sellingUnits: updatedUnits,
          updatedAt: new Date().toISOString(),
        };
      })
    );
    setStockIns((prev) => [record, ...prev]);
  };

  const handleSaveSupplier = (supplier: Supplier, isNew: boolean) => {
    setSuppliers((prev) =>
      isNew
        ? [supplier, ...prev]
        : prev.map((s) => (s.id === supplier.id ? supplier : s))
    );
  };

  const handleDeleteSupplier = (supplierId: string) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== supplierId));
  };

  const handleProcessReturn = (
    transactionId: string,
    returnRecord: ReturnRecord,
    restockByProductId: Record<string, number>
  ) => {
    setProducts((prev) =>
      prev.map((p) => {
        const addBack = restockByProductId[p.id];
        if (!addBack) return p;
        return {
          ...p,
          currentStockInBase:
            Math.round((p.currentStockInBase + addBack) * 100) / 100,
          updatedAt: new Date().toISOString(),
        };
      })
    );

    setTransactions((prev) =>
      prev.map((trx) => {
        if (trx.id !== transactionId) return trx;

        const updatedItems = trx.items.map((item) => {
          const retLine = returnRecord.items.find(
            (r) => r.transactionItemId === item.id
          );
          if (!retLine) return item;
          return {
            ...item,
            returnedQty:
              Math.round((item.returnedQty + retLine.returnQty) * 100) / 100,
          };
        });

        const allReturned = updatedItems.every(
          (i) => i.returnedQty >= i.qty - 0.0001
        );
        const anyReturned = updatedItems.some((i) => i.returnedQty > 0);
        const nextStatus: TransactionStatus = allReturned
          ? 'Retur Penuh'
          : anyReturned
          ? 'Retur Sebagian'
          : 'Selesai';

        return {
          ...trx,
          items: updatedItems,
          totalRefunded: trx.totalRefunded + returnRecord.totalRefund,
          status: nextStatus,
          returns: [...trx.returns, returnRecord],
        };
      })
    );
  };

  const handleRestoreBackup = (backup: FullBackupData) => {
    setProducts(backup.products);
    setSuppliers(backup.suppliers);
    setTransactions(backup.transactions);
    if (Array.isArray(backup.stockIns)) {
      setStockIns(backup.stockIns);
    }
    if (backup.storeProfile && backup.storeProfile.name) {
      setStoreProfile(backup.storeProfile);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        lowStockCount={lowStockCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        storeProfile={storeProfile}
        onOpenStoreSettings={() => setStoreSettingsOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Tablet/Mobile Top Header */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Menu className="h-4 w-4" />
            <span>Menu</span>
          </button>
          <span className="truncate px-2 text-sm font-bold text-slate-900">
            {storeProfile.name}
          </span>
          <button
            type="button"
            onClick={() => setActiveSection('pos')}
            className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white"
          >
            Kasir
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          {activeSection === 'dashboard' && (
            <DashboardView
              products={products}
              transactions={transactions}
              onNavigate={setActiveSection}
              onRestockProduct={handleRestockFromDashboard}
              onViewTransaction={setReceiptTransaction}
            />
          )}

          {activeSection === 'pos' && (
            <PosView
              products={products}
              onCompleteSale={handleCompleteSale}
              onShowReceipt={setReceiptTransaction}
            />
          )}

          {activeSection === 'inventory' && (
            <InventoryView
              products={products}
              suppliers={suppliers}
              transactions={transactions}
              stockIns={stockIns}
              storeProfile={storeProfile}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onBulkUpdateProducts={setProducts}
              onRestoreBackup={handleRestoreBackup}
            />
          )}

          {activeSection === 'stock-in' && (
            <StockInView
              products={products}
              suppliers={suppliers}
              stockIns={stockIns}
              preselectedProductId={preselectedRestockProductId}
              onClearPreselectedProduct={() =>
                setPreselectedRestockProductId(null)
              }
              onRecordStockIn={handleRecordStockIn}
              onSaveSupplier={handleSaveSupplier}
              onDeleteSupplier={handleDeleteSupplier}
            />
          )}

          {activeSection === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              onShowReceipt={setReceiptTransaction}
              onProcessReturn={handleProcessReturn}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsView transactions={transactions} />
          )}
        </main>
      </div>

      <ReceiptModal
        transaction={receiptTransaction}
        storeProfile={storeProfile}
        onClose={() => setReceiptTransaction(null)}
        onOpenStoreSettings={() => setStoreSettingsOpen(true)}
      />

      <StoreProfileModal
        isOpen={storeSettingsOpen}
        storeProfile={storeProfile}
        onClose={() => setStoreSettingsOpen(false)}
        onSave={setStoreProfile}
      />
    </div>
  );
}
