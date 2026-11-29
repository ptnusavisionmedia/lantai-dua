const ZONE = 'Asia/Jakarta';

const dateParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const clockParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const longParts = new Intl.DateTimeFormat('id-ID', {
  timeZone: ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const shortDay = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
});

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((p) => p.type === type)?.value ?? '';
}

/** Tanggal kalender WIB dari sebuah waktu, sebagai `YYYY-MM-DD`. */
export function wibDate(at: Date): string {
  const p = dateParts.formatToParts(at);
  return `${part(p, 'year')}-${part(p, 'month')}-${part(p, 'day')}`;
}

/** `YYYY-MM-DD` ditambah `n` hari (tanggal kalender, tanpa zona waktu). */
export function addDays(date: string, n: number): string {
  const [y = 0, m = 1, d = 1] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Hari ini sampai `maxDaysAhead` hari ke depan, inklusif. */
export function dateWindow(today: string, maxDaysAhead: number): string[] {
  return Array.from({ length: maxDaysAhead + 1 }, (_, i) => addDays(today, i));
}

/** "Hari ini", "Besok", atau "Sab 29". */
export function dayLabel(date: string, today: string): string {
  if (date === today) return 'Hari ini';
  if (date === addDays(today, 1)) return 'Besok';
  const p = shortDay.formatToParts(new Date(`${date}T00:00:00Z`));
  return `${part(p, 'weekday')} ${part(p, 'day')}`;
}

/** Jam WIB sebuah waktu, sebagai "14.00". */
export function slotTime(iso: string): string {
  const p = clockParts.formatToParts(new Date(iso));
  return `${part(p, 'hour')}.${part(p, 'minute')}`;
}

/** Hari WIB sebuah waktu: "Sab, 28 Nov 2026". */
export function formatDay(iso: string): string {
  const p = longParts.formatToParts(new Date(iso));
  return `${part(p, 'weekday')}, ${part(p, 'day')} ${part(p, 'month')} ${part(p, 'year')}`;
}

/** Milidetik sampai tengah malam WIB berikutnya, misalnya untuk memuat ulang Hari ini. */
export function msUntilWibMidnight(now: Date): number {
  return Date.parse(`${addDays(wibDate(now), 1)}T00:00:00+07:00`) - now.getTime();
}

/** "Sab, 28 Nov 2026 · 14.00–14.30 WIB" (PRD §13). */
export function formatSession(startsAt: string, endsAt: string): string {
  return `${formatDay(startsAt)} · ${slotTime(startsAt)}–${slotTime(endsAt)} WIB`;
}

/** Satu titik waktu: "Sab, 28 Nov 2026 · 14.05 WIB". */
export function formatMoment(iso: string): string {
  return `${formatDay(iso)} · ${slotTime(iso)} WIB`;
}

/** Hari WIB tanpa tahun: "Min, 29 Nov". */
export function formatShortDay(iso: string): string {
  const p = longParts.formatToParts(new Date(iso));
  return `${part(p, 'weekday')}, ${part(p, 'day')} ${part(p, 'month')}`;
}

/** "15.00" kalau hari WIB-nya sama dengan `now`, selain itu "Min, 29 Nov · 15.00". */
export function formatShortMoment(iso: string, now: Date): string {
  if (wibDate(new Date(iso)) === wibDate(now)) return slotTime(iso);
  return `${formatShortDay(iso)} · ${slotTime(iso)}`;
}

/** 30 → "30 menit", 60 → "1 jam", 90 → "1 jam 30 menit". */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} menit`;
  return m === 0 ? `${h} jam` : `${h} jam ${m} menit`;
}
