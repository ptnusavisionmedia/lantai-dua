import type { Tone } from '../catalog/types';
import { addDays, formatShortDay, slotTime, wibDate } from './time';
import type { LiveState, OpeningDay, OpeningWeek, OpenState, ShowroomView } from './types';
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

/** Teks penanda pembaruan langsung untuk pengunjung (§5.6). Teks operator tidak berubah. */
export const SHOWROOM_LIVE_TEXT: Record<LiveState, string> = {
  live: 'Diperbarui otomatis',
  reconnecting: 'Menyambung ulang…',
  offline: 'Terputus',
};
