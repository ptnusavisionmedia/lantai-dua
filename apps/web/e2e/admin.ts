/**
 * Helper KHUSUS TES e2e: membersihkan dan menyiapkan reservasi akun tes.
 * Membaca secret key dari `.env.local` root (bukan dari env aplikasi web), dan tidak pernah
 * diimpor oleh kode aplikasi. Tanpa pembersihan ini, batas 10 reservasi per 24 jam akan
 * memblokir run e2e berikutnya.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { PASSWORD } from './data';

const noSession = { auth: { persistSession: false, autoRefreshToken: false } } as const;

function rootEnv(): Record<string, string | undefined> {
  return parseEnv(readFileSync(resolve(process.cwd(), '../../.env.local'), 'utf8'));
}

export function adminClient(): SupabaseClient {
  const env = rootEnv();
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    throw new Error('SUPABASE_URL dan SUPABASE_SECRET_KEY belum ada di .env.local root');
  }
  return createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, noSession);
}

async function userIds(admin: SupabaseClient, emails: string[]): Promise<string[]> {
  const wanted = new Set(emails.map((e) => e.toLowerCase()));
  const ids: string[] = [];
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`daftar akun: ${error.message}`);
    for (const u of data.users) if (u.email && wanted.has(u.email.toLowerCase())) ids.push(u.id);
    if (data.users.length < 200) break;
  }
  return ids;
}

/** Menghapus semua reservasi milik akun-akun ini (item dan kursi ikut terhapus). */
export async function clearReservations(emails: string[]): Promise<void> {
  const admin = adminClient();
  const ids = await userIds(admin, emails);
  if (ids.length === 0) return;
  const { error } = await admin.from('reservations').delete().in('customer_id', ids);
  if (error) throw new Error(`hapus reservasi: ${error.message}`);
}

/** Mengisi (atau mengosongkan) nomor WhatsApp profil akun tes. */
export async function setWhatsapp(email: string, whatsapp: string | null): Promise<void> {
  const admin = adminClient();
  const [id] = await userIds(admin, [email]);
  if (!id) throw new Error(`akun ${email} tidak ada`);
  const { error } = await admin.from('profiles').update({ whatsapp }).eq('id', id);
  if (error) throw new Error(`nomor WhatsApp ${email}: ${error.message}`);
}

/** Nomor WhatsApp yang tersimpan di profil akun tes. */
export async function whatsappOf(email: string): Promise<string | null> {
  const admin = adminClient();
  const [id] = await userIds(admin, [email]);
  const { data, error } = await admin.from('profiles').select('whatsapp').eq('id', id).single();
  if (error) throw new Error(`profil ${email}: ${error.message}`);
  return (data as { whatsapp: string | null }).whatsapp;
}

/** Waktu sekarang ditambah `m` menit (boleh negatif). */
export function minutesFromNow(m: number): Date {
  return new Date(Date.now() + m * 60_000);
}

const range = (from: string, to: string) => `[${from},${to})`;

/**
 * Menggeser jadwal reservasi; periode item dan kursi ikut bergeser lewat trigger.
 * Database dev dipakai bersama, jadi di jam tujuan bisa sudah ada reservasi lain di meja yang
 * sama. Sebelum digeser, nomor kursinya diganti ke nomor yang kosong di jam asal dan jam tujuan.
 */
export async function shiftReservation(code: string, startsAt: Date, minutes = 30): Promise<void> {
  const admin = adminClient();
  const from = startsAt.toISOString();
  const to = new Date(startsAt.getTime() + minutes * 60_000).toISOString();
  const { data: r, error } = await admin
    .from('reservations')
    .select(
      'id, starts_at, ends_at, reservation_seats(id, area_id, seat_no, area:demo_areas(capacity))',
    )
    .eq('code', code)
    .single();
  if (error) throw new Error(`reservasi ${code}: ${error.message}`);
  const res = r as unknown as {
    id: string;
    starts_at: string;
    ends_at: string;
    reservation_seats: {
      id: string;
      area_id: string;
      seat_no: number;
      area: { capacity: number } | null;
    }[];
  };
  for (const seat of res.reservation_seats) {
    const used = new Set<number>();
    for (const period of [range(res.starts_at, res.ends_at), range(from, to)]) {
      const { data: others } = await admin
        .from('reservation_seats')
        .select('seat_no')
        .eq('area_id', seat.area_id)
        .eq('is_active', true)
        .neq('reservation_id', res.id)
        .overlaps('period', period);
      for (const o of others ?? []) used.add(o.seat_no as number);
    }
    if (!used.has(seat.seat_no)) continue;
    const capacity = seat.area?.capacity ?? 0;
    const free = Array.from({ length: capacity }, (_, i) => i + 1).find((n) => !used.has(n));
    if (free === undefined) throw new Error(`meja penuh di jam tujuan untuk ${code}`);
    const { error: seatError } = await admin
      .from('reservation_seats')
      .update({ seat_no: free })
      .eq('id', seat.id);
    if (seatError) throw new Error(`ganti kursi ${code}: ${seatError.message}`);
  }
  await updateReservation(code, { starts_at: from, ends_at: to });
}

/** Status reservasi saat ini, dibaca lewat admin. */
export async function reservationStatus(code: string): Promise<string> {
  const { data, error } = await adminClient()
    .from('reservations')
    .select('status')
    .eq('code', code)
    .single();
  if (error) throw new Error(`status ${code}: ${error.message}`);
  return (data as { status: string }).status;
}

/** Mengubah kolom reservasi langsung lewat admin, untuk menyiapkan keadaan tes. */
export async function updateReservation(
  code: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const { error } = await adminClient().from('reservations').update(patch).eq('code', code);
  if (error) throw new Error(`ubah reservasi ${code}: ${error.message}`);
}

/** Membuat reservasi sebagai pelanggan lewat fungsi database, lalu mengembalikan kodenya. */
export async function reserveAs(
  email: string,
  skus: string[],
  startsAt: string,
  note: string | null = null,
): Promise<string> {
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
    noSession,
  );
  const auth = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (auth.error) throw new Error(`login ${email}: ${auth.error.message}`);
  const { data: variants, error: vError } = await client.rpc('reservable_variants');
  if (vError) throw new Error(`varian: ${vError.message}`);
  const ids = skus.map((sku) => {
    const v = (variants as { sku: string; variant_id: string }[]).find((x) => x.sku === sku);
    if (!v) throw new Error(`varian ${sku} tidak bisa direservasi`);
    return v.variant_id;
  });
  const { data, error } = await client.rpc('create_reservation', {
    p_variant_ids: ids,
    p_starts_at: startsAt,
    p_note: note,
  });
  await client.auth.signOut();
  if (error) throw new Error(`reservasi ${email}: ${error.message}`);
  return data as string;
}

/** Tanggal WIB hari ini + `days`, sebagai `YYYY-MM-DD`. */
export function wibDateIn(days: number): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000 + days * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

/** Awal slot `hhmm` ("14.00") pada tanggal WIB itu, sebagai timestamptz. */
export function startsAtOn(day: string, hhmm: string): string {
  return `${day}T${hhmm.replace('.', ':')}:00+07:00`;
}

// ── Unit demo (Fase 1C-3) ─────────────────────────────────────────────────────

async function unitIdOf(code: string): Promise<string> {
  const { data, error } = await adminClient()
    .from('demo_units')
    .select('id')
    .eq('code', code)
    .single();
  if (error) throw new Error(`unit ${code}: ${error.message}`);
  return (data as { id: string }).id;
}

/** Menghapus unit tes beserta item reservasi yang memakai atau kehilangan unit itu. */
export async function deleteTestUnits(codes: string[]): Promise<void> {
  const admin = adminClient();
  const { data } = await admin.from('demo_units').select('id').in('code', codes);
  const ids = (data ?? []).map((u) => u.id as string);
  if (ids.length === 0) return;
  await admin.from('reservation_items').delete().in('unit_id', ids);
  await admin.from('reservation_items').delete().in('lost_unit_id', ids);
  const { error } = await admin.from('demo_units').delete().in('id', ids);
  if (error) throw new Error(`hapus unit tes: ${error.message}`);
}

/** Membuat unit tes untuk varian `sku` di Meja Kontrol. Sisa run sebelumnya dihapus dulu. */
export async function createTestUnit(code: string, sku: string): Promise<string> {
  await deleteTestUnits([code]);
  const admin = adminClient();
  const [variant, area] = await Promise.all([
    admin.from('product_variants').select('id').eq('sku', sku).single(),
    admin.from('demo_areas').select('id').eq('slug', 'meja-kontrol').single(),
  ]);
  if (variant.error || area.error) throw new Error(`unit tes ${code}: varian atau area tidak ada`);
  const { data, error } = await admin
    .from('demo_units')
    .insert({ code, variant_id: variant.data.id, area_id: area.data.id, status: 'available' })
    .select('id')
    .single();
  if (error) throw new Error(`unit tes ${code}: ${error.message}`);
  return (data as { id: string }).id;
}

/** Mengubah status unit langsung lewat admin. Trigger R6 tetap berjalan. */
export async function setUnitStatus(
  code: string,
  status: string,
  serviceUntil: Date | null = null,
): Promise<void> {
  const { error } = await adminClient()
    .from('demo_units')
    .update({ status, service_until: serviceUntil ? serviceUntil.toISOString() : null })
    .eq('code', code);
  if (error) throw new Error(`status unit ${code}: ${error.message}`);
}

async function itemOf(reservationCode: string, sku: string) {
  const { data, error } = await adminClient()
    .from('reservation_items')
    .select(
      'id, unit:demo_units!reservation_items_unit_id_fkey(code), variant:product_variants!inner(sku), reservation:reservations!inner(code)',
    )
    .eq('reservation.code', reservationCode)
    .eq('variant.sku', sku)
    .single();
  if (error) throw new Error(`item ${reservationCode} ${sku}: ${error.message}`);
  return data as unknown as { id: string; unit: { code: string } | null };
}

/** Kode unit yang sedang dipegang item varian `sku` di reservasi itu, atau null. */
export async function unitOfItem(reservationCode: string, sku: string): Promise<string | null> {
  return (await itemOf(reservationCode, sku)).unit?.code ?? null;
}

/** Menyiapkan item yang belum dapat unit karena `unitCode` (logika R6 sendiri dites di database). */
export async function markItemLost(
  reservationCode: string,
  sku: string,
  unitCode: string,
): Promise<void> {
  const item = await itemOf(reservationCode, sku);
  const { error } = await adminClient()
    .from('reservation_items')
    .update({ unit_id: null, lost_unit_id: await unitIdOf(unitCode) })
    .eq('id', item.id);
  if (error) throw new Error(`tandai item hilang: ${error.message}`);
}

/** Tanggal dan jam WIB untuk kolom formulir: `{ date: 'YYYY-MM-DD', time: 'HH:MM' }`. */
export function wibFields(at: Date): { date: string; time: string } {
  const local = new Date(at.getTime() + 7 * 60 * 60 * 1000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

/** Jam buka toko hari ini (WIB) dalam menit sejak tengah malam, atau null kalau tutup. */
export async function openMinutesToday(): Promise<{ opens: number; closes: number } | null> {
  const today = wibDateIn(0);
  const day = new Date(`${today}T00:00:00Z`).getUTCDay();
  const admin = adminClient();
  const [hours, closure] = await Promise.all([
    admin
      .from('opening_hours')
      .select('opens_at, closes_at')
      .eq('isodow', day === 0 ? 7 : day)
      .single(),
    admin.from('store_closures').select('date').eq('date', today).maybeSingle(),
  ]);
  if (closure.data || !hours.data?.opens_at || !hours.data?.closes_at) return null;
  const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return { opens: mins(hours.data.opens_at), closes: mins(hours.data.closes_at) };
}

/**
 * Riwayat panjang untuk unit tes: `count` reservasi lama yang sudah dibatalkan, masing-masing dengan
 * satu item nonaktif pada unit itu. Dipakai untuk memastikan daftar reservasi unit tidak terpotong
 * batas 1000 baris PostgREST (temuan review I3).
 */
export async function addUnitHistory(
  email: string,
  unitCode: string,
  sku: string,
  count: number,
): Promise<void> {
  const admin = adminClient();
  const [customer] = await userIds(admin, [email]);
  if (!customer) throw new Error(`akun ${email} tidak ada`);
  const unit = await unitIdOf(unitCode);
  const { data: variant, error: vError } = await admin
    .from('product_variants')
    .select('id')
    .eq('sku', sku)
    .single();
  if (vError) throw new Error(`varian ${sku}: ${vError.message}`);

  const alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  const code = () =>
    `L2D-${Array.from({ length: 8 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('')}`;
  const day = 24 * 60 * 60 * 1000;
  const rows = Array.from({ length: count }, (_, i) => {
    const starts = new Date(Date.now() - (i + 2) * day);
    return {
      code: code(),
      customer_id: customer,
      starts_at: starts.toISOString(),
      ends_at: new Date(starts.getTime() + 30 * 60_000).toISOString(),
      status: 'cancelled',
      cancelled_at: starts.toISOString(),
      // Dibuat jauh di masa lalu, supaya batas 10 reservasi per 24 jam tidak ikut terhitung.
      created_at: new Date(starts.getTime() - day).toISOString(),
    };
  });
  const { data: inserted, error } = await admin
    .from('reservations')
    .insert(rows)
    .select('id, starts_at, ends_at');
  if (error) throw new Error(`riwayat reservasi: ${error.message}`);
  const items = (inserted as { id: string; starts_at: string; ends_at: string }[]).map((r) => ({
    reservation_id: r.id,
    variant_id: variant.id,
    unit_id: unit,
    period: `[${r.starts_at},${r.ends_at})`,
    is_active: false,
  }));
  for (let i = 0; i < items.length; i += 500) {
    const { error: itemError } = await admin
      .from('reservation_items')
      .insert(items.slice(i, i + 500));
    if (itemError) throw new Error(`riwayat item: ${itemError.message}`);
  }
}

// ── Keranjang, pesanan, dan wishlist (Fase 1D-1) ──────────────────────────────

export async function stockQtyOf(sku: string): Promise<number> {
  const { data, error } = await adminClient()
    .from('product_variants')
    .select('stock_qty')
    .eq('sku', sku)
    .single();
  if (error) throw new Error(`stok ${sku}: ${error.message}`);
  return (data as { stock_qty: number }).stock_qty;
}

export async function setStockQty(sku: string, qty: number): Promise<void> {
  const { error } = await adminClient()
    .from('product_variants')
    .update({ stock_qty: qty })
    .eq('sku', sku);
  if (error) throw new Error(`ubah stok ${sku}: ${error.message}`);
}

/**
 * Menghapus pesanan (beserta riwayat stoknya), keranjang, dan wishlist akun tes. Stok tidak ikut
 * kembali; tes mengembalikannya sendiri lewat `setStockQty`.
 */
export async function clearCustomerShop(email: string): Promise<void> {
  const admin = adminClient();
  const ids = await userIds(admin, [email]);
  const { data: orders, error } = await admin.from('orders').select('id').in('customer_id', ids);
  if (error) throw new Error(`pesanan ${email}: ${error.message}`);
  const orderIds = (orders ?? []).map((o) => o.id as string);
  const steps = [
    () => admin.from('stock_movements').delete().in('order_id', orderIds),
    () => admin.from('orders').delete().in('id', orderIds),
    () => admin.from('cart_items').delete().in('customer_id', ids),
    () => admin.from('wishlist_items').delete().in('customer_id', ids),
  ];
  for (const step of steps) {
    const { error: failed } = await step();
    if (failed) throw new Error(`bersihkan ${email}: ${failed.message}`);
  }
}

/** Memindahkan status pesanan lewat admin, seperti yang nanti dilakukan staf (1D-2). */
export async function setOrderStatus(code: string, status: string): Promise<void> {
  const { error } = await adminClient().from('orders').update({ status }).eq('code', code);
  if (error) throw new Error(`status pesanan ${code}: ${error.message}`);
}
