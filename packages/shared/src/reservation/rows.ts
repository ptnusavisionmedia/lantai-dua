import type { Database } from '../database.types';
import { slotTime, wibDate } from './time';
import type {
  BoardUnit,
  BoardUnitRow,
  DemoUnitStatus,
  LostInfo,
  OpeningWeek,
  OperatorReservation,
  OperatorReservationRow,
  Period,
  ReservableVariant,
  ReservationRowWithItems,
  ReservationSettings,
  ReservationView,
  ShowroomSeats,
  ShowroomSeatsRow,
  ShowroomUnit,
  ShowroomUnitRow,
  Slot,
  SlotReason,
  UnitChange,
  UnitEvent,
} from './types';

type Functions = Database['public']['Functions'];
type ReservableRow = Functions['reservable_variants']['Returns'][number];
type SlotRow = Functions['reservation_slots']['Returns'][number];
type SettingsRow = Database['public']['Tables']['store_settings']['Row'];
type UnitChangeRow = Functions['staff_set_unit_status']['Returns'][number];
type UnitEventRow = Functions['unit_history']['Returns'][number];

const REASONS: readonly string[] = [
  'closed',
  'past',
  'too_soon',
  'too_far',
  'own_overlap',
  'desk_full',
  'unit_servicing',
  'unit_taken',
];

export function fromReservableRow(row: ReservableRow): ReservableVariant {
  return {
    id: row.variant_id,
    sku: row.sku,
    name: row.variant_name,
    productSlug: row.product_slug,
    productName: `${row.brand_name} ${row.model_name}`,
    categorySlug: row.category_slug,
    categoryName: row.category_name,
    categorySort: row.category_sort,
    areaId: row.area_id,
    areaName: row.area_name,
    assignableUnits: row.assignable_units,
    servicingUnits: row.servicing_units,
    // Tipe hasil fungsi selalu non-null, padahal kolom ini null kalau ada unit yang tidak diservis.
    servicingUntil: (row.servicing_until as string | null) ?? null,
  };
}

/** Alasan yang tidak dikenal dianggap "meja penuh", supaya slotnya tetap tidak bisa dipilih. */
export function fromSlotRow(row: SlotRow): Slot {
  const reason = row.available
    ? null
    : REASONS.includes(row.reason)
      ? (row.reason as SlotReason)
      : 'desk_full';
  return {
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    date: wibDate(new Date(row.starts_at)),
    time: slotTime(row.starts_at),
    available: row.available,
    reason,
    reasonVariantId: row.reason_variant_id ?? null,
  };
}

export function fromSettingsRow(
  row: Pick<
    SettingsRow,
    | 'session_minutes'
    | 'min_lead_minutes'
    | 'max_days_ahead'
    | 'max_active_reservations'
    | 'cancel_cutoff_minutes'
    | 'checkin_open_minutes'
    | 'no_show_after_minutes'
  >,
): ReservationSettings {
  return {
    sessionMinutes: row.session_minutes,
    minLeadMinutes: row.min_lead_minutes,
    maxDaysAhead: row.max_days_ahead,
    maxActiveReservations: row.max_active_reservations,
    cancelCutoffMinutes: row.cancel_cutoff_minutes,
    checkinOpenMinutes: row.checkin_open_minutes,
    noShowAfterMinutes: row.no_show_after_minutes,
  };
}

type ItemRow = ReservationRowWithItems['reservation_items'][number];

type VariantRow = ItemRow['variant'];

/** "Merek Model · Varian", atau "Unit demo" kalau variannya tidak terbaca. */
function variantName(variant: VariantRow): string {
  const product = variant?.product;
  return variant && product
    ? `${product.brand?.name ? `${product.brand.name} ` : ''}${product.model_name} · ${variant.name}`
    : 'Unit demo';
}

function lostOf(i: ItemRow): LostInfo | null {
  return i.lost_unit
    ? { unitCode: i.lost_unit.code, serviceUntil: i.lost_unit.service_until }
    : null;
}

/**
 * Nama item "Merek Model · Varian". Area diambil dari unit pertama yang punya area, atau dari unit
 * yang hilang kalau semua item belum dapat unit.
 */
export function fromReservationRow(row: ReservationRowWithItems): ReservationView {
  const areaName =
    row.reservation_items.find((i) => i.unit?.area)?.unit?.area?.name ??
    row.reservation_items.find((i) => i.lost_unit?.area)?.lost_unit?.area?.name ??
    null;
  return {
    id: row.id,
    code: row.code,
    status: row.status,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    note: row.note,
    cancelReason: row.cancel_reason,
    areaName,
    items: row.reservation_items.map((i) => ({
      name: variantName(i.variant),
      unitCode: i.unit?.code ?? null,
      unitId: i.unit?.id ?? null,
      lost: lostOf(i),
    })),
  };
}

/**
 * Reservasi untuk layar operator. Kontak datang dari `reservation_contacts` (O7); catatan
 * kebersihan diambil sekali per kategori, dalam urutan item (R14).
 */
export function fromOperatorRow(
  row: OperatorReservationRow,
  contact: { full_name: string; whatsapp: string | null } | undefined,
): OperatorReservation {
  const base = fromReservationRow(row);
  const hygieneNotes: string[] = [];
  for (const i of row.reservation_items) {
    const note = i.variant?.product?.category?.hygiene_note;
    if (note && !hygieneNotes.includes(note)) hygieneNotes.push(note);
  }
  return {
    ...base,
    items: row.reservation_items.map((i) => ({
      name: variantName(i.variant),
      unitCode: i.unit?.code ?? null,
      unitId: i.unit?.id ?? null,
      areaName: i.unit?.area?.name ?? null,
      lost: lostOf(i),
    })),
    customerName: contact?.full_name.trim() || 'Pelanggan',
    whatsapp: contact?.whatsapp ?? null,
    hygieneNotes,
    createdAt: row.created_at,
    seatAreaIds: (row.reservation_seats ?? []).map((s) => s.area_id),
  };
}

/** Unit untuk papan operator. Area yang tidak terbaca dianggap tidak bisa direservasi. */
export function fromBoardUnitRow(row: BoardUnitRow): BoardUnit {
  return {
    id: row.id,
    code: row.code,
    name: variantName(row.variant),
    areaId: row.area?.id ?? '',
    areaName: row.area?.name ?? 'Area demo',
    areaReservable: row.area?.is_reservable ?? false,
    areaCapacity: row.area?.capacity ?? 0,
    status: row.status,
    serviceUntil: row.service_until,
    statusChangedAt: row.status_changed_at,
  };
}

const CHANGE_KINDS: readonly string[] = ['moved', 'lost', 'healed'];

/** Satu baris hasil `staff_set_unit_status`. Jenis yang tidak dikenal dianggap `lost`. */
export function fromUnitChangeRow(row: UnitChangeRow): UnitChange {
  return {
    kind: CHANGE_KINDS.includes(row.kind) ? (row.kind as UnitChange['kind']) : 'lost',
    reservationCode: row.reservation_code,
    startsAt: row.starts_at,
    unitCode: (row.unit_code as string | null) ?? null,
  };
}

export function fromUnitEventRow(row: UnitEventRow): UnitEvent {
  return {
    createdAt: row.created_at,
    oldStatus: row.old_status as DemoUnitStatus,
    newStatus: row.new_status as DemoUnitStatus,
    serviceUntil: (row.service_until as string | null) ?? null,
    note: (row.note as string | null) ?? null,
    actorName: (row.actor_name as string | null) ?? null,
  };
}

type OpeningHoursRow = { isodow: number; opens_at: string | null; closes_at: string | null };

const clock = (t: string) => t.slice(0, 5).replace(':', '.');

/**
 * Jam buka per hari dan tanggal libur dari `opening_hours` dan `store_closures`. Hari tanpa baris
 * atau tanpa jam dianggap tutup. Alasan libur yang kosong tidak disimpan.
 */
export function fromOpeningRows(
  hours: OpeningHoursRow[],
  closures: { date: string; reason?: string | null }[],
): OpeningWeek {
  const byIsoDow: OpeningWeek['byIsoDow'] = {
    1: null,
    2: null,
    3: null,
    4: null,
    5: null,
    6: null,
    7: null,
  };
  for (const h of hours) {
    if (h.isodow < 1 || h.isodow > 7) continue;
    byIsoDow[h.isodow as keyof OpeningWeek['byIsoDow']] =
      h.opens_at && h.closes_at ? { opens: clock(h.opens_at), closes: clock(h.closes_at) } : null;
  }
  const reasons: Record<string, string> = {};
  for (const c of closures) {
    const reason = c.reason?.trim();
    if (reason) reasons[c.date] = reason;
  }
  return { byIsoDow, closures: closures.map((c) => c.date), reasons };
}

const isPeriod = (p: unknown): p is Period =>
  typeof p === 'object' &&
  p !== null &&
  typeof (p as Period).from === 'string' &&
  typeof (p as Period).to === 'string';

/** Periode jsonb `[{from, to}]` dari fungsi showroom. Bentuk lain dianggap kosong. */
const periodsOf = (value: unknown): Period[] =>
  Array.isArray(value) ? value.filter(isPeriod).map((p) => ({ from: p.from, to: p.to })) : [];

/** Satu baris `showroom_units` (desain 1C-4 §6.2). */
export function fromShowroomUnitRow(row: ShowroomUnitRow): ShowroomUnit {
  return {
    unitId: row.unit_id,
    status: row.status,
    serviceUntil: row.service_until,
    variantId: row.variant_id,
    sku: row.sku,
    variantName: row.variant_name,
    productSlug: row.product_slug,
    modelName: row.model_name,
    brandName: row.brand_name,
    categorySlug: row.category_slug,
    categoryName: row.category_name,
    categorySort: row.category_sort,
    tryMode: row.try_mode,
    areaId: row.area_id,
    areaName: row.area_name,
    areaKind: row.area_kind,
    areaCapacity: row.area_capacity,
    areaReservable: row.area_reservable,
    areaSort: row.area_sort,
    overdueSession: row.overdue_session,
    busy: periodsOf(row.busy),
  };
}

/** Satu baris `showroom_seats` (desain 1C-4 §6.2a). */
export function fromShowroomSeatsRow(row: ShowroomSeatsRow): ShowroomSeats {
  return {
    areaId: row.area_id,
    capacity: row.capacity,
    seats: periodsOf(row.seats),
    overdueSessions: row.overdue_sessions,
  };
}
