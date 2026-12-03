import { isActiveOrder } from '@lantai-dua/shared/order';
import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button';
import { DashboardTitle } from '@/components/dashboard-shell';
import { OrderCard } from '@/components/order/order-card';
import { RefreshOnVisible } from '@/components/order/refresh-on-visible';
import { listMyOrders } from '@/lib/order-data';

export const metadata: Metadata = { title: 'Pesanan saya' };

/** Pesanan aktif di atas, riwayat di bawah, terbaru dulu (desain 1D-1 §5.4). */
export default async function PesananSayaPage() {
  const all = await listMyOrders();
  const active = all.filter(isActiveOrder);
  const history = all.filter((o) => !isActiveOrder(o));

  return (
    <>
      <RefreshOnVisible />
      <DashboardTitle>Pesanan saya</DashboardTitle>
      {all.length === 0 ? (
        <div className="mt-8 rounded-lg border border-border bg-surface p-6">
          <p className="text-ink-muted">Belum ada pesanan.</p>
          <ButtonLink href="/katalog" className="mt-4">
            Lihat Katalog
          </ButtonLink>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          <section aria-labelledby="pesanan-berjalan">
            <h2 id="pesanan-berjalan" className="font-display text-lg font-semibold">
              Aktif
            </h2>
            {active.length === 0 ? (
              <p className="mt-3 text-ink-muted">Tidak ada pesanan aktif.</p>
            ) : (
              <ul className="mt-3 grid gap-3">
                {active.map((o) => (
                  <li key={o.code}>
                    <OrderCard order={o} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {history.length > 0 && (
            <section aria-labelledby="riwayat-pesanan">
              <h2 id="riwayat-pesanan" className="font-display text-lg font-semibold">
                Riwayat
              </h2>
              <ul className="mt-3 grid gap-3">
                {history.map((o) => (
                  <li key={o.code}>
                    <OrderCard order={o} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
