'use server';

import { cartErrorText } from '@lantai-dua/shared/order';
import { revalidatePath } from 'next/cache';
import { getOrderSettings } from '@/lib/order-data';
import { createServerSupabase } from '@/lib/supabase/server';

// Semua aturan keranjang (batas jumlah, stok, peran) diperiksa fungsi database. Di sini galatnya
// hanya diubah menjadi kalimat.

export type CartResult = { ok: true } | { ok: false; error: string };
export type AddResult = { ok: true; qty: number } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Jumlah di header ada di layout, jadi seluruh pohon dimuat ulang. */
function revalidateShop(): void {
  revalidatePath('/', 'layout');
}

export async function addToCartAction(sku: string): Promise<AddResult> {
  const settings = await getOrderSettings();
  if (typeof sku !== 'string' || sku.length > 100) {
    return { ok: false, error: cartErrorText('not_sellable', settings) };
  }
  const supabase = await createServerSupabase();
  const variant = await supabase.from('product_variants').select('id').eq('sku', sku).maybeSingle();
  if (variant.error) return { ok: false, error: cartErrorText('', settings) };
  if (!variant.data) return { ok: false, error: cartErrorText('not_sellable', settings) };
  const { data, error } = await supabase.rpc('cart_add', { p_variant_id: variant.data.id });
  if (error) return { ok: false, error: cartErrorText(error.message, settings) };
  revalidateShop();
  return { ok: true, qty: data };
}

export async function setCartQtyAction(variantId: string, qty: number): Promise<CartResult> {
  const settings = await getOrderSettings();
  if (typeof variantId !== 'string' || !UUID.test(variantId) || !Number.isInteger(qty)) {
    return { ok: false, error: cartErrorText('', settings) };
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('cart_set_qty', { p_variant_id: variantId, p_qty: qty });
  // Juga saat ditolak: stok atau status jual di layar sudah tidak sesuai.
  revalidateShop();
  return error ? { ok: false, error: cartErrorText(error.message, settings) } : { ok: true };
}

export async function removeFromCartAction(variantId: string): Promise<CartResult> {
  return setCartQtyAction(variantId, 0);
}
