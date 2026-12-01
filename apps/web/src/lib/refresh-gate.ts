/** Jeda muat ulang setelah sinyal showroom pertama (desain 1C-4 §5.6). */
export const SIGNAL_REFRESH_MS = 1000;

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
