import { type CartLine, fromCartLineRow, type OrderSettings } from '@lantai-dua/shared/order';
import { cache } from 'react';
import { getCurrentViewer } from './auth';
import { createServerSupabase } from './supabase/server';

// Data keranjang dan pesanan milik pelanggan (desain 1D-1 §8). Semua dibaca dengan sesi pengunjung;
// tulis hanya lewat fungsi database.

/**
 * Siapa yang membuka halaman belanja. Akun nonaktif diperlakukan sebagai tamu: tautan Masuk
 * mengarahkannya ke halaman akun nonaktif.
 */
export type Shopper = 'guest' | 'customer' | 'staff';

export const getShopper = cache(async (): Promise<Shopper> => {
  const { viewer } = await getCurrentViewer();
  if (viewer.kind !== 'active') return 'guest';
  return viewer.role === 'customer' ? 'customer' : 'staff';
});

/** Batas pesanan dari pengaturan toko. */
export const getOrderSettings = cache(async (): Promise<OrderSettings> => {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('store_settings')
    .select('max_active_orders, max_units_per_order')
    .single();
  if (error) throw new Error(`Pengaturan toko gagal dimuat: ${error.message}`);
  return { maxActiveOrders: data.max_active_orders, maxUnitsPerOrder: data.max_units_per_order };
});

/** Isi keranjang pelanggan dengan harga, stok, dan status jual terbaru. */
export const getCart = cache(async (): Promise<CartLine[]> => {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('cart_lines');
  if (error) throw new Error(`Keranjang gagal dimuat: ${error.message}`);
  return data.map(fromCartLineRow);
});

/** Jumlah semua unit di keranjang untuk header. 0 untuk bukan pelanggan. */
export const getCartUnits = cache(async (): Promise<number> => {
  if ((await getShopper()) !== 'customer') return 0;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('cart_items').select('qty');
  if (error) throw new Error(`Jumlah keranjang gagal dimuat: ${error.message}`);
  return data.reduce((sum, row) => sum + row.qty, 0);
});

/** Jumlah pesanan pelanggan yang masih berjalan (dihitung ke batas pesanan aktif). */
export const countMyActiveOrders = cache(async (): Promise<number> => {
  const { userId } = await getCurrentViewer();
  if (!userId) return 0;
  const supabase = await createServerSupabase();
  const { count, error } = await supabase
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .eq('customer_id', userId)
    .in('status', ['pending', 'preparing', 'ready']);
  if (error) throw new Error(`Pesanan aktif gagal dimuat: ${error.message}`);
  return count ?? 0;
});
