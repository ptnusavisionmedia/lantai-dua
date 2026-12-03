import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button';
import { ProductCard } from '@/components/catalog/product-card';
import { DashboardTitle } from '@/components/dashboard-shell';
import { RemoveFromWishlist } from '@/components/product/wishlist-toggle';
import { listMyWishlist } from '@/lib/order-data';

export const metadata: Metadata = { title: 'Wishlist' };

/** Produk yang disimpan, terbaru dulu, dengan status stok dan demo (desain 1D-1 §5.5). */
export default async function WishlistPage() {
  const items = await listMyWishlist();
  return (
    <>
      <DashboardTitle>Wishlist</DashboardTitle>
      {items.length === 0 ? (
        <div className="mt-8 rounded-lg border border-border bg-surface p-6">
          <p className="text-ink-muted">Wishlist masih kosong.</p>
          <ButtonLink href="/katalog" className="mt-4">
            Lihat Katalog
          </ButtonLink>
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-1 [&>a]:flex-1">
              <ProductCard item={item} />
              <RemoveFromWishlist productId={item.id} name={item.modelName} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
