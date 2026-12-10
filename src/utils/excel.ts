import * as XLSX from 'xlsx';
import {
  Product,
  ProductCategory,
  SellingUnit,
  StockInRecord,
  StoreProfile,
  Supplier,
  Transaction,
} from '../types/pos';
import { formatDateTimeID, formatStockDisplay, generateId } from './formatters';

interface ExportProductRow {
  SKU: string;
  'Nama Barang': string;
  Kategori: ProductCategory;
  'Stok Tersedia': string;
  'Stok Satuan Dasar': number;
  'Satuan Dasar': string;
  'Batas Minimum Stok': number;
  'Rincian Satuan & Harga': string;
}

interface ExportUnitRow {
  SKU: string;
  'Nama Barang': string;
  'Nama Satuan': string;
  'Konversi ke Dasar': number;
  'Harga Modal (Rp)': number;
  'Harga Jual (Rp)': number;
}

export function exportProductsToExcel(products: Product[]): void {
  const productRows: ExportProductRow[] = products.map((p) => {
    const stockFmt = formatStockDisplay(
      p.currentStockInBase,
      p.baseUnit,
      p.sellingUnits
    );
    const unitsSummary = p.sellingUnits
      .map(
        (u) =>
          `${u.unitName} (${u.conversionToBase} ${p.baseUnit}) | Modal: Rp ${u.costPrice.toLocaleString('id-ID')} | Jual: Rp ${u.sellPrice.toLocaleString('id-ID')}`
      )
      .join(' ; ');

    return {
      SKU: p.sku,
      'Nama Barang': p.name,
      Kategori: p.category,
      'Stok Tersedia': stockFmt.combined,
      'Stok Satuan Dasar': p.currentStockInBase,
      'Satuan Dasar': p.baseUnit,
      'Batas Minimum Stok': p.minStockAlertInBase,
      'Rincian Satuan & Harga': unitsSummary,
    };
  });

  const unitRows: ExportUnitRow[] = [];
  for (const p of products) {
    for (const u of p.sellingUnits) {
      unitRows.push({
        SKU: p.sku,
        'Nama Barang': p.name,
        'Nama Satuan': u.unitName,
        'Konversi ke Dasar': u.conversionToBase,
        'Harga Modal (Rp)': u.costPrice,
        'Harga Jual (Rp)': u.sellPrice,
      });
    }
  }

  const wb = XLSX.utils.book_new();
  const wsProducts = XLSX.utils.json_to_sheet(productRows);
  wsProducts['!cols'] = [
    { wch: 14 },
    { wch: 32 },
    { wch: 15 },
    { wch: 28 },
    { wch: 18 },
    { wch: 14 },
    { wch: 18 },
    { wch: 65 },
  ];
  XLSX.utils.book_append_sheet(wb, wsProducts, 'Daftar_Produk');

  const wsUnits = XLSX.utils.json_to_sheet(unitRows);
  wsUnits['!cols'] = [
    { wch: 14 },
    { wch: 32 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsUnits, 'Satuan_dan_Harga');

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Inventaris_Toko_Bangunan_${dateTag}.xlsx`);
}

export function downloadExcelTemplate(): void {
  const sampleProducts: ExportProductRow[] = [
    {
      SKU: 'BESI-10MM',
      'Nama Barang': 'Besi Beton Polos 10mm (12m)',
      Kategori: 'Panjang',
      'Stok Tersedia': '25 Batang (30.000 cm)',
      'Stok Satuan Dasar': 30000,
      'Satuan Dasar': 'cm',
      'Batas Minimum Stok': 12000,
      'Rincian Satuan & Harga': 'Batang (12m) (1200 cm) | Modal: Rp 68.000 | Jual: Rp 78.000',
    },
    {
      SKU: 'SKRP-GYS3',
      'Nama Barang': 'Sekrup Gypsum 3 cm',
      Kategori: 'Berat',
      'Stok Tersedia': '10 Kg (10.000 gram)',
      'Stok Satuan Dasar': 10000,
      'Satuan Dasar': 'gram',
      'Batas Minimum Stok': 2000,
      'Rincian Satuan & Harga': 'Kg (1000 gram) | Modal: Rp 28.000 | Jual: Rp 35.000 ; Ons (100 gram) | Modal: Rp 2.800 | Jual: Rp 4.000',
    },
  ];

  const sampleUnits: ExportUnitRow[] = [
    {
      SKU: 'BESI-10MM',
      'Nama Barang': 'Besi Beton Polos 10mm (12m)',
      'Nama Satuan': 'Batang (12m)',
      'Konversi ke Dasar': 1200,
      'Harga Modal (Rp)': 68000,
      'Harga Jual (Rp)': 78000,
    },
    {
      SKU: 'BESI-10MM',
      'Nama Barang': 'Besi Beton Polos 10mm (12m)',
      'Nama Satuan': 'Meter',
      'Konversi ke Dasar': 100,
      'Harga Modal (Rp)': 5700,
      'Harga Jual (Rp)': 7500,
    },
    {
      SKU: 'SKRP-GYS3',
      'Nama Barang': 'Sekrup Gypsum 3 cm',
      'Nama Satuan': 'Kg',
      'Konversi ke Dasar': 1000,
      'Harga Modal (Rp)': 28000,
      'Harga Jual (Rp)': 35000,
    },
    {
      SKU: 'SKRP-GYS3',
      'Nama Barang': 'Sekrup Gypsum 3 cm',
      'Nama Satuan': 'Ons',
      'Konversi ke Dasar': 100,
      'Harga Modal (Rp)': 2800,
      'Harga Jual (Rp)': 4000,
    },
  ];

  const wb = XLSX.utils.book_new();
  const wsProducts = XLSX.utils.json_to_sheet(sampleProducts);
  wsProducts['!cols'] = [
    { wch: 14 },
    { wch: 32 },
    { wch: 15 },
    { wch: 24 },
    { wch: 18 },
    { wch: 14 },
    { wch: 18 },
    { wch: 55 },
  ];
  XLSX.utils.book_append_sheet(wb, wsProducts, 'Daftar_Produk');

  const wsUnits = XLSX.utils.json_to_sheet(sampleUnits);
  wsUnits['!cols'] = [
    { wch: 14 },
    { wch: 32 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsUnits, 'Satuan_dan_Harga');

  XLSX.writeFile(wb, 'Template_Import_Produk_Toko_Bangunan.xlsx');
}

function normalizeCategory(raw: unknown): ProductCategory {
  const val = String(raw || '').trim().toLowerCase();
  if (val.includes('berat')) return 'Berat';
  if (val.includes('panjang')) return 'Panjang';
  return 'Satuan/Volume';
}

function parseUnitsSummaryText(summary: string, fallbackBaseUnit: string): SellingUnit[] {
  if (!summary || !summary.trim()) return [];
  const parts = summary.split(';').map((s) => s.trim()).filter(Boolean);
  const parsed: SellingUnit[] = [];

  for (const part of parts) {
    // Expected format: "Dus (10 Kg) (10000 gram) | Modal: Rp 165.000 | Jual: Rp 185.000"
    const segments = part.split('|').map((s) => s.trim());
    const nameAndConv = segments[0] || '';
    const modalSeg = segments[1] || '';
    const jualSeg = segments[2] || '';

    const convMatch = nameAndConv.match(/\((\d+(?:[.,]\d+)?)\s*[^)]*\)\s*$/);
    const conversion = convMatch ? Number(convMatch[1].replace(',', '.')) : 1;
    const unitName = convMatch
      ? nameAndConv.slice(0, convMatch.index).trim()
      : nameAndConv || fallbackBaseUnit;

    const extractRp = (txt: string) => {
      const digits = txt.replace(/[^\d]/g, '');
      return digits ? Number(digits) : 0;
    };

    const costPrice = extractRp(modalSeg);
    const sellPrice = extractRp(jualSeg);

    if (unitName && conversion > 0) {
      parsed.push({
        id: generateId('unit'),
        unitName,
        conversionToBase: conversion,
        costPrice,
        sellPrice: sellPrice || costPrice,
      });
    }
  }
  return parsed;
}

export interface ImportExcelResult {
  addedCount: number;
  updatedCount: number;
  mergedProducts: Product[];
}

function parseExcelNumber(raw: unknown, fallback = 0): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : fallback;
  }
  const str = String(raw ?? '').trim();
  if (!str) return fallback;
  const cleaned = str.replace(/rp/gi, '').replace(/\s+/g, '');
  // If both '.' and ',' exist (e.g. 1.250,5), treat '.' as thousand sep and ',' as decimal
  const normalized =
    cleaned.includes('.') && cleaned.includes(',')
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.includes(',')
      ? cleaned.replace(',', '.')
      : cleaned;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function importProductsFromExcel(
  file: File,
  existingProducts: Product[]
): Promise<ImportExcelResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel kosong atau tidak memiliki sheet.');
  }

  const productRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[firstSheetName]
  );
  if (productRows.length === 0) {
    throw new Error('Tidak ada baris data pada sheet pertama.');
  }

  // Optional Sheet 2: Satuan_dan_Harga
  const unitSheetName = wb.SheetNames.find(
    (name) => name.toLowerCase().includes('satuan') || name.toLowerCase().includes('unit')
  );
  const unitMapBySku = new Map<string, SellingUnit[]>();

  if (unitSheetName) {
    const unitRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets[unitSheetName]
    );
    for (const row of unitRows) {
      const sku = String(row['SKU'] || row['sku'] || '').trim().toUpperCase();
      const unitName = String(
        row['Nama Satuan'] || row['Satuan'] || row['unitName'] || ''
      ).trim();
      const conversion = parseExcelNumber(
        row['Konversi ke Dasar'] || row['Konversi'] || row['conversionToBase'],
        1
      );
      const costPrice = parseExcelNumber(
        row['Harga Modal (Rp)'] || row['Harga Modal'] || row['costPrice'],
        0
      );
      const sellPrice = parseExcelNumber(
        row['Harga Jual (Rp)'] || row['Harga Jual'] || row['sellPrice'],
        0
      );

      if (sku && unitName && conversion > 0) {
        const list = unitMapBySku.get(sku) || [];
        list.push({
          id: generateId('unit'),
          unitName,
          conversionToBase: conversion,
          costPrice: Math.max(0, costPrice),
          sellPrice: Math.max(0, sellPrice),
        });
        unitMapBySku.set(sku, list);
      }
    }
  }

  const nextProducts = [...existingProducts];
  let addedCount = 0;
  let updatedCount = 0;

  for (const row of productRows) {
    const skuRaw = String(row['SKU'] || row['sku'] || '').trim().toUpperCase();
    const name = String(row['Nama Barang'] || row['Nama Produk'] || row['name'] || '').trim();
    if (!skuRaw || !name) continue;

    const category = normalizeCategory(row['Kategori'] || row['category']);
    const baseUnit = String(
      row['Satuan Dasar'] ||
        row['baseUnit'] ||
        (category === 'Berat' ? 'gram' : category === 'Panjang' ? 'cm' : 'pcs')
    ).trim();

    const stockBaseRaw = parseExcelNumber(
      row['Stok Satuan Dasar'] ?? row['Stok Dasar'] ?? row['currentStockInBase'],
      NaN
    );
    const minAlertRaw = parseExcelNumber(
      row['Batas Minimum Stok'] ?? row['minStockAlertInBase'],
      NaN
    );

    const sheet2Units = unitMapBySku.get(skuRaw);
    const summaryText = String(row['Rincian Satuan & Harga'] || '');
    const parsedSummaryUnits = parseUnitsSummaryText(summaryText, baseUnit);

    const existingIdx = nextProducts.findIndex(
      (p) => p.sku.toUpperCase() === skuRaw
    );

    let finalUnits: SellingUnit[] = [];
    if (sheet2Units && sheet2Units.length > 0) {
      finalUnits = sheet2Units;
    } else if (parsedSummaryUnits.length > 0) {
      finalUnits = parsedSummaryUnits;
    } else if (existingIdx >= 0) {
      finalUnits = nextProducts[existingIdx].sellingUnits;
    } else {
      const fallbackSell = parseExcelNumber(row['Harga Jual'], 0);
      const fallbackCost = parseExcelNumber(row['Harga Modal'], 0);
      finalUnits = [
        {
          id: generateId('unit'),
          unitName: baseUnit,
          conversionToBase: 1,
          costPrice: fallbackCost,
          sellPrice: fallbackSell || fallbackCost,
        },
      ];
    }

    const nowIso = new Date().toISOString();
    if (existingIdx >= 0) {
      nextProducts[existingIdx] = {
        ...nextProducts[existingIdx],
        name,
        category,
        baseUnit,
        currentStockInBase: Number.isNaN(stockBaseRaw)
          ? nextProducts[existingIdx].currentStockInBase
          : Math.max(0, stockBaseRaw),
        minStockAlertInBase: Number.isNaN(minAlertRaw)
          ? nextProducts[existingIdx].minStockAlertInBase
          : Math.max(0, minAlertRaw),
        sellingUnits: finalUnits,
        updatedAt: nowIso,
      };
      updatedCount += 1;
    } else {
      nextProducts.push({
        id: generateId('prod'),
        sku: skuRaw,
        name,
        category,
        baseUnit,
        currentStockInBase: Math.max(0, Number.isNaN(stockBaseRaw) ? 0 : stockBaseRaw),
        minStockAlertInBase: Math.max(0, Number.isNaN(minAlertRaw) ? 0 : minAlertRaw),
        sellingUnits: finalUnits,
        updatedAt: nowIso,
      });
      addedCount += 1;
    }
  }

  if (addedCount === 0 && updatedCount === 0) {
    throw new Error(
      'Tidak ditemukan baris produk yang valid (pastikan kolom SKU dan Nama Barang terisi).'
    );
  }

  return {
    addedCount,
    updatedCount,
    mergedProducts: nextProducts,
  };
}

export interface FinancialReportExportPayload {
  periodLabel: string;
  summary: {
    grossRevenue: number;
    netRevenue: number;
    totalHpp: number;
    grossProfit: number;
    marginPercent: number;
    totalRefunds: number;
    transactionCount: number;
  };
  topProducts: Array<{
    rank: number;
    sku: string;
    name: string;
    unitSummary: string;
    totalBaseSold: number;
    baseUnit: string;
    revenue: number;
    hpp: number;
    profit: number;
  }>;
  transactions: Transaction[];
}

export function exportFinancialReportToExcel(payload: FinancialReportExportPayload): void {
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    { Keterangan: 'Periode Laporan', Nilai: payload.periodLabel },
    { Keterangan: 'Jumlah Transaksi', Nilai: payload.summary.transactionCount },
    { Keterangan: 'Pendapatan Kotor (Sebelum Retur)', Nilai: payload.summary.grossRevenue },
    { Keterangan: 'Total Nilai Retur', Nilai: payload.summary.totalRefunds },
    { Keterangan: 'Total Omzet Bersih', Nilai: payload.summary.netRevenue },
    { Keterangan: 'Total HPP / Modal Barang', Nilai: payload.summary.totalHpp },
    { Keterangan: 'Laba Kotor', Nilai: payload.summary.grossProfit },
    { Keterangan: 'Margin Laba Kotor (%)', Nilai: `${payload.summary.marginPercent.toFixed(1)}%` },
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 36 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan_Keuangan');

  const topRows = payload.topProducts.map((p) => ({
    Peringkat: p.rank,
    SKU: p.sku,
    'Nama Barang': p.name,
    'Rincian Terjual': p.unitSummary,
    'Total Satuan Dasar': `${p.totalBaseSold} ${p.baseUnit}`,
    'Omzet Bersih (Rp)': p.revenue,
    'HPP (Rp)': p.hpp,
    'Laba Kotor (Rp)': p.profit,
  }));
  const wsTop = XLSX.utils.json_to_sheet(topRows);
  wsTop['!cols'] = [
    { wch: 10 },
    { wch: 14 },
    { wch: 30 },
    { wch: 28 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTop, 'Barang_Terlaris');

  const trxRows = payload.transactions.map((t) => ({
    'No. Invoice': t.invoiceNumber,
    Tanggal: formatDateTimeID(t.date),
    Pelanggan: t.customerName,
    Metode: t.paymentMethod,
    Status: t.status,
    'Total Tagihan (Rp)': t.totalAmount,
    'Nilai Retur (Rp)': t.totalRefunded,
    'Omzet Bersih (Rp)': Math.max(0, t.totalAmount - t.totalRefunded),
  }));
  const wsTrx = XLSX.utils.json_to_sheet(trxRows);
  wsTrx['!cols'] = [
    { wch: 18 },
    { wch: 20 },
    { wch: 24 },
    { wch: 16 },
    { wch: 16 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTrx, 'Riwayat_Transaksi');

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Laporan_Keuangan_Toko_Bangunan_${dateTag}.xlsx`);
}

export interface FullBackupData {
  version: number;
  exportedAt: string;
  storeProfile?: StoreProfile;
  products: Product[];
  suppliers: Supplier[];
  transactions: Transaction[];
  stockIns: StockInRecord[];
}

export function exportFullJsonBackup(data: Omit<FullBackupData, 'version' | 'exportedAt'>): void {
  const backup: FullBackupData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Backup_KasirBangun_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
