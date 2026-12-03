import type { Tone } from '../catalog/types';
import type { OrderStatus, OrderTimelineStep, OrderView } from './types';

// Status pesanan ambil di toko (PRD C7, desain 1D-1 §5.4). Perpindahannya dijaga database.

const LABEL: Record<OrderStatus, string> = {
  pending: 'Menunggu disiapkan',
  preparing: 'Sedang disiapkan',
  ready: 'Siap diambil',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
  expired: 'Kedaluwarsa',
};

export const ORDER_STATUS_TONE: Record<OrderStatus, Tone> = {
  pending: 'none',
  preparing: 'warn',
  ready: 'ok',
  completed: 'ok',
  cancelled: 'bad',
  expired: 'bad',
};

export function orderStatusLabel(status: OrderStatus): string {
  return LABEL[status];
}

/** Menunggu, sedang disiapkan, atau siap diambil: dihitung ke batas pesanan aktif. */
export function isActiveOrder(order: Pick<OrderView, 'status'>): boolean {
  return order.status === 'pending' || order.status === 'preparing' || order.status === 'ready';
}

/** Pelanggan hanya bisa membatalkan sebelum pesanan mulai disiapkan. */
export function canCancelOrder(order: Pick<OrderView, 'status'>): boolean {
  return order.status === 'pending';
}

/**
 * Langkah linimasa. Pesanan yang dibatalkan atau kedaluwarsa berhenti di sana, setelah langkah yang
 * sempat dilewati.
 */
export function orderTimeline(order: OrderView): OrderTimelineStep[] {
  const steps: OrderTimelineStep[] = [
    { label: LABEL.pending, at: order.createdAt, done: true },
    { label: LABEL.preparing, at: order.preparingAt, done: order.preparingAt !== null },
    { label: LABEL.ready, at: order.readyAt, done: order.readyAt !== null },
  ];
  if (order.status === 'cancelled' || order.status === 'expired') {
    const at = order.status === 'cancelled' ? order.cancelledAt : order.expiredAt;
    return [...steps.filter((s) => s.done), { label: LABEL[order.status], at, done: true }];
  }
  return [
    ...steps,
    { label: LABEL.completed, at: order.completedAt, done: order.completedAt !== null },
  ];
}
