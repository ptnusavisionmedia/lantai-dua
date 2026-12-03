import { orderLimitText, unitsLimitText } from './messages';
import type { CartBlocker, CartLine, CartLineState, OrderSettings } from './types';

// Keranjang (desain 1D-1 §5.2). Keranjang tidak mengunci stok; keadaannya dihitung dari data terbaru
// setiap halaman dimuat, dan database memeriksanya lagi saat checkout.

/** Paling banyak 3 unit per varian dalam satu pesanan (C2). Dijaga juga oleh database. */
export const MAX_QTY_PER_VARIANT = 3;

export function cartLineState(line: CartLine): CartLineState {
  if (!line.sellable) {
    return { kind: 'unsellable', tone: 'bad', text: 'Tidak dijual lagi. Hapus dari keranjang.' };
  }
  if (line.stockQty <= 0) {
    return { kind: 'out', tone: 'bad', text: 'Stok habis. Hapus dari keranjang.' };
  }
  if (line.stockQty < line.qty) {
    return {
      kind: 'short',
      tone: 'warn',
      text: `Stok tinggal ${line.stockQty}. Kurangi jumlahnya.`,
    };
  }
  return { kind: 'ok', tone: 'ok', text: 'Stok cukup' };
}

export function cartUnits(lines: Pick<CartLine, 'qty'>[]): number {
  return lines.reduce((sum, l) => sum + l.qty, 0);
}

export function cartTotal(lines: Pick<CartLine, 'qty' | 'priceIdr'>[]): number {
  return lines.reduce((sum, l) => sum + l.qty * l.priceIdr, 0);
}

/** Semua alasan checkout ditahan. Kosong berarti boleh lanjut. */
export function cartBlockers(
  lines: CartLine[],
  settings: OrderSettings,
  activeOrders: number,
): CartBlocker[] {
  const blockers: CartBlocker[] = [];
  if (lines.length === 0) blockers.push({ kind: 'empty', text: 'Keranjang masih kosong.' });
  if (lines.some((l) => cartLineState(l).kind !== 'ok')) {
    blockers.push({ kind: 'line', text: 'Ada barang yang perlu diperbaiki dulu.' });
  }
  if (activeOrders >= settings.maxActiveOrders) {
    blockers.push({ kind: 'order_limit', text: orderLimitText(activeOrders) });
  }
  if (cartUnits(lines) > settings.maxUnitsPerOrder) {
    blockers.push({ kind: 'units', text: unitsLimitText(settings.maxUnitsPerOrder) });
  }
  return blockers;
}
