import { homePathForRole } from '@lantai-dua/shared/roles';
import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { getCurrentViewer } from '@/lib/auth';
import { getCartUnits } from '@/lib/order-data';

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const { viewer } = await getCurrentViewer();
  const account =
    viewer.kind === 'active'
      ? { href: homePathForRole(viewer.role), label: 'Akun saya' }
      : undefined;

  // Angka keranjang yang gagal dimuat tidak boleh merusak semua halaman publik.
  const cartUnits = await getCartUnits().catch((error: unknown) => {
    console.error(error);
    return 0;
  });

  return (
    <>
      <SiteHeader account={account} cartUnits={cartUnits} />
      <main>{children}</main>
      <SiteFooter />
    </>
  );
}
