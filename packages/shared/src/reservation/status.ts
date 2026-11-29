import type { Tone } from '../catalog/types';
import type { LostInfo, ReservationSettings, ReservationStatus, ReservationView } from './types';

/**
 * Label status. Terjadwal yang sudah lewat ditulis "Sudah lewat". Pembatalan yang punya alasan
 * berasal dari toko, karena pelanggan tidak pernah mengisi alasan.
 */
export function reservationStatusLabel(
  status: ReservationStatus,
  endsAt: string,
  now: Date,
  cancelReason: string | null = null,
): { tone: Tone; text: string } {
  switch (status) {
    case 'scheduled':
      return new Date(endsAt).getTime() <= now.getTime()
        ? { tone: 'none', text: 'Sudah lewat' }
        : { tone: 'demo', text: 'Terjadwal' };
    case 'checked_in':
      return { tone: 'ok', text: 'Check-in' };
    case 'completed':
      return { tone: 'ok', text: 'Selesai' };
    case 'cancelled':
      return { tone: 'none', text: cancelReason ? 'Dibatalkan toko' : 'Dibatalkan' };
    case 'no_show':
      return { tone: 'bad', text: 'Tidak datang' };
    case 'unrecorded':
      return { tone: 'warn', text: 'Tidak tercatat' };
  }
}

/** Aktif (Terjadwal atau Check-in) dan sesinya belum berakhir: QR dan kalender masih berguna. */
export function isLive(r: Pick<ReservationView, 'status' | 'endsAt'>, now: Date): boolean {
  return (
    (r.status === 'scheduled' || r.status === 'checked_in') && Date.parse(r.endsAt) > now.getTime()
  );
}

/**
 * Bisa dibatalkan pelanggan: masih Terjadwal dan sebelum batas batal. Reservasi yang punya item
 * belum dapat unit boleh dibatalkan sampai sesi mulai, karena itu kesalahan toko (desain 1C-3 §5.7).
 */
export function canCancel(
  r: Pick<ReservationView, 'status' | 'startsAt'> & { items?: { lost: LostInfo | null }[] },
  s: ReservationSettings,
  now: Date,
): boolean {
  if (r.status !== 'scheduled') return false;
  const cutoff = r.items?.some((i) => i.lost !== null) ? 0 : s.cancelCutoffMinutes;
  return now.getTime() < new Date(r.startsAt).getTime() - cutoff * 60_000;
}
