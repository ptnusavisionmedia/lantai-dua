import {
  openingWhenText,
  type ShowroomArea,
  type ShowroomSeats,
  type ShowroomView,
  seatLine,
} from '@lantai-dua/shared/reservation';
import Link from 'next/link';
import { StatusLine } from '../catalog/status-line';

const LINK =
  'inline-flex min-h-11 items-center font-medium text-ink underline-offset-4 hover:underline';

/**
 * Daftar unit demo per area, satu baris per varian (desain 1C-4 §5.3). Kode unit dan apa pun
 * tentang pemesan tidak pernah tampil. Area yang bisa direservasi menampilkan baris meja (§5.3a).
 */
export function UnitList({
  areas,
  seats,
  view,
  now,
}: {
  areas: ShowroomArea[];
  seats: ShowroomSeats[];
  view: ShowroomView | null;
  now: Date;
}) {
  if (areas.length === 0) {
    return (
      <p className="rounded-lg border border-border bg-surface p-5 text-ink-muted">
        Belum ada unit demo yang bisa dilihat.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {areas.map((area) => {
        const desks = area.reservable ? seats.find((s) => s.areaId === area.id) : undefined;
        const desk = desks ? seatLine(desks, view, now) : null;
        return (
          <section
            key={area.id}
            aria-labelledby={`area-${area.id}`}
            className="rounded-lg border border-border bg-surface px-4 py-2"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
              <h3 id={`area-${area.id}`} className="font-semibold text-ink">
                {area.name}
              </h3>
              {view?.closed && (
                <p className="text-sm text-ink-muted">
                  Status untuk {openingWhenText(view.from, now)}
                </p>
              )}
            </div>
            {desk && (
              <div className="pb-2">
                <StatusLine tone={desk.tone} text={desk.text} />
              </div>
            )}
            <ul>
              {area.rows.map((row) => (
                <li
                  key={row.variantId}
                  className="grid gap-1 border-t border-border py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                      {row.categoryName}
                    </p>
                    <Link
                      href={`/produk/${row.productSlug}?varian=${encodeURIComponent(row.sku)}`}
                      className={`${LINK} [overflow-wrap:anywhere]`}
                    >
                      {row.name}
                    </Link>
                  </div>
                  {row.status && <StatusLine tone={row.status.tone} text={row.status.text} />}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
