'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentViewer } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';

export type WishlistResult = { ok: true } | { ok: false; error: string };

const FAILED: WishlistResult = { ok: false, error: 'Gagal menyimpan. Coba lagi sebentar.' };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Menyimpan produk ke wishlist sendiri. RLS menolak selain pelanggan dan produk di luar katalog. */
export async function saveWishlistAction(productId: string): Promise<WishlistResult> {
  const { userId } = await getCurrentViewer();
  if (!userId || typeof productId !== 'string' || !UUID.test(productId)) return FAILED;
  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from('wishlist_items')
    .upsert(
      { customer_id: userId, product_id: productId },
      { onConflict: 'customer_id,product_id', ignoreDuplicates: true },
    );
  if (error) return FAILED;
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function removeWishlistAction(productId: string): Promise<WishlistResult> {
  const { userId } = await getCurrentViewer();
  if (!userId || typeof productId !== 'string' || !UUID.test(productId)) return FAILED;
  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from('wishlist_items')
    .delete()
    .eq('customer_id', userId)
    .eq('product_id', productId);
  if (error) return FAILED;
  revalidatePath('/', 'layout');
  return { ok: true };
}
