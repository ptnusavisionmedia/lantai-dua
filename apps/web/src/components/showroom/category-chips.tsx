import Link from 'next/link';

const CHIP =
  'inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium transition-colors duration-(--dur-fast) motion-reduce:transition-none';
const ACTIVE = `${CHIP} bg-ink text-on-primary`;
const IDLE = `${CHIP} border border-border-input bg-surface text-ink hover:bg-surface-sunken`;

/**
 * Chip filter kategori. Pilihan tersimpan di URL `?kategori=`, jadi bisa dibagikan dan tetap
 * terpilih saat data dimuat ulang. Berupa tautan biasa, jadi tetap bekerja tanpa JavaScript, dan
 * tidak menggeser posisi scroll (desain 1C-4 §5.4).
 */
export function CategoryChips({
  categories,
  selected,
}: {
  categories: { slug: string; name: string }[];
  selected: string | null;
}) {
  const chips = [{ slug: null, name: 'Semua' }, ...categories];
  return (
    <nav aria-label="Kategori unit demo">
      <ul className="flex flex-wrap gap-2">
        {chips.map((c) => {
          const active = c.slug === selected;
          return (
            <li key={c.slug ?? 'semua'}>
              <Link
                href={c.slug ? `/showroom?kategori=${c.slug}` : '/showroom'}
                scroll={false}
                aria-current={active ? 'true' : undefined}
                className={active ? ACTIVE : IDLE}
              >
                {c.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
