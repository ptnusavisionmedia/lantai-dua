import { WHATSAPP_INVALID } from '../whatsapp';
import type { OrderSettings } from './types';

// Teks untuk kode galat database (`raise exception`) di keranjang, checkout, dan batal.

/** Nama pengambil paling banyak 80 karakter. */
export const PICKUP_NAME_MAX = 80;
/** Catatan pesanan paling banyak 200 karakter. */
export const PICKUP_NOTE_MAX = 200;

export const CART_ONLY_CUSTOMER = 'Keranjang hanya untuk akun pelanggan.';
const FALLBACK = 'Gagal menyimpan. Coba lagi sebentar.';

export const orderLimitText = (active: number) =>
  `Lu sudah punya ${active} pesanan aktif. Selesaikan atau batalkan salah satunya dulu.`;
export const unitsLimitText = (max: number) => `Satu pesanan paling banyak ${max} unit.`;

export function cartErrorText(code: string, settings: OrderSettings): string {
  switch (code) {
    case 'not_customer':
      return CART_ONLY_CUSTOMER;
    case 'not_sellable':
      return 'Barang ini sudah tidak dijual.';
    case 'out_of_stock':
      return 'Stok varian ini tidak cukup.';
    case 'qty_limit':
      return 'Jumlah maksimal untuk varian ini sudah di keranjang.';
    case 'order_units_limit':
      return unitsLimitText(settings.maxUnitsPerOrder);
    default:
      return FALLBACK;
  }
}

export function checkoutErrorText(code: string, settings: OrderSettings): string {
  switch (code) {
    case 'invalid_name':
      return `Isi nama pengambil, paling banyak ${PICKUP_NAME_MAX} karakter.`;
    case 'invalid_whatsapp':
      return WHATSAPP_INVALID;
    case 'whatsapp_required':
      return 'Isi nomor WhatsApp lu dulu.';
    case 'note_too_long':
      return `Catatan paling banyak ${PICKUP_NOTE_MAX} karakter.`;
    case 'order_limit':
      return orderLimitText(settings.maxActiveOrders);
    case 'cart_empty':
      return 'Keranjang masih kosong.';
    case 'stock_short':
      return 'Stok beberapa barang tidak cukup. Cek keranjang lagi.';
    case 'not_sellable':
      return 'Ada barang yang sudah tidak dijual. Cek keranjang lagi.';
    case 'price_changed':
      return 'Harga ada yang berubah. Cek lagi totalnya sebelum memesan.';
    case 'order_units_limit':
      return unitsLimitText(settings.maxUnitsPerOrder);
    case 'not_customer':
      return CART_ONLY_CUSTOMER;
    default:
      return FALLBACK;
  }
}

export function cancelOrderErrorText(code: string): string {
  switch (code) {
    case 'not_found':
      return 'Pesanan tidak ditemukan.';
    case 'not_cancellable':
      return 'Pesanan ini sudah tidak bisa dibatalkan. Statusnya baru saja berubah.';
    default:
      return FALLBACK;
  }
}
