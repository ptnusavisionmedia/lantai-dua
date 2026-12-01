import { msUntilWibMidnight } from '@lantai-dua/shared/reservation';

/** Jeda muat ulang setelah sinyal showroom pertama (desain 1C-4 §5.6). */
export const SIGNAL_REFRESH_MS = 1000;

/** Muat ulang karena waktu dijalankan sedikit setelah batasnya, supaya server sudah melewatinya. */
const CHANGE_MARGIN_MS = 1000;

/**
 * Jeda sampai muat ulang karena waktu, dihitung dari jam server saat halaman dirender. Jam
 * perangkat pengunjung tidak dipakai: kalau jamnya lebih cepat, muat ulang akan jalan sebelum server
 * melewati batasnya, server mengirim batas yang sama, dan jadwal berikutnya tidak pernah dibuat.
 */
export function changeDelayMs(nextChangeAt: string, renderedAt: string): number {
  return Math.max(0, Date.parse(nextChangeAt) - Date.parse(renderedAt)) + CHANGE_MARGIN_MS;
}

/** Jeda sampai sedikit setelah tengah malam WIB berikutnya, dihitung dari jam server saat render. */
export function midnightDelayMs(renderedAt: string): number {
  return msUntilWibMidnight(new Date(renderedAt)) + CHANGE_MARGIN_MS;
}

/**
 * Menjalankan `run` sekali, `delayMs` setelah pemicu pertama. Pemicu berikutnya sebelum `run`
 * berjalan diabaikan, bukan menunda. Jadi sinyal beruntun cukup memicu satu muat ulang, dan aliran
 * sinyal yang terus-menerus tidak bisa membuat halaman berhenti diperbarui.
 */
export function refreshGate(delayMs: number, run: () => void): { trigger(): void; cancel(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    trigger() {
      if (timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        run();
      }, delayMs);
    },
    cancel() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    },
  };
}
