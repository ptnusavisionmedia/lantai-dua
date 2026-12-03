import { isActiveOrder } from '@lantai-dua/shared/order';
import { isLive } from '@lantai-dua/shared/reservation';
import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button';
import { DashboardTitle } from '@/components/dashboard-shell';
import { OrderCard } from '@/components/order/order-card';
import { ReservationCard } from '@/components/reservation/reservation-card';
import { requireRole } from '@/lib/auth';
import { listMyOrders } from '@/lib/order-data';
import { listMyReservations } from '@/lib/reservation-data';

export const metadata: Metadata = { title: 'Akun' };

export default async function AkunPage() {
  const me = await requireRole(['customer']);
  const firstName = me.fullName.split(' ')[0] || 'kamu';
  const now = new Date();
  const [reservations, allOrders] = await Promise.all([listMyReservations(), listMyOrders()]);
  const next = reservations.find((r) => isLive(r, now));
  const orders = allOrders.filter(isActiveOrder);
  return (
    <>
      <DashboardTitle>Halo, {firstName}</DashboardTitle>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <section aria-labelledby="kartu-reservasi" className="space-y-3">
          <h2 id="kartu-reservasi" className="font-display text-base font-semibold">
            Reservasi terdekat
          </h2>
          {next ? (
            <ReservationCard reservation={next} withQr now={now} />
          ) : (
            <div className="rounded-lg border border-border bg-surface p-5">
              <p className="text-ink-muted">Belum ada reservasi.</p>
              <ButtonLink href="/reservasi/baru" variant="demo" className="mt-4">
                Reservasi demo
              </ButtonLink>
            </div>
          )}
        </section>
        <section aria-labelledby="kartu-pesanan" className="space-y-3">
          <h2 id="kartu-pesanan" className="font-display text-base font-semibold">
            Pesanan aktif
          </h2>
          {orders.length > 0 ? (
            <ul className="grid gap-3">
              {orders.map((o) => (
                <li key={o.code}>
                  <OrderCard order={o} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-lg border border-border bg-surface p-5">
              <p className="text-ink-muted">Belum ada pesanan aktif.</p>
              <ButtonLink href="/katalog" className="mt-4">
                Lihat Katalog
              </ButtonLink>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
