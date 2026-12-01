import {
  addDays,
  fromOpeningRows,
  fromShowroomSeatsRow,
  fromShowroomUnitRow,
  type OpeningWeek,
  type ShowroomSeats,
  type ShowroomUnit,
  wibDate,
} from '@lantai-dua/shared/reservation';
import { cache } from 'react';
import { createServerSupabase } from './supabase/server';

// Data halaman showroom, bagian Kunjungi showroom di beranda, dan footer (desain 1C-4 §8). Tamu
// membaca unit dan meja hanya lewat showroom_units dan showroom_seats; data reservasi tidak terbaca.

/** Libur khusus yang ikut dimuat: 30 hari ke depan (desain §5.8). */
const CLOSURE_DAYS = 30;

export type StoreVisit = {
  address: string;
  whatsapp: string | null;
  mapsUrl: string | null;
  directions: string | null;
  /** Jam buka seminggu, dengan libur 30 hari ke depan beserta alasannya. */
  week: OpeningWeek;
};

const blankToNull = (s: string | null) => (s?.trim() ? s.trim() : null);

/** Alamat, kontak, petunjuk, dan jam buka toko. Dibaca sekali per permintaan. */
export const getStoreVisit = cache(async (): Promise<StoreVisit> => {
  const supabase = await createServerSupabase();
  const today = wibDate(new Date());
  const [settings, hours, closures] = await Promise.all([
    supabase.from('store_settings').select('address, whatsapp, maps_url, directions').single(),
    supabase.from('opening_hours').select('isodow, opens_at, closes_at'),
    supabase
      .from('store_closures')
      .select('date, reason')
      .gte('date', today)
      .lte('date', addDays(today, CLOSURE_DAYS)),
  ]);
  if (settings.error) throw new Error(`Pengaturan toko gagal dimuat: ${settings.error.message}`);
  if (hours.error) throw new Error(`Jam buka gagal dimuat: ${hours.error.message}`);
  if (closures.error) throw new Error(`Hari libur gagal dimuat: ${closures.error.message}`);
  return {
    address: settings.data.address,
    whatsapp: blankToNull(settings.data.whatsapp),
    mapsUrl: blankToNull(settings.data.maps_url),
    directions: blankToNull(settings.data.directions),
    week: fromOpeningRows(hours.data, closures.data),
  };
});

export type ShowroomUnits = {
  units: ShowroomUnit[];
  seats: ShowroomSeats[];
  /** Nama area coba bebas yang aktif, urut sort_order. */
  freeAreas: string[];
  /** Kategori aktif yang dicoba bebas, urut rak lalu kategori. */
  freeCategories: { slug: string; name: string }[];
};

/** Unit dan meja dengan jam pakai sampai `until` (jam tutup hari yang dipandang). */
export const getShowroomUnits = cache(async (until: string): Promise<ShowroomUnits> => {
  const supabase = await createServerSupabase();
  const [units, seats, areas, categories] = await Promise.all([
    supabase.rpc('showroom_units', { p_until: until }),
    supabase.rpc('showroom_seats', { p_until: until }),
    supabase
      .from('demo_areas')
      .select('name')
      .eq('kind', 'free')
      .eq('is_active', true)
      .order('sort_order'),
    supabase
      .from('categories')
      .select('slug, name, sort_order, group:category_groups!inner(sort_order)')
      .eq('is_active', true)
      .eq('try_mode', 'free'),
  ]);
  if (units.error) throw new Error(`Unit demo gagal dimuat: ${units.error.message}`);
  if (seats.error) throw new Error(`Meja demo gagal dimuat: ${seats.error.message}`);
  if (areas.error) throw new Error(`Area showroom gagal dimuat: ${areas.error.message}`);
  if (categories.error) throw new Error(`Kategori gagal dimuat: ${categories.error.message}`);
  return {
    units: units.data.map(fromShowroomUnitRow),
    seats: seats.data.map(fromShowroomSeatsRow),
    freeAreas: areas.data.map((a) => a.name),
    freeCategories: categories.data
      .map((c) => ({ slug: c.slug, name: c.name, sort: c.group.sort_order * 1000 + c.sort_order }))
      .sort((a, b) => a.sort - b.sort)
      .map(({ slug, name }) => ({ slug, name })),
  };
});
