import { openState, todayHoursText, wibDate } from '@lantai-dua/shared/reservation';
import Link from 'next/link';
import type { StoreVisit } from '@/lib/showroom-data';
import { ButtonLink } from '../button';
import { ArrowUpRight } from '../icons';
import { FloorIllustration } from '../showroom/floor-illustration';
import { OpenStatus } from '../showroom/open-status';

/**
 * Kunjungi showroom di beranda (desain 1C-4 §5.10). Status bukanya dihitung saat halaman dirender;
 * beranda tidak berlangganan realtime. Status unit lengkap ada di /showroom.
 */
export function VisitShowroom({ visit, nowIso }: { visit: StoreVisit; nowIso: string }) {
  const now = new Date(nowIso);
  const state = openState(visit.week, now);
  return (
    <section
      aria-labelledby="kunjungi-showroom"
      className="mx-auto max-w-[1200px] px-4 py-12 md:px-8"
    >
      <div className="grid gap-8 md:grid-cols-2 md:items-center">
        <FloorIllustration />
        <div className="space-y-4">
          <h2 id="kunjungi-showroom" className="font-display text-2xl font-bold tracking-[-0.01em]">
            Kunjungi showroom
          </h2>
          <div className="space-y-2">
            <OpenStatus state={state} now={now} />
            <p className="text-ink-muted">{todayHoursText(visit.week, wibDate(now))}</p>
            <p className="flex flex-wrap items-center gap-x-2 text-ink-muted">
              <span>{visit.address}</span>
              <span className="inline-flex items-center gap-1 font-semibold text-accent-ink">
                <ArrowUpRight className="text-accent" />
                Lantai 2
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <ButtonLink href="/reservasi/baru" variant="demo">
              Lihat Jadwal Demo
            </ButtonLink>
            <Link
              href="/showroom"
              className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline"
            >
              Cek unit demo sekarang
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
