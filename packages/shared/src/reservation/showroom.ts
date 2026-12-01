import type { Tone } from '../catalog/types';
import { addDays, formatShortDay, msUntilWibMidnight, slotTime, wibDate } from './time';
import type {
  LiveState,
  OpeningDay,
  OpeningWeek,
  OpenState,
  RowStatus,
  ShowroomArea,
  ShowroomRow,
  ShowroomSeats,
  ShowroomUnit,
  ShowroomView,
} from './types';
import { isoDow, openingOn, wibTime } from './units';

// Halaman showroom untuk pengunjung (desain 1C-4 §5). Fungsi di sini hanya menentukan apa yang
// tampil; datanya dibatasi database lewat showroom_units dan showroom_seats.

const DAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const;
/** Hari buka berikutnya dicari paling jauh 8 hari ke depan (desain 1C-4 §5.2). */
const LOOKAHEAD_DAYS = 8;

const clockOf = (at: Date) => slotTime(at.toISOString());

/** Status buka sekarang, atau kapan buka lagi. Tepat pukul tutup sudah dihitung tutup. */
export function openState(week: OpeningWeek, now: Date): OpenState {
  const today = wibDate(now);
  const reason = week.closures.includes(today) ? (week.reasons?.[today] ?? '') : null;
  const t = now.getTime();
  for (let d = 0; d <= LOOKAHEAD_DAYS; d += 1) {
    const date = addDays(today, d);
    const hours = openingOn(week, date);
    if (!hours) continue;
    const opens = wibTime(date, hours.opens);
    const closes = wibTime(date, hours.closes);
    if (t >= opens.getTime() && t < closes.getTime()) return { kind: 'open', closes };
    if (opens.getTime() > t) return { kind: 'closed', opens, closesThen: closes, reason };
  }
  return { kind: 'closed_long', reason };
}

/**
 * Kapan sebuah waktu buka, dilihat dari `now`: "hari ini 12.00", "besok 10.00", "Senin 10.00"
 * (2–6 hari lagi), atau "Sen, 7 Des 10.00" (seminggu atau lebih).
 */
export function openingWhenText(at: Date, now: Date): string {
  const date = wibDate(at);
  const today = wibDate(now);
  const time = clockOf(at);
  if (date === today) return `hari ini ${time}`;
  if (date === addDays(today, 1)) return `besok ${time}`;
  for (let d = 2; d <= 6; d += 1) {
    if (date === addDays(today, d)) return `${DAY_NAMES[isoDow(date) - 1]} ${time}`;
  }
  return `${formatShortDay(at.toISOString())} ${time}`;
}

/** Teks status buka (desain 1C-4 §5.2). */
export function openStateText(state: OpenState, now: Date): string {
  switch (state.kind) {
    case 'open':
      return `Buka sekarang · tutup ${clockOf(state.closes)}`;
    case 'closed': {
      const holiday = state.reason === null ? '' : `libur ${state.reason || 'khusus'} · `;
      return `Tutup · ${holiday}buka lagi ${openingWhenText(state.opens, now)}`;
    }
    case 'closed_long':
      return 'Tutup sementara';
  }
}

export function openStateTone(state: OpenState): Tone {
  return state.kind === 'open' ? 'ok' : 'none';
}

/**
 * Waktu pandang status unit: sekarang sampai jam tutup saat buka, jam buka berikutnya sampai jam
 * tutupnya saat tutup, atau null kalau tidak ada hari buka dalam 8 hari.
 */
export function showroomView(state: OpenState, now: Date): ShowroomView | null {
  switch (state.kind) {
    case 'open':
      return { from: now, to: state.closes, closed: false };
    case 'closed':
      return { from: state.opens, to: state.closesThen, closed: true };
    case 'closed_long':
      return null;
  }
}

const hoursOf = (day: OpeningDay) => (day ? `${day.opens}–${day.closes}` : 'Tutup');

/** Hari berurutan (Senin dulu) dengan jam yang sama, digabung. */
function hourRuns(week: OpeningWeek): { start: number; end: number; hours: string }[] {
  const runs: { start: number; end: number; hours: string }[] = [];
  for (let dow = 1; dow <= 7; dow += 1) {
    const hours = hoursOf(week.byIsoDow[dow as keyof OpeningWeek['byIsoDow']]);
    const last = runs[runs.length - 1];
    if (last && last.hours === hours) last.end = dow;
    else runs.push({ start: dow, end: dow, hours });
  }
  return runs;
}

const runLabel = (start: number, end: number) =>
  start === end ? DAY_NAMES[start - 1] : `${DAY_NAMES[start - 1]}–${DAY_NAMES[end - 1]}`;

/** Tabel jam buka seminggu: "Senin–Sabtu 10.00–21.00", dengan penanda baris hari ini (§5.8). */
export function hoursTable(
  week: OpeningWeek,
  today: string,
): { label: string; hours: string; today: boolean }[] {
  const dow = isoDow(today);
  return hourRuns(week).map((r) => ({
    label: runLabel(r.start, r.end) as string,
    hours: r.hours,
    today: dow >= r.start && dow <= r.end,
  }));
}

/** Jam buka ringkas untuk footer: "Senin–Sabtu 10.00–21.00 · Minggu 12.00–20.00" (§5.11). */
export function hoursSummary(week: OpeningWeek): string {
  return hourRuns(week)
    .map((r) => `${runLabel(r.start, r.end)} ${r.hours}`)
    .join(' · ');
}

/** Jam buka hari ini untuk beranda (§5.10). */
export function todayHoursText(week: OpeningWeek, today: string): string {
  const hours = openingOn(week, today);
  return hours ? `Hari ini ${hours.opens}–${hours.closes} WIB` : 'Hari ini tutup';
}

/** Libur khusus dari hari ini sampai `days` hari ke depan: "Jum, 25 Des · Natal" (§5.8). */
export function upcomingClosures(
  week: OpeningWeek,
  today: string,
  days: number,
): { date: string; text: string }[] {
  const last = addDays(today, days);
  return week.closures
    .filter((date) => date >= today && date <= last)
    .sort()
    .map((date) => {
      const day = formatShortDay(`${date}T12:00:00+07:00`);
      const reason = week.reasons?.[date];
      return { date, text: reason ? `${day} · ${reason}` : day };
    });
}

/** Pesan pembuka tombol Chat WhatsApp (§5.9). */
export function showroomWhatsappText(): string {
  return 'Halo LANTAI DUA, mau tanya soal showroom.';
}

// ── Status unit per varian (§5.3) ─────────────────────────────────────────────

/** Keadaan satu unit pada waktu pandang. Waktu dalam milidetik. */
type UnitAt =
  | { kind: 'servicing'; until: number | null }
  | { kind: 'busy_open' }
  | { kind: 'busy'; until: number }
  | { kind: 'free'; until: number | null };

const clockAt = (ms: number) => slotTime(new Date(ms).toISOString());

function unitAt(u: ShowroomUnit, view: ShowroomView, now: Date): UnitAt {
  if (u.status === 'servicing') {
    const until = u.serviceUntil ? Date.parse(u.serviceUntil) : Number.NaN;
    return { kind: 'servicing', until: until > now.getTime() ? until : null };
  }
  // Walk-in dan sesi lewat waktu tidak punya jam selesai. Saat tutup, keduanya pasti dilepas atau
  // ditutup otomatis sebelum jam buka berikutnya (desain §5.3).
  if (!view.closed && (u.status === 'in_use' || u.overdueSession)) return { kind: 'busy_open' };

  const t0 = view.from.getTime();
  const t1 = view.to.getTime();
  const periods = u.busy
    .map((p) => ({ from: Date.parse(p.from), to: Date.parse(p.to) }))
    .filter((p) => p.to > t0 && p.from < t1)
    .sort((a, b) => a.from - b.from);
  const current = periods.find((p) => p.from <= t0 && t0 < p.to);
  if (current) {
    // Akhir rangkaian periode yang bersambung (akhir satu periode = awal periode berikutnya).
    let end = current.to;
    for (let next = periods.find((p) => p.from === end); next; ) {
      end = next.to;
      next = periods.find((p) => p.from === end);
    }
    return { kind: 'busy', until: end };
  }
  const upcoming = periods.find((p) => p.from > t0);
  return { kind: 'free', until: upcoming ? upcoming.from : null };
}

/** Status satu baris varian dari semua unitnya, diperiksa berurutan (desain §5.3). */
export function showroomRowText(units: ShowroomUnit[], view: ShowroomView, now: Date): RowStatus {
  const states = units.map((u) => unitAt(u, view, now));
  const later = view.closed ? ' saat buka' : '';

  const free = states.flatMap((s) => (s.kind === 'free' ? [s.until] : []));
  if (free.length > 0) {
    const fullyFree = free.filter((until) => until === null).length;
    if (fullyFree === 0) {
      const latest = Math.max(...(free as number[]));
      return { text: `Tersedia${later} · dipesan mulai ${clockAt(latest)}`, tone: 'warn' };
    }
    return {
      text: fullyFree >= 2 ? `Tersedia${later} · ${fullyFree} unit` : `Tersedia${later}`,
      tone: 'ok',
    };
  }

  const reserved = states.flatMap((s) => (s.kind === 'busy' ? [s.until] : []));
  const freeAgain = reserved.filter((until) => until < view.to.getTime());
  if (freeAgain.length > 0) {
    const at = clockAt(Math.min(...freeAgain));
    return {
      text: view.closed ? `Dipesan saat buka · kosong lagi ${at}` : `Dipakai · kosong lagi ${at}`,
      tone: 'bad',
    };
  }
  if (states.some((s) => s.kind === 'busy_open')) return { text: 'Dipakai', tone: 'bad' };
  if (reserved.length > 0) {
    return { text: view.closed ? 'Penuh hari itu' : 'Penuh sampai tutup', tone: 'bad' };
  }

  const estimates = states.flatMap((s) =>
    s.kind === 'servicing' && s.until !== null ? [s.until] : [],
  );
  if (estimates.length === 0) return { text: 'Diservis', tone: 'none' };
  const until = new Date(Math.min(...estimates));
  const when =
    wibDate(until) === wibDate(now) ? clockOf(until) : formatShortDay(until.toISOString());
  return { text: `Diservis · perkiraan selesai ${when}`, tone: 'none' };
}

const byText = (a: string, b: string) => a.localeCompare(b, 'id');

/**
 * Area berurutan dengan satu baris per varian (desain §5.3). Baris urut kategori, merek, model,
 * lalu nama varian. Tanpa waktu pandang, baris tampil tanpa status.
 */
export function showroomAreas(
  units: ShowroomUnit[],
  view: ShowroomView | null,
  now: Date,
): ShowroomArea[] {
  const areas = new Map<string, { first: ShowroomUnit; variants: Map<string, ShowroomUnit[]> }>();
  for (const u of units) {
    const area = areas.get(u.areaId) ?? { first: u, variants: new Map() };
    area.variants.set(u.variantId, [...(area.variants.get(u.variantId) ?? []), u]);
    areas.set(u.areaId, area);
  }
  return [...areas.values()]
    .sort(
      (a, b) => a.first.areaSort - b.first.areaSort || byText(a.first.areaName, b.first.areaName),
    )
    .map(({ first, variants }) => ({
      id: first.areaId,
      name: first.areaName,
      reservable: first.areaReservable,
      capacity: first.areaCapacity,
      rows: [...variants.values()]
        .map((group) => ({ unit: group[0] as ShowroomUnit, group }))
        .sort(
          (a, b) =>
            a.unit.categorySort - b.unit.categorySort ||
            byText(a.unit.brandName, b.unit.brandName) ||
            byText(a.unit.modelName, b.unit.modelName) ||
            byText(a.unit.variantName, b.unit.variantName),
        )
        .map(
          ({ unit, group }): ShowroomRow => ({
            variantId: unit.variantId,
            sku: unit.sku,
            productSlug: unit.productSlug,
            categorySlug: unit.categorySlug,
            categoryName: unit.categoryName,
            categorySort: unit.categorySort,
            name: `${unit.brandName} ${unit.modelName} · ${unit.variantName}`,
            status: view ? showroomRowText(group, view, now) : null,
          }),
        ),
    }));
}

/** Kategori yang punya baris, urut rak lalu kategori, untuk chip filter (desain §5.4). */
export function showroomCategories(areas: ShowroomArea[]): { slug: string; name: string }[] {
  const seen = new Map<string, ShowroomRow>();
  for (const row of areas.flatMap((a) => a.rows)) {
    if (!seen.has(row.categorySlug)) seen.set(row.categorySlug, row);
  }
  return [...seen.values()]
    .sort((a, b) => a.categorySort - b.categorySort)
    .map((r) => ({ slug: r.categorySlug, name: r.categoryName }));
}

// ── Baris meja (§5.3a) ────────────────────────────────────────────────────────

/**
 * Jumlah meja yang dipegang reservasi pada awal waktu pandang, ditambah sesi Check-in lewat waktu
 * saat toko buka. Kalau penuh, kapan ada meja kosong lagi. Hanya angka, tanpa data pemesan.
 */
export function seatLine(
  seats: ShowroomSeats,
  view: ShowroomView | null,
  _now: Date,
): RowStatus | null {
  if (!view || seats.capacity <= 0) return null;
  const t0 = view.from.getTime();
  const t1 = view.to.getTime();
  const periods = seats.seats.map((p) => ({ from: Date.parse(p.from), to: Date.parse(p.to) }));
  const overdue = view.closed ? 0 : seats.overdueSessions;
  const taken = (t: number) => periods.filter((p) => p.from <= t && t < p.to).length + overdue;
  const n = Math.min(taken(t0), seats.capacity);
  const head = `${view.closed ? 'Meja dipesan saat buka' : 'Meja dipesan sekarang'}: ${n} dari ${seats.capacity}`;
  if (n < seats.capacity) return { text: head, tone: 'none' };

  const ends = [...new Set(periods.map((p) => p.to))]
    .filter((t) => t > t0 && t < t1)
    .sort((a, b) => a - b);
  const freeAt = ends.find((t) => taken(t) < seats.capacity);
  if (freeAt !== undefined)
    return { text: `${head} · ada yang kosong ${clockAt(freeAt)}`, tone: 'warn' };
  // Sesi lewat waktu tidak punya jam selesai, jadi tidak ada waktu yang bisa dijanjikan.
  if (overdue > 0) return { text: head, tone: 'warn' };
  return {
    text: `${head} · ${view.closed ? 'penuh hari itu' : 'penuh sampai tutup'}`,
    tone: 'warn',
  };
}

// ── Muat ulang karena waktu (§5.6) ────────────────────────────────────────────

/**
 * Kapan status halaman showroom bisa berubah hanya karena waktu berjalan: tengah malam WIB ("hari
 * ini" dan "besok" bergeser), jam tutup atau buka, perkiraan servis, dan saat buka setiap awal atau
 * akhir periode pakai unit dan meja sampai jam tutup (review I1).
 */
export function nextShowroomChangeAt(
  units: ShowroomUnit[],
  seats: ShowroomSeats[],
  state: OpenState,
  now: Date,
): Date | null {
  const t = now.getTime();
  const due = [t + msUntilWibMidnight(now)];
  if (state.kind === 'open') {
    const closes = state.closes.getTime();
    due.push(closes);
    const periods = [...units.flatMap((u) => u.busy), ...seats.flatMap((s) => s.seats)];
    for (const p of periods) {
      for (const edge of [Date.parse(p.from), Date.parse(p.to)]) {
        if (edge <= closes) due.push(edge);
      }
    }
  } else if (state.kind === 'closed') {
    due.push(state.opens.getTime());
  }
  for (const u of units) {
    if (u.status === 'servicing' && u.serviceUntil) due.push(Date.parse(u.serviceUntil));
  }
  const ahead = due.filter((d) => d > t);
  return ahead.length > 0 ? new Date(Math.min(...ahead)) : null;
}

/** Teks penanda pembaruan langsung untuk pengunjung (§5.6). Teks operator tidak berubah. */
export const SHOWROOM_LIVE_TEXT: Record<LiveState, string> = {
  live: 'Diperbarui otomatis',
  reconnecting: 'Menyambung ulang…',
  offline: 'Terputus',
};
