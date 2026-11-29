'use server';

import {
  cancelErrorText,
  isReservationCode,
  keepErrorText,
  serializeReservationQuery,
} from '@lantai-dua/shared/reservation';
import { revalidatePath } from 'next/cache';
import { getStoreInfo } from '@/lib/reservation-data';
import { createServerSupabase } from '@/lib/supabase/server';

export type CancelResult = { ok: true } | { ok: false; error: string };

/** Membatalkan reservasi milik sendiri lewat fungsi database (batas waktu diperiksa di sana). */
export async function cancelReservationAction(code: string): Promise<CancelResult> {
  const settings = await getStoreInfo();
  if (typeof code !== 'string' || !isReservationCode(code)) {
    return { ok: false, error: cancelErrorText('not_found', settings) };
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('cancel_reservation', { p_code: code });
  if (error) return { ok: false, error: cancelErrorText(error.message, settings) };
  revalidatePath(`/akun/reservasi/${code}`);
  revalidatePath('/akun/reservasi');
  revalidatePath('/akun');
  return { ok: true };
}

export type KeepResult = { ok: true } | { ok: false; error: string };
export type RescheduleResult = { ok: true; href: string } | { ok: false; error: string };

function revalidateReservation(code: string): void {
  revalidatePath(`/akun/reservasi/${code}`);
  revalidatePath('/akun/reservasi');
  revalidatePath('/akun');
}

/** Tetap datang tanpa unit yang diservis: item yang belum dapat unit dilepas (desain 1C-3 §5.7). */
export async function keepWithoutLostAction(code: string): Promise<KeepResult> {
  if (typeof code !== 'string' || !isReservationCode(code)) {
    return { ok: false, error: keepErrorText('not_found') };
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('keep_reservation_without_lost', { p_code: code });
  revalidateReservation(code);
  if (error) return { ok: false, error: keepErrorText(error.message) };
  return { ok: true };
}

/**
 * Ganti jadwal: reservasi dibatalkan, lalu formulir baru dibuka dengan varian yang sama (R5, R6).
 * Varian dibaca dari database, bukan dari halaman.
 */
export async function rescheduleReservationAction(code: string): Promise<RescheduleResult> {
  const settings = await getStoreInfo();
  if (typeof code !== 'string' || !isReservationCode(code)) {
    return { ok: false, error: cancelErrorText('not_found', settings) };
  }
  const supabase = await createServerSupabase();
  const { data, error: readError } = await supabase
    .from('reservations')
    .select('reservation_items(variant:product_variants(sku))')
    .eq('code', code)
    .maybeSingle();
  if (readError || !data) return { ok: false, error: cancelErrorText('not_found', settings) };
  const skus = (data.reservation_items as unknown as { variant: { sku: string } | null }[])
    .map((i) => i.variant?.sku)
    .filter((s): s is string => typeof s === 'string');

  const { error } = await supabase.rpc('cancel_reservation', { p_code: code });
  revalidateReservation(code);
  if (error) return { ok: false, error: cancelErrorText(error.message, settings) };
  const query = serializeReservationQuery({ skus, tanggal: null, jam: null, bawa: null });
  return { ok: true, href: `/reservasi/baru${query}` };
}
