import {
  nextShowroomChangeAt,
  openState,
  seatLine,
  showroomAreas,
  showroomCategories,
  showroomView,
  wibDate,
} from '@lantai-dua/shared/reservation';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ButtonLink } from '@/components/button';
import { ArrowUpRight } from '@/components/icons';
import { CategoryChips } from '@/components/showroom/category-chips';
import { Directions } from '@/components/showroom/directions';
import { FreeAreaCard } from '@/components/showroom/free-area-card';
import { OpenStatus } from '@/components/showroom/open-status';
import { OpeningHours } from '@/components/showroom/opening-hours';
import { ShowroomLive } from '@/components/showroom/showroom-live';
import { UnitList } from '@/components/showroom/unit-list';
import { WhatsappButton } from '@/components/showroom/whatsapp-button';
import { getShowroomUnits, getStoreVisit } from '@/lib/showroom-data';

const DESCRIPTION =
  'Cek unit demo yang bisa dicoba sekarang, jam buka, dan cara ke lantai dua LANTAI DUA di Surabaya.';

export const metadata: Metadata = {
  title: 'Showroom',
  description: DESCRIPTION,
  openGraph: { title: 'Showroom LANTAI DUA', description: DESCRIPTION },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * Halaman showroom (desain 1C-4 §5.1, susunan A): status buka dan daftar unit di layar pertama,
 * lalu cara ke sini, jam buka, dan WhatsApp. Selalu dirender per permintaan, karena statusnya
 * bergantung pada waktu.
 */
export default async function ShowroomPage({ searchParams }: Props) {
  await connection();
  const now = new Date();
  const [visit, params] = await Promise.all([getStoreVisit(), searchParams]);
  const state = openState(visit.week, now);
  const view = showroomView(state, now);
  const data = await getShowroomUnits((view?.to ?? now).toISOString());
  const areas = showroomAreas(data.units, view, now);
  const categories = showroomCategories(areas);
  const wanted = typeof params.kategori === 'string' ? params.kategori : null;
  const selected = categories.some((c) => c.slug === wanted) ? wanted : null;
  const shown = selected
    ? areas
        .map((a) => ({ ...a, rows: a.rows.filter((r) => r.categorySlug === selected) }))
        .filter((a) => a.rows.length > 0)
    : areas;
  const nextChangeAt = nextShowroomChangeAt(data.units, data.seats, state, now);
  // Teks status yang tampil; kalau berubah setelah dimuat ulang, pembaca layar diberi tahu.
  const statusKey = [
    ...areas.flatMap((a) => a.rows.map((r) => `${r.variantId}:${r.status?.text ?? ''}`)),
    ...data.seats.map((s) => `${s.areaId}:${seatLine(s, view, now)?.text ?? ''}`),
  ].join('|');

  return (
    <div className="mx-auto max-w-[1200px] space-y-14 px-4 pt-10 pb-20 md:px-8 md:pt-14">
      <section aria-labelledby="unit-demo" className="space-y-6">
        <div className="space-y-3">
          <h1 className="font-display text-[40px] leading-[1.1] font-bold tracking-[-0.015em]">
            Showroom
          </h1>
          <OpenStatus state={state} now={now} />
          <p className="flex flex-wrap items-center gap-x-2 text-ink-muted">
            <span>{visit.address}</span>
            <span className="inline-flex items-center gap-1 font-semibold text-accent-ink">
              <ArrowUpRight className="text-accent" />
              Lantai 2
            </span>
          </p>
        </div>

        <h2 id="unit-demo" className="font-display text-2xl font-bold tracking-[-0.01em]">
          Unit demo
        </h2>
        {categories.length > 0 && <CategoryChips categories={categories} selected={selected} />}
        <UnitList areas={shown} seats={data.seats} view={view} now={now} />
        {!selected && <FreeAreaCard names={data.freeAreas} categories={data.freeCategories} />}

        <ShowroomLive
          nextChangeAt={nextChangeAt?.toISOString() ?? null}
          renderedAt={now.toISOString()}
          statusKey={statusKey}
        />
        <div className="space-y-2">
          <ButtonLink href="/reservasi/baru" variant="demo">
            Lihat Jadwal Demo
          </ButtonLink>
          <p className="text-sm text-ink-muted">Biar pasti kebagian, reservasi dulu.</p>
        </div>
      </section>

      <Directions visit={visit} />
      <OpeningHours week={visit.week} today={wibDate(now)} />
      <WhatsappButton whatsapp={visit.whatsapp} />
    </div>
  );
}
