import {
  addDays,
  type BoardUnit,
  type BoardUnitRow,
  fromBoardUnitRow,
  fromOperatorRow,
  fromUnitEventRow,
  isReservationCode,
  type OpeningWeek,
  type OperatorReservation,
  type OperatorReservationRow,
  type UnitEvent,
} from '@lantai-dua/shared/reservation';
import { cache } from 'react';
import { createServerSupabase } from './supabase/server';

// Data layar operator. Staf membaca reservasi lewat RLS 1C-1; nama dan WhatsApp pelanggan hanya
// lewat `reservation_contacts` (O7, desain 1C-2 §6.3).

const OPERATOR_SELECT =
  'id, code, status, starts_at, ends_at, note, cancel_reason, created_at, reservation_items(variant:product_variants(name, product:products(model_name, brand:brands(name), category:categories(hygiene_note))), unit:demo_units!reservation_items_unit_id_fkey(id, code, area:demo_areas(name)), lost_unit:demo_units!reservation_items_lost_unit_id_fkey(code, service_until, area:demo_areas(name))), reservation_seats(area_id)';

/** Batas kontak per panggilan `reservation_contacts`. */
const CONTACT_BATCH = 200;

/** Awal tanggal WIB sebagai timestamptz. */
const dayStart = (date: string) => `${date}T00:00:00+07:00`;

async function withContacts(rows: OperatorReservationRow[]): Promise<OperatorReservation[]> {
  if (rows.length === 0) return [];
  const supabase = await createServerSupabase();
  const contacts = new Map<string, { full_name: string; whatsapp: string | null }>();
  for (let i = 0; i < rows.length; i += CONTACT_BATCH) {
    const { data, error } = await supabase.rpc('reservation_contacts', {
      p_reservation_ids: rows.slice(i, i + CONTACT_BATCH).map((r) => r.id),
    });
    if (error) throw new Error(`Kontak pelanggan gagal dimuat: ${error.message}`);
    for (const c of data) contacts.set(c.reservation_id, c);
  }
  return rows.map((r) => fromOperatorRow(r, contacts.get(r.id)));
}

/** Semua reservasi yang mulai pada tanggal WIB `today`, urut menurut jam mulai. */
export const listTodayForOperator = cache(async (today: string): Promise<OperatorReservation[]> => {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('reservations')
    .select(OPERATOR_SELECT)
    .gte('starts_at', dayStart(today))
    .lt('starts_at', dayStart(addDays(today, 1)))
    .order('starts_at');
  if (error) throw new Error(`Reservasi hari ini gagal dimuat: ${error.message}`);
  return withContacts(data as unknown as OperatorReservationRow[]);
});

/** Reservasi Tidak tercatat yang mulai dalam 7 hari terakhir, paling lama dulu (R12). */
export const listUnrecorded = cache(async (today: string): Promise<OperatorReservation[]> => {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('reservations')
    .select(OPERATOR_SELECT)
    .eq('status', 'unrecorded')
    .gte('starts_at', dayStart(addDays(today, -7)))
    .order('starts_at');
  if (error) throw new Error(`Reservasi yang perlu dikoreksi gagal dimuat: ${error.message}`);
  return withContacts(data as unknown as OperatorReservationRow[]);
});

/** Satu reservasi untuk halaman detail operator; null kalau kodenya tidak sah atau tidak ada. */
export const getOperatorReservation = cache(
  async (code: string): Promise<OperatorReservation | null> => {
    if (!isReservationCode(code)) return null;
    const supabase = await createServerSupabase();
    const { data, error } = await supabase
      .from('reservations')
      .select(OPERATOR_SELECT)
      .eq('code', code)
      .maybeSingle();
    if (error) throw new Error(`Reservasi gagal dimuat: ${error.message}`);
    if (!data) return null;
    const [r] = await withContacts([data as unknown as OperatorReservationRow]);
    return r ?? null;
  },
);

// ── Unit demo (desain 1C-3 §5.1–§5.6) ─────────────────────────────────────────

const UNIT_SELECT =
  'id, code, status, service_until, status_changed_at, variant:product_variants(name, product:products(model_name, brand:brands(name))), area:demo_areas(id, name, is_reservable, capacity)';

const UNIT_CODE = /^DM-[A-Z]-[0-9]{3}$/;

/** Unit yang belum pensiun, urut menurut area lalu kode. */
export const listBoardUnits = cache(async (): Promise<BoardUnit[]> => {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('demo_units')
    .select(UNIT_SELECT)
    .neq('status', 'retired')
    .order('code');
  if (error) throw new Error(`Unit demo gagal dimuat: ${error.message}`);
  return (data as unknown as BoardUnitRow[])
    .map(fromBoardUnitRow)
    .sort((a, b) => a.areaName.localeCompare(b.areaName, 'id') || a.code.localeCompare(b.code));
});

/** Satu unit (termasuk yang pensiun) untuk halaman unit; null kalau kodenya tidak ada. */
export const getBoardUnit = cache(async (code: string): Promise<BoardUnit | null> => {
  if (!UNIT_CODE.test(code)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('demo_units')
    .select(UNIT_SELECT)
    .eq('code', code)
    .maybeSingle();
  if (error) throw new Error(`Unit demo gagal dimuat: ${error.message}`);
  return data ? fromBoardUnitRow(data as unknown as BoardUnitRow) : null;
});

/** Reservasi aktif yang sesinya belum berakhir, dari id reservasi itu, urut menurut jam mulai. */
async function activeReservationsByIds(ids: string[]): Promise<OperatorReservation[]> {
  if (ids.length === 0) return [];
  const supabase = await createServerSupabase();
  const rows: OperatorReservationRow[] = [];
  for (let i = 0; i < ids.length; i += CONTACT_BATCH) {
    const { data, error } = await supabase
      .from('reservations')
      .select(OPERATOR_SELECT)
      .in('id', ids.slice(i, i + CONTACT_BATCH))
      .in('status', ['scheduled', 'checked_in'])
      .gt('ends_at', new Date().toISOString())
      .order('starts_at');
    if (error) throw new Error(`Reservasi gagal dimuat: ${error.message}`);
    rows.push(...(data as unknown as OperatorReservationRow[]));
  }
  rows.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  return withContacts(rows);
}

/** Reservasi aktif yang memakai unit itu atau kehilangan unit itu karena servis. */
export const listUnitReservations = cache(
  async (unitId: string): Promise<OperatorReservation[]> => {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase
      .from('reservation_items')
      .select('reservation_id')
      .or(`unit_id.eq.${unitId},lost_unit_id.eq.${unitId}`)
      // Hanya item aktif: riwayat lama bisa melewati batas 1000 baris PostgREST (review I3).
      .eq('is_active', true);
    if (error) throw new Error(`Reservasi unit gagal dimuat: ${error.message}`);
    return activeReservationsByIds([...new Set(data.map((i) => i.reservation_id as string))]);
  },
);

/** Reservasi aktif yang sesinya belum berakhir dan punya item belum dapat unit (desain §5.6). */
export const listLostReservations = cache(async (): Promise<OperatorReservation[]> => {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('reservation_items')
    .select('reservation_id')
    .is('unit_id', null)
    .eq('is_active', true);
  if (error) throw new Error(`Reservasi tanpa unit gagal dimuat: ${error.message}`);
  return activeReservationsByIds([...new Set(data.map((i) => i.reservation_id as string))]);
});

/** 20 riwayat terakhir unit itu, dengan nama staf (`unit_history`). */
export const getUnitHistory = cache(async (code: string): Promise<UnitEvent[]> => {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('unit_history', { p_code: code });
  if (error) throw new Error(`Riwayat unit gagal dimuat: ${error.message}`);
  return data.map(fromUnitEventRow);
});

const clock = (t: string | null) => (t ? t.slice(0, 5).replace(':', '.') : null);

/** Jam buka per hari dan tanggal libur 15 hari ke depan, untuk perkiraan servis bawaan. */
export const getOpeningWeek = cache(async (today: string): Promise<OpeningWeek> => {
  const supabase = await createServerSupabase();
  const [hours, closures] = await Promise.all([
    supabase.from('opening_hours').select('isodow, opens_at, closes_at'),
    supabase
      .from('store_closures')
      .select('date')
      .gte('date', today)
      .lte('date', addDays(today, 15)),
  ]);
  if (hours.error) throw new Error(`Jam buka gagal dimuat: ${hours.error.message}`);
  if (closures.error) throw new Error(`Hari libur gagal dimuat: ${closures.error.message}`);
  const byIsoDow: OpeningWeek['byIsoDow'] = {
    1: null,
    2: null,
    3: null,
    4: null,
    5: null,
    6: null,
    7: null,
  };
  for (const h of hours.data) {
    const opens = clock(h.opens_at);
    const closes = clock(h.closes_at);
    byIsoDow[h.isodow as keyof OpeningWeek['byIsoDow']] =
      opens && closes ? { opens, closes } : null;
  }
  return { byIsoDow, closures: closures.data.map((c) => c.date) };
});

/** Jam buka toko pada tanggal WIB itu ("10.00"), atau null kalau tutup atau libur. */
export const getOpeningToday = cache(
  async (today: string): Promise<{ opens: string; closes: string } | null> => {
    const supabase = await createServerSupabase();
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
    const isodow = weekday === 0 ? 7 : weekday;
    const [hours, closure] = await Promise.all([
      supabase.from('opening_hours').select('opens_at, closes_at').eq('isodow', isodow).single(),
      supabase.from('store_closures').select('date').eq('date', today).maybeSingle(),
    ]);
    if (hours.error) throw new Error(`Jam buka gagal dimuat: ${hours.error.message}`);
    if (closure.data || !hours.data.opens_at || !hours.data.closes_at) return null;
    const clock = (t: string) => t.slice(0, 5).replace(':', '.');
    return { opens: clock(hours.data.opens_at), closes: clock(hours.data.closes_at) };
  },
);
