import Link from 'next/link';
import { Fragment } from 'react';

const LINK = 'text-primary underline underline-offset-4';

/** "A", "A dan B", "A, B, dan C". */
function separator(i: number, count: number): string {
  if (i === 0) return '';
  if (i === count - 1) return count === 2 ? ' dan ' : ', dan ';
  return ', ';
}

/**
 * Area coba bebas, tanpa unit dan tanpa reservasi (desain 1C-4 §5.5). Nama kategori diambil dari
 * kategori aktif yang dicoba bebas, masing-masing menuju katalog berlabel demo (rencana P12).
 */
export function FreeAreaCard({
  names,
  categories,
}: {
  names: string[];
  categories: { slug: string; name: string }[];
}) {
  if (names.length === 0) return null;
  return (
    <div className="space-y-2 rounded-lg border border-dashed border-border-input p-4">
      {names.map((name) => (
        <p key={name}>
          <strong className="font-semibold text-ink">{name}</strong>
          <span className="text-ink-muted"> · coba bebas, tanpa reservasi</span>
        </p>
      ))}
      {categories.length > 0 && (
        <p className="text-ink-muted">
          {categories.map((c, i) => (
            <Fragment key={c.slug}>
              {separator(i, categories.length)}
              <Link href={`/katalog/${c.slug}?demo=1`} className={LINK}>
                {c.name}
              </Link>
            </Fragment>
          ))}{' '}
          dicoba langsung di meja ini selama toko buka.
        </p>
      )}
    </div>
  );
}
