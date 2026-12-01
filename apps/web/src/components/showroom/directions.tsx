import type { StoreVisit } from '@/lib/showroom-data';
import { buttonClasses } from '../button';
import { FloorIllustration } from './floor-illustration';

/** Cara ke sini: ilustrasi, petunjuk, alamat, dan tautan peta (desain 1C-4 §5.7). */
export function Directions({ visit }: { visit: StoreVisit }) {
  return (
    <section aria-labelledby="cara-ke-sini" className="space-y-4">
      <h2 id="cara-ke-sini" className="font-display text-2xl font-bold tracking-[-0.01em]">
        Cara ke sini
      </h2>
      <FloorIllustration className="max-w-[560px]" />
      {visit.directions && <p className="max-w-[62ch] text-ink">{visit.directions}</p>}
      <p className="text-ink-muted">{visit.address}</p>
      {visit.mapsUrl && (
        <a
          href={visit.mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses('secondary')}
        >
          Buka peta
        </a>
      )}
    </section>
  );
}
