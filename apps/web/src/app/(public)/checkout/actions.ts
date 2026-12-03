'use server';

import { checkoutErrorText } from '@lantai-dua/shared/order';
import { normalizeWhatsapp } from '@lantai-dua/shared/whatsapp';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getOrderSettings } from '@/lib/order-data';
import { createServerSupabase } from '@/lib/supabase/server';

export type CheckoutInput = {
  pickupName: string;
  pickupWhatsapp: string;
  note: string;
  /** Total yang terlihat pelanggan saat menekan Buat pesanan (C5). */
  expectedTotal: number;
  /** Diisi kalau profil belum punya nomor WhatsApp (A4). */
  profileWhatsapp?: string;
};

export type CheckoutFailure = {
  ok: false;
  code: string;
  error: string;
  /** Masalahnya ada di keranjang, jadi pelanggan diarahkan ke sana. */
  backToCart: boolean;
};

const BACK_TO_CART = [
  'stock_short',
  'not_sellable',
  'cart_empty',
  'order_units_limit',
  'order_limit',
];

/**
 * Membuat pesanan ambil di toko. Stok, harga, dan semua batas diperiksa fungsi `checkout` dalam satu
 * transaksi. Kalau berhasil, langsung diarahkan ke detail pesanan dari server, supaya halaman
 * checkout tidak sempat dirender ulang dengan keranjang kosong.
 */
export async function checkoutAction(input: CheckoutInput): Promise<CheckoutFailure> {
  const settings = await getOrderSettings();
  const failed = (code: string): CheckoutFailure => ({
    ok: false,
    code,
    error: checkoutErrorText(code, settings),
    backToCart: BACK_TO_CART.includes(code),
  });

  const pickup = normalizeWhatsapp(String(input?.pickupWhatsapp ?? ''));
  if (!pickup) return failed('invalid_whatsapp');
  let profile: string | undefined;
  if (typeof input.profileWhatsapp === 'string') {
    const own = normalizeWhatsapp(input.profileWhatsapp);
    if (!own) return failed('invalid_whatsapp');
    profile = own;
  }
  if (!Number.isInteger(input.expectedTotal)) return failed('price_changed');

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('checkout', {
    p_pickup_name: String(input.pickupName ?? ''),
    p_pickup_whatsapp: pickup,
    p_note: String(input.note ?? ''),
    p_expected_total: input.expectedTotal,
    p_profile_whatsapp: profile,
  });
  if (error) return failed(error.message);

  revalidatePath('/', 'layout');
  redirect(`/akun/pesanan/${data}?baru=1`);
}
