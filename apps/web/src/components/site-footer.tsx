import { hoursSummary } from '@lantai-dua/shared/reservation';
import { formatWhatsapp, whatsappLink } from '@lantai-dua/shared/whatsapp';
import Link from 'next/link';
import { getStoreVisit, type StoreVisit } from '@/lib/showroom-data';
import { Logo } from './logo';

const LINK = 'inline-flex min-h-11 items-center text-ink underline-offset-4 hover:underline';

/** Info toko di footer, dibaca sekali per permintaan. Kalau gagal, footer tampil tanpa info toko. */
async function storeVisit(): Promise<StoreVisit | null> {
  try {
    return await getStoreVisit();
  } catch (error) {
    console.error(error);
    return null;
  }
}

/** Footer halaman publik: alamat, peta, WhatsApp, dan jam buka ringkas (desain 1C-4 §5.11). */
export async function SiteFooter() {
  const visit = await storeVisit();
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-10 text-sm text-ink-muted md:flex-row md:items-start md:justify-between md:px-8">
        <div className="flex flex-col gap-2">
          <Logo />
          <p>LANTAI DUA adalah toko fiktif untuk project magang.</p>
        </div>
        {visit && (
          <div className="flex flex-col gap-1">
            <p className="text-ink">{visit.address}</p>
            <p>{hoursSummary(visit.week)} WIB</p>
            <div className="flex flex-wrap gap-x-4">
              {visit.mapsUrl && (
                <a href={visit.mapsUrl} target="_blank" rel="noopener noreferrer" className={LINK}>
                  Buka peta
                </a>
              )}
              {visit.whatsapp && (
                <a
                  href={whatsappLink(visit.whatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${LINK} tabular-nums`}
                >
                  {formatWhatsapp(visit.whatsapp)}
                </a>
              )}
            </div>
          </div>
        )}
        <Link href="/kebijakan-privasi" className={LINK}>
          Kebijakan privasi
        </Link>
      </div>
    </footer>
  );
}
