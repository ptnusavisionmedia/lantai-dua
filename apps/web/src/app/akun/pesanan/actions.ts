'use server';

import { cancelOrderErrorText, isOrderCode } from '@lantai-dua/shared/order';
import { revalidatePath } from 'next/cache';
import { createServerSupabase } from '@/lib/supabase/server';

export type CancelOrderResult = { ok: true } | { ok: false; error: string };

/** Membatalkan pesanan milik sendiri yang belum mulai disiapkan. Stoknya kembali di database. */
export async function cancelOrderAction(code: string): Promise<CancelOrderResult> {
  if (typeof code !== 'string' || !isOrderCode(code)) {
    return { ok: false, error: cancelOrderErrorText('not_found') };
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('cancel_order', { p_code: code });
  // Juga saat ditolak: status di layar sudah tidak sesuai.
  revalidatePath('/', 'layout');
  return error ? { ok: false, error: cancelOrderErrorText(error.message) } : { ok: true };
}
