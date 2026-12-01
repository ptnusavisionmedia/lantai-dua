'use client';

import type { Tone } from '@lantai-dua/shared/catalog';
import { type LiveState, liveState, SHOWROOM_LIVE_TEXT } from '@lantai-dua/shared/reservation';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { changeDelayMs, refreshGate, SIGNAL_REFRESH_MS } from '@/lib/refresh-gate';
import { createBrowserSupabase } from '@/lib/supabase/browser';
import { Button } from '../button';
import { StatusLine } from '../catalog/status-line';

const TONE: Record<LiveState, Tone> = { live: 'ok', reconnecting: 'warn', offline: 'bad' };
const TICK_MS = 5000;
const TOPIC = 'showroom';

/**
 * Pembaruan langsung halaman showroom (desain 1C-4 §5.6). Mendengar sinyal kosong `changed` di
 * saluran privat `showroom` yang hanya dikirim database, lalu memuat ulang data dari server paling
 * lambat sekitar 1 detik setelah sinyal pertama. Data juga dimuat ulang saat tab kembali aktif, saat
 * koneksi tersambung lagi, dan tepat saat status berubah karena waktu (`nextChangeAt`).
 */
export function ShowroomLive({
  nextChangeAt,
  renderedAt,
  statusKey,
}: {
  /** Kapan status halaman bisa berubah karena waktu (`nextShowroomChangeAt`). */
  nextChangeAt: string | null;
  /** Jam server saat halaman dirender. */
  renderedAt: string;
  /** Gabungan teks status yang tampil; berubah berarti ada status yang berubah. */
  statusKey: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<LiveState>('reconnecting');
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const supabase = createBrowserSupabase();
    // Setelah dilepas, callback yang terlambat datang diabaikan.
    let active = true;
    let status = 'CONNECTING';
    let notLiveSince: number | null = Date.now();
    let wasLive = false;
    const gate = refreshGate(SIGNAL_REFRESH_MS, () => router.refresh());
    const update = () =>
      setState(liveState(status, notLiveSince === null ? 0 : Date.now() - notLiveSince));

    let channel: ReturnType<typeof supabase.channel> | null = null;
    void (async () => {
      // Topik saluran broadcast harus tepat `showroom`. Klien browser dipakai bersama satu tab, dan
      // Strict Mode memasang efek dua kali, jadi channel lama dengan topik yang sama dikeluarkan dulu.
      for (const old of supabase.getChannels()) {
        if (old.topic === `realtime:${TOPIC}`) await supabase.removeChannel(old);
      }
      // Pelanggan dan staf memakai token sesinya; tamu memakai kunci publishable.
      const { data } = await supabase.auth.getSession();
      await supabase.realtime.setAuth(data.session?.access_token ?? null);
      if (!active) return;
      channel = supabase
        .channel(TOPIC, { config: { private: true } })
        .on('broadcast', { event: 'changed' }, () => {
          if (active) gate.trigger();
        });
      channel.subscribe((next) => {
        if (!active) return;
        status = next;
        if (next === 'SUBSCRIBED') {
          // Tersambung lagi setelah putus: perubahan selama putus belum terlihat.
          if (wasLive) router.refresh();
          wasLive = true;
          notLiveSince = null;
        } else if (notLiveSince === null) {
          notLiveSince = Date.now();
        }
        update();
      });
    })();

    const tick = window.setInterval(update, TICK_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      active = false;
      gate.cancel();
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [router]);

  // Status yang berubah karena waktu (periode pakai, perkiraan servis, jam buka atau tutup, tengah
  // malam) dimuat ulang tepat saat waktunya, walaupun tidak ada sinyal (review I1).
  // Jedanya dihitung dari jam server saat render (`renderedAt`), bukan jam perangkat. Setiap render
  // baru membawa `renderedAt` baru, jadi jadwalnya selalu dipasang ulang setelah dimuat ulang.
  useEffect(() => {
    if (!nextChangeAt) return;
    const timer = window.setTimeout(
      () => router.refresh(),
      changeDelayMs(nextChangeAt, renderedAt),
    );
    return () => window.clearTimeout(timer);
  }, [nextChangeAt, renderedAt, router]);

  // Pembaca layar diberi tahu hanya kalau ada teks status yang benar-benar berubah.
  const firstKey = useRef(statusKey);
  useEffect(() => {
    if (statusKey === firstKey.current) return;
    firstKey.current = statusKey;
    setAnnouncement('Status unit diperbarui');
    // Dikosongkan lagi, supaya perubahan berikutnya dibacakan ulang.
    const timer = window.setTimeout(() => setAnnouncement(''), 5000);
    return () => window.clearTimeout(timer);
  }, [statusKey]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusLine tone={TONE[state]} text={SHOWROOM_LIVE_TEXT[state]} />
      {state === 'offline' && (
        <Button variant="secondary" onClick={() => window.location.reload()}>
          Muat ulang
        </Button>
      )}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
