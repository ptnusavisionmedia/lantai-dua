'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Memuat ulang status pesanan saat tab kembali aktif. Tanpa realtime (desain 1D-1 §5.4). */
export function RefreshOnVisible() {
  const router = useRouter();
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [router]);
  return null;
}
