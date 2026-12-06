import { Product, SellingUnit } from '../types/pos';

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  const formatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Rp ${formatted}`;
}

export function formatNumberID(value: number, maxDecimals = 2): string {
  if (Number.isInteger(value)) {
    return value.toLocaleString('id-ID');
  }
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function formatDateTimeID(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnlyID(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getStockStatus(product: Product): 'Aman' | 'Menipis' | 'Habis' {
  if (product.currentStockInBase <= 0) return 'Habis';
  if (product.currentStockInBase <= product.minStockAlertInBase) return 'Menipis';
  return 'Aman';
}

/**
 * Formats base stock into a human-friendly largest unit breakdown + exact base equivalent.
 * Examples:
 * - 18500 gram -> primary: "18,5 Kg", secondary: "18.500 gram"
 * - 6200 cm (Roll 50m + Meter) -> primary: "1 Roll + 12 Meter", secondary: "6.200 cm"
 * - 4800 cm (Batang 4m) -> primary: "12 Batang", secondary: "4.800 cm"
 * - 120 pcs (Dus Isi 6) -> primary: "20 Dus", secondary: "120 pcs"
 */
export function formatStockDisplay(
  stockInBase: number,
  baseUnit: string,
  sellingUnits: SellingUnit[]
): { primary: string; secondary: string; combined: string } {
  const cleanStock = Math.max(0, Math.round(stockInBase * 100) / 100);
  const secondary = `${formatNumberID(cleanStock)} ${baseUnit}`;

  if (cleanStock === 0) {
    return {
      primary: `0 ${baseUnit}`,
      secondary,
      combined: `0 ${baseUnit}`,
    };
  }

  const normalizedBase = baseUnit.toLowerCase().trim();
  const sortedUnits = [...sellingUnits].sort(
    (a, b) => b.conversionToBase - a.conversionToBase
  );

  // Special clean breakdown for Panjang (base: cm)
  if (normalizedBase === 'cm') {
    const largestBulk = sortedUnits.find((u) => u.conversionToBase > 100);
    const meterUnit = sortedUnits.find((u) => u.conversionToBase === 100);

    if (largestBulk && cleanStock >= largestBulk.conversionToBase) {
      const bulkQty = Math.floor(cleanStock / largestBulk.conversionToBase);
      const remainder = Math.round((cleanStock % largestBulk.conversionToBase) * 100) / 100;
      const bulkShortName = largestBulk.unitName.split('(')[0].trim();

      if (remainder === 0) {
        const primary = `${formatNumberID(bulkQty)} ${bulkShortName}`;
        return { primary, secondary, combined: `${primary} (${secondary})` };
      }

      if (remainder >= 100 && meterUnit) {
        const meters = Math.round((remainder / 100) * 100) / 100;
        const primary = `${formatNumberID(bulkQty)} ${bulkShortName} + ${formatNumberID(meters)} Meter`;
        return { primary, secondary, combined: `${primary} (${secondary})` };
      }

      if (remainder >= 100) {
        const meters = Math.round((remainder / 100) * 100) / 100;
        const primary = `${formatNumberID(bulkQty)} ${bulkShortName} + ${formatNumberID(meters)} m`;
        return { primary, secondary, combined: `${primary} (${secondary})` };
      }

      const primary = `${formatNumberID(bulkQty)} ${bulkShortName} + ${formatNumberID(remainder)} cm`;
      return { primary, secondary, combined: `${primary} (${secondary})` };
    }

    if (cleanStock >= 100) {
      const meters = Math.round((cleanStock / 100) * 100) / 100;
      const primary = `${formatNumberID(meters)} Meter`;
      return { primary, secondary, combined: `${primary} (${secondary})` };
    }
  }

  // Special clean breakdown for Berat (base: gram) with Indonesian Ons = 100 gram
  if (normalizedBase === 'gram') {
    const sakUnit = sortedUnits.find((u) => u.conversionToBase >= 25000);
    if (sakUnit && cleanStock >= sakUnit.conversionToBase) {
      const sakCount = Math.floor(cleanStock / sakUnit.conversionToBase);
      const remGram = cleanStock % sakUnit.conversionToBase;
      const shortName = sakUnit.unitName.split('(')[0].trim();
      if (remGram === 0) {
        const primary = `${formatNumberID(sakCount)} ${shortName} (${formatNumberID(cleanStock / 1000)} Kg)`;
        return { primary, secondary, combined: `${primary} (${secondary})` };
      }
      const primary = `${formatNumberID(sakCount)} ${shortName} + ${formatNumberID(remGram / 1000)} Kg`;
      return { primary, secondary, combined: `${primary} (${secondary})` };
    }

    if (cleanStock >= 1000) {
      const kg = Math.round((cleanStock / 1000) * 100) / 100;
      const primary = `${formatNumberID(kg)} Kg`;
      return { primary, secondary, combined: `${primary} (${secondary})` };
    }

    if (cleanStock >= 100) {
      const ons = Math.round((cleanStock / 100) * 100) / 100;
      const primary = `${formatNumberID(ons)} Ons`;
      return { primary, secondary, combined: `${primary} (${secondary})` };
    }
  }

  // General Satuan/Volume decomposition using largest selling unit > 1
  const bigUnit = sortedUnits.find((u) => u.conversionToBase > 1);
  if (bigUnit && cleanStock >= bigUnit.conversionToBase) {
    const bigCount = Math.floor(cleanStock / bigUnit.conversionToBase);
    const rem = Math.round((cleanStock % bigUnit.conversionToBase) * 100) / 100;
    const shortName = bigUnit.unitName.split('(')[0].trim();

    if (rem === 0) {
      const primary = `${formatNumberID(bigCount)} ${shortName}`;
      return { primary, secondary, combined: `${primary} (${secondary})` };
    }
    const primary = `${formatNumberID(bigCount)} ${shortName} + ${formatNumberID(rem)} ${baseUnit}`;
    return { primary, secondary, combined: `${primary} (${secondary})` };
  }

  return {
    primary: secondary,
    secondary,
    combined: secondary,
  };
}

export function generateInvoiceNumber(prefix = 'INV'): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${y}${m}${d}-${rand}`;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}
