import {
  addDays,
  formatMoment,
  formatShortDay,
  formatShortMoment,
  slotTime,
  wibDate,
} from './time';
import type {
  BoardUnit,
  DemoUnitStatus,
  LendWindow,
  LostInfo,
  OpeningDay,
  OpeningWeek,
  OperatorReservation,
  UnitChange,
  UnitState,
} from './types';

// Unit demo, walk-in, dan servis di sisi operator (desain 1C-3 §5.1–§5.7).
// Semua aturan dijaga database. Fungsi di sini hanya menentukan apa yang tampil.

/** Perkiraan servis paling jauh 30 hari dari sekarang. */
export const SERVICE_MAX_DAYS = 30;
/** Catatan unit paling banyak 200 karakter. */
export const UNIT_NOTE_MAX = 200;

const ACTIVE = new Set(['scheduled', 'checked_in']);
const MINUTE = 60_000;

/** "10.00" pada tanggal WIB `date` sebagai waktu. */
export function wibTime(date: string, hhmm: string): Date {
  return new Date(`${date}T${hhmm.replace('.', ':')}:00+07:00`);
}

/** Hari ISO tanggal `YYYY-MM-DD`: 1 = Senin … 7 = Minggu. */
export function isoDow(date: string): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return (day === 0 ? 7 : day) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

/** Jam buka pada tanggal WIB itu, atau null kalau tutup atau libur. */
export function openingOn(week: OpeningWeek, date: string): OpeningDay {
  if (week.closures.includes(date)) return null;
  return week.byIsoDow[isoDow(date)] ?? null;
}

/**
 * Jendela pinjam: dari sekarang sampai akhir slot berikutnya, mengikuti kisi slot jam buka hari
 * ini, dan dipotong di jam tutup. Null di luar jam buka.
 */
export function lendWindow(
  today: OpeningDay,
  sessionMinutes: number,
  now: Date,
): LendWindow | null {
  if (!today) return null;
  const date = wibDate(now);
  const opens = wibTime(date, today.opens).getTime();
  const closes = wibTime(date, today.closes).getTime();
  const t = now.getTime();
  if (t < opens || t >= closes) return null;
  const len = sessionMinutes * MINUTE;
  const slotStart = opens + Math.floor((t - opens) / len) * len;
  const currentEnd = Math.min(slotStart + len, closes);
  const nextEnd = Math.min(slotStart + 2 * len, closes);
  return {
    start: now,
    end: new Date(nextEnd),
    current: { start: new Date(slotStart), end: new Date(currentEnd) },
    next: nextEnd > currentEnd ? { start: new Date(currentEnd), end: new Date(nextEnd) } : null,
  };
}

const overlaps = (r: { startsAt: string; endsAt: string }, start: Date, end: Date) =>
  Date.parse(r.startsAt) < end.getTime() && Date.parse(r.endsAt) > start.getTime();

/** Keadaan unit di papan, dengan urutan pemeriksaan desain 1C-3 §5.1. */
export function unitState(
  u: BoardUnit,
  today: OperatorReservation[],
  window: LendWindow | null,
  now: Date,
): UnitState {
  if (u.status === 'servicing') {
    if (!u.serviceUntil) return { kind: 'servicing_open' };
    return Date.parse(u.serviceUntil) > now.getTime()
      ? { kind: 'servicing', until: u.serviceUntil }
      : { kind: 'servicing_lapsed', until: u.serviceUntil };
  }
  if (u.status === 'in_use') return { kind: 'walk_in', since: u.statusChangedAt };

  const onUnit = today.filter((r) => r.items.some((i) => i.unitId === u.id));
  const session = onUnit.find((r) => r.status === 'checked_in');
  if (session) {
    return Date.parse(session.endsAt) > now.getTime()
      ? { kind: 'in_session', code: session.code }
      : { kind: 'session_overdue', code: session.code };
  }
  if (!window) return { kind: 'available' };

  const next = onUnit
    .filter((r) => ACTIVE.has(r.status) && overlaps(r, window.start, window.end))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  return next ? { kind: 'booked', at: next.startsAt } : { kind: 'lendable' };
}

export function unitStateText(s: UnitState, now: Date): string {
  switch (s.kind) {
    case 'servicing':
      return `Diservis sampai ${formatShortMoment(s.until, now)}`;
    case 'servicing_lapsed':
      return `Diservis · lewat perkiraan (${formatShortMoment(s.until, now)})`;
    case 'servicing_open':
      return 'Diservis · belum ada perkiraan';
    case 'walk_in':
      return `Dipakai walk-in sejak ${formatShortMoment(s.since, now)}`;
    case 'in_session':
      return `Dipakai sesi ${s.code}`;
    case 'session_overdue':
      return `Sesi ${s.code} lewat waktu, belum ditandai Selesai`;
    case 'lendable':
      return 'Tersedia · aman dipinjamkan';
    case 'booked':
      return `Tersedia · dipesan ${slotTime(s.at)}`;
    case 'available':
      return 'Tersedia';
  }
}

/**
 * Kapan keadaan papan bisa berubah hanya karena waktu berjalan: batas slot berikutnya (jendela
 * pinjam bergeser), jam buka atau tutup, perkiraan servis yang akan lewat, atau sesi Check-in yang
 * akan berakhir. Null kalau tidak ada lagi yang berubah hari ini (review I1).
 */
export function nextBoardChangeAt(
  units: BoardUnit[],
  today: OperatorReservation[],
  opening: OpeningDay,
  sessionMinutes: number,
  now: Date,
): Date | null {
  const t = now.getTime();
  const due: number[] = [];
  if (opening) {
    const date = wibDate(now);
    const opens = wibTime(date, opening.opens).getTime();
    const closes = wibTime(date, opening.closes).getTime();
    const len = sessionMinutes * MINUTE;
    if (t < opens) due.push(opens);
    else if (t < closes)
      due.push(Math.min(opens + (Math.floor((t - opens) / len) + 1) * len, closes));
  }
  for (const u of units) {
    const until = u.serviceUntil ? Date.parse(u.serviceUntil) : Number.NaN;
    if (u.status === 'servicing' && until > t) due.push(until);
  }
  for (const r of today) {
    const ends = Date.parse(r.endsAt);
    if (r.status === 'checked_in' && ends > t) due.push(ends);
  }
  return due.length > 0 ? new Date(Math.min(...due)) : null;
}

/** Jumlah reservasi aktif yang memegang kursi di area itu, di slot sekarang dan berikutnya. */
export function seatsBooked(
  areaId: string,
  today: OperatorReservation[],
  window: LendWindow | null,
): { now: number; next: number } {
  if (!window) return { now: 0, next: 0 };
  const inArea = today.filter((r) => ACTIVE.has(r.status) && r.seatAreaIds.includes(areaId));
  const count = (slot: { start: Date; end: Date } | null) =>
    slot ? inArea.filter((r) => overlaps(r, slot.start, slot.end)).length : 0;
  return { now: count(window.current), next: count(window.next) };
}

/**
 * Perkiraan selesai bawaan: jam tutup hari ini kalau toko masih akan buka hari ini, selain itu jam
 * tutup hari buka berikutnya dalam 14 hari, selain itu 24 jam dari sekarang.
 */
export function defaultServiceUntil(week: OpeningWeek, now: Date): Date {
  const today = wibDate(now);
  for (let d = 0; d <= 14; d += 1) {
    const date = addDays(today, d);
    const hours = openingOn(week, date);
    if (!hours) continue;
    const closes = wibTime(date, hours.closes);
    if (closes.getTime() > now.getTime()) return closes;
  }
  return new Date(now.getTime() + 24 * 60 * MINUTE);
}

export function hasLost(r: { items: { lost: LostInfo | null }[] }): boolean {
  return r.items.some((i) => i.lost !== null);
}

/** Pemberitahuan di halaman pelanggan. Perkiraan yang sudah lewat tidak ditulis. */
export function lostNoticeText(name: string, lost: LostInfo, now: Date): string {
  const until =
    lost.serviceUntil && Date.parse(lost.serviceUntil) > now.getTime()
      ? ` sampai ${formatMoment(lost.serviceUntil)}`
      : '';
  return `Unit demo ${name} sedang diservis${until}, dan unit penggantinya belum ada.`;
}

/** Pesan WhatsApp siap kirim untuk pelanggan yang reservasinya belum dapat unit (desain §5.6). */
export function lostWhatsappText(input: {
  customerName: string;
  itemName: string;
  code: string;
  startsAt: string;
  url: string;
}): string {
  const first = input.customerName.trim().split(/\s+/)[0] || 'kak';
  const when = `${formatShortDay(input.startsAt)} · ${slotTime(input.startsAt)}`;
  return (
    `Halo ${first}, ini LANTAI DUA. Unit demo ${input.itemName} untuk reservasi ${input.code} ` +
    `(${when}) sedang diservis dan belum ada penggantinya. Lu bisa pilih ganti jadwal, tetap ` +
    `datang, atau batal di sini: ${input.url}`
  );
}

/** Kalimat pertama ringkasan setelah status unit disimpan. */
export function unitSavedText(
  code: string,
  status: DemoUnitStatus,
  until: string | null,
  now: Date,
): string {
  switch (status) {
    case 'servicing':
      return until
        ? `Unit ${code} diservis sampai ${formatShortMoment(until, now)}.`
        : `Unit ${code} diservis.`;
    case 'in_use':
      return `Unit ${code} ditandai dipakai walk-in.`;
    case 'available':
      return `Unit ${code} ditandai tersedia.`;
    case 'retired':
      return `Unit ${code} pensiun.`;
  }
}

/** Ringkasan reservasi yang dipindah, belum dapat unit, dan pulih (desain 1C-3 §5.3). */
export function unitChangeSummary(changes: UnitChange[]): string[] {
  const of = (kind: UnitChange['kind']) => changes.filter((c) => c.kind === kind);
  const lines: string[] = [];
  const moved = of('moved');
  if (moved.length > 0) {
    const list = moved.map((c) => `${c.reservationCode} (${c.unitCode ?? '-'})`).join(', ');
    lines.push(
      `${moved.length} reservasi dipindah ke unit lain: ${list}. Siapkan unit penggantinya.`,
    );
  }
  const lost = of('lost');
  if (lost.length > 0) {
    const list = lost.map((c) => c.reservationCode).join(', ');
    lines.push(`${lost.length} reservasi belum dapat unit: ${list}. Hubungi pelanggannya.`);
  }
  const healed = of('healed');
  if (healed.length > 0) {
    const list = healed.map((c) => c.reservationCode).join(', ');
    lines.push(`${healed.length} reservasi dapat unitnya lagi: ${list}.`);
  }
  return lines;
}

export function unitErrorText(code: string): string {
  switch (code) {
    case 'until_required':
      return 'Isi perkiraan selesai servis.';
    case 'until_past':
      return 'Perkiraan selesai harus setelah sekarang.';
    case 'until_too_far':
      return `Perkiraan selesai paling lama ${SERVICE_MAX_DAYS} hari dari sekarang.`;
    case 'note_too_long':
      return `Catatan paling banyak ${UNIT_NOTE_MAX} karakter.`;
    case 'unit_retired':
      return 'Unit ini sudah pensiun.';
    case 'not_found':
      return 'Unit demo tidak ditemukan.';
    case 'invalid_transition':
      return 'Status ini tidak bisa dipilih.';
    case 'status_changed':
      return 'Status unit ini baru saja berubah. Data sudah dimuat ulang.';
    case 'not_staff':
      return 'Aksi ini hanya untuk staf toko.';
    default:
      return 'Gagal menyimpan. Coba lagi sebentar.';
  }
}

/** Galat Tetap datang tanpa unit yang diservis (`keep_reservation_without_lost`). */
export function keepErrorText(code: string): string {
  switch (code) {
    case 'nothing_lost':
      return 'Unit di reservasi ini sudah tersedia lagi. Data sudah dimuat ulang.';
    case 'nothing_left':
      return 'Semua unit di reservasi ini sedang diservis. Pilih Ganti jadwal atau Batalkan.';
    case 'not_cancellable':
      return 'Reservasi ini sudah tidak bisa diubah.';
    default:
      return 'Gagal menyimpan. Coba lagi sebentar.';
  }
}
