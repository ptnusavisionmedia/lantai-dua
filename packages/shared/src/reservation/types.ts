import type { Tone } from '../catalog/types';

export type ReservationStatus =
  | 'scheduled'
  | 'checked_in'
  | 'completed'
  | 'cancelled'
  | 'no_show'
  | 'unrecorded';

/** Alasan slot tidak bisa dipilih, sesuai urutan di desain 1C-1 §5.1. */
export type SlotReason =
  | 'closed'
  | 'past'
  | 'too_soon'
  | 'too_far'
  | 'own_overlap'
  | 'desk_full'
  | 'unit_servicing'
  | 'unit_taken';

/** Varian yang bisa direservasi (fungsi `reservable_variants`). */
export type ReservableVariant = {
  id: string;
  sku: string;
  name: string;
  productSlug: string;
  /** "Merek Model", misalnya "VortexSeries Ignix F1". */
  productName: string;
  categorySlug: string;
  categoryName: string;
  categorySort: number;
  areaId: string;
  areaName: string;
  assignableUnits: number;
  servicingUnits: number;
  /** Perkiraan paling awal kalau semua unit varian ini diservis dengan perkiraan. */
  servicingUntil: string | null;
};

/** Satu slot dari `reservation_slots`, dengan tanggal dan jam WIB. */
export type Slot = {
  startsAt: string;
  endsAt: string;
  /** `YYYY-MM-DD` WIB. */
  date: string;
  /** `HH.MM` WIB, misalnya "14.00". */
  time: string;
  available: boolean;
  reason: SlotReason | null;
  reasonVariantId: string | null;
};

export type ReservationSettings = {
  sessionMinutes: number;
  minLeadMinutes: number;
  maxDaysAhead: number;
  maxActiveReservations: number;
  cancelCutoffMinutes: number;
  /** Check-in dibuka sekian menit sebelum sesi. */
  checkinOpenMinutes: number;
  /** Tidak datang bisa ditandai sekian menit setelah sesi mulai. */
  noShowAfterMinutes: number;
};

/** Isi URL formulir `/reservasi/baru`. */
export type ReservationQuery = {
  skus: string[];
  tanggal: string | null;
  jam: string | null;
  bawa: string | null;
};

/** Unit yang hilang karena servis atau pensiun, dan belum ada penggantinya (desain 1C-3 §5.4). */
export type LostInfo = { unitCode: string; serviceUntil: string | null };

export type ReservationItemView = {
  name: string;
  unitCode: string | null;
  unitId: string | null;
  lost: LostInfo | null;
};

export type ReservationView = {
  id: string;
  code: string;
  status: ReservationStatus;
  startsAt: string;
  endsAt: string;
  note: string | null;
  /** Terisi hanya kalau dibatalkan toko (pelanggan tidak pernah mengisi alasan). */
  cancelReason: string | null;
  areaName: string | null;
  items: ReservationItemView[];
};

/** Bentuk hasil select `reservations` dengan item, varian, produk, merek, unit, dan area tersemat. */
export type ReservationRowWithItems = {
  id: string;
  code: string;
  status: ReservationStatus;
  starts_at: string;
  ends_at: string;
  note: string | null;
  cancel_reason: string | null;
  reservation_items: {
    variant: {
      name: string;
      product: { model_name: string; brand: { name: string } | null } | null;
    } | null;
    unit: { id: string; code: string; area: { name: string } | null } | null;
    lost_unit: {
      code: string;
      service_until: string | null;
      area: { name: string } | null;
    } | null;
  }[];
};

/** Aksi staf pada reservasi. Setiap aksi menuju satu status (lihat `STAFF_ACTION`). */
export type StaffAction =
  | 'check_in'
  | 'complete'
  | 'no_show'
  | 'cancel'
  | 'undo_check_in'
  | 'undo_complete'
  | 'attended';

export type OperatorItem = ReservationItemView & { areaName: string | null };

/** Reservasi untuk layar operator: ditambah kontak pelanggan (O7) dan catatan kebersihan (R14). */
export type OperatorReservation = Omit<ReservationView, 'items'> & {
  items: OperatorItem[];
  customerName: string;
  whatsapp: string | null;
  hygieneNotes: string[];
  createdAt: string;
  /** Area yang kursinya dipegang reservasi ini (rencana 1C-3 P14). */
  seatAreaIds: string[];
};

/** Bentuk select reservasi untuk operator: seperti `ReservationRowWithItems`, ditambah kategori. */
export type OperatorReservationRow = Omit<ReservationRowWithItems, 'reservation_items'> & {
  created_at: string;
  reservation_items: {
    variant: {
      name: string;
      product: {
        model_name: string;
        brand: { name: string } | null;
        category: { hygiene_note: string | null } | null;
      } | null;
    } | null;
    unit: { id: string; code: string; area: { name: string } | null } | null;
    lost_unit: {
      code: string;
      service_until: string | null;
      area: { name: string } | null;
    } | null;
  }[];
  reservation_seats: { area_id: string }[];
};

/** Keadaan koneksi realtime di layar operator. */
export type LiveState = 'live' | 'reconnecting' | 'offline';

// ── Unit demo (Fase 1C-3) ─────────────────────────────────────────────────────

export type DemoUnitStatus = 'available' | 'in_use' | 'servicing' | 'retired';

/** Unit untuk papan operator. */
export type BoardUnit = {
  id: string;
  code: string;
  /** "Merek Model · Varian". */
  name: string;
  areaId: string;
  areaName: string;
  areaReservable: boolean;
  areaCapacity: number;
  status: DemoUnitStatus;
  serviceUntil: string | null;
  statusChangedAt: string;
};

/** Bentuk select `demo_units` dengan varian, produk, merek, dan area. */
export type BoardUnitRow = {
  id: string;
  code: string;
  status: DemoUnitStatus;
  service_until: string | null;
  status_changed_at: string;
  variant: {
    name: string;
    product: { model_name: string; brand: { name: string } | null } | null;
  } | null;
  area: { id: string; name: string; is_reservable: boolean; capacity: number } | null;
};

/** Jam buka satu hari ("10.00"), atau null kalau tutup. */
export type OpeningDay = { opens: string; closes: string } | null;

/** Jam buka per hari ISO (1 = Senin … 7 = Minggu) dan tanggal libur `YYYY-MM-DD`. */
export type OpeningWeek = {
  byIsoDow: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, OpeningDay>;
  closures: string[];
  /** Alasan libur yang tidak kosong, per tanggal (desain 1C-4 §5.2, §5.8). */
  reasons?: Record<string, string>;
};

// ── Showroom (Fase 1C-4) ──────────────────────────────────────────────────────

/**
 * Status buka toko (desain 1C-4 §5.2). `reason` adalah alasan libur hari ini: null kalau hari ini
 * bukan hari libur, `''` kalau libur tanpa alasan.
 */
export type OpenState =
  | { kind: 'open'; closes: Date }
  | { kind: 'closed'; opens: Date; closesThen: Date; reason: string | null }
  | { kind: 'closed_long'; reason: string | null };

/** Waktu pandang status unit [from, to): sekarang sampai tutup, atau jam buka berikutnya. */
export type ShowroomView = { from: Date; to: Date; closed: boolean };

/** Satu periode pakai [from, to) sebagai timestamptz. */
export type Period = { from: string; to: string };

/** Satu unit yang terlihat publik (`showroom_units`, desain 1C-4 §6.2). */
export type ShowroomUnit = {
  unitId: string;
  status: DemoUnitStatus;
  serviceUntil: string | null;
  variantId: string;
  sku: string;
  variantName: string;
  productSlug: string;
  modelName: string;
  brandName: string;
  categorySlug: string;
  categoryName: string;
  categorySort: number;
  tryMode: string;
  areaId: string;
  areaName: string;
  areaKind: 'desk' | 'station' | 'free';
  areaCapacity: number;
  areaReservable: boolean;
  areaSort: number;
  /** Ada sesi Check-in yang slotnya sudah berakhir tetapi belum ditandai Selesai. */
  overdueSession: boolean;
  /** Jam pakai dari reservasi aktif dalam waktu pandang, urut `from`. */
  busy: Period[];
};

/** Jam pakai meja satu area yang bisa direservasi (`showroom_seats`, desain 1C-4 §6.2a). */
export type ShowroomSeats = {
  areaId: string;
  capacity: number;
  seats: Period[];
  overdueSessions: number;
};

/** Teks dan nada satu baris status. */
export type RowStatus = { text: string; tone: Tone };

/** Satu baris varian di daftar unit showroom. `name` berisi "Merek Model · Varian". */
export type ShowroomRow = {
  variantId: string;
  sku: string;
  productSlug: string;
  categorySlug: string;
  categoryName: string;
  /** Urutan kategori: rak × 1000 + kategori, sama dengan `reservable_variants`. */
  categorySort: number;
  name: string;
  /** Null kalau tidak ada hari buka dalam 8 hari. */
  status: RowStatus | null;
};

export type ShowroomArea = {
  id: string;
  name: string;
  reservable: boolean;
  capacity: number;
  rows: ShowroomRow[];
};

/** Bentuk baris RPC `showroom_units`. */
export type ShowroomUnitRow = {
  unit_id: string;
  status: DemoUnitStatus;
  service_until: string | null;
  variant_id: string;
  sku: string;
  variant_name: string;
  product_slug: string;
  model_name: string;
  brand_name: string;
  category_slug: string;
  category_name: string;
  category_sort: number;
  try_mode: string;
  area_id: string;
  area_name: string;
  area_kind: 'desk' | 'station' | 'free';
  area_capacity: number;
  area_reservable: boolean;
  area_sort: number;
  overdue_session: boolean;
  busy: unknown;
};

/** Bentuk baris RPC `showroom_seats`. */
export type ShowroomSeatsRow = {
  area_id: string;
  capacity: number;
  seats: unknown;
  overdue_sessions: number;
};

/** Sisa slot berjalan ditambah slot berikutnya (desain 1C-3 §5.5). */
export type LendWindow = {
  start: Date;
  end: Date;
  current: { start: Date; end: Date };
  next: { start: Date; end: Date } | null;
};

/** Keadaan unit yang tampil di papan (desain 1C-3 §5.1). */
export type UnitState =
  | { kind: 'servicing'; until: string }
  | { kind: 'servicing_lapsed'; until: string }
  | { kind: 'servicing_open' }
  | { kind: 'walk_in'; since: string }
  | { kind: 'in_session'; code: string }
  | { kind: 'session_overdue'; code: string }
  | { kind: 'lendable' }
  | { kind: 'booked'; at: string }
  | { kind: 'available' };

/** Satu baris hasil `staff_set_unit_status`. */
export type UnitChange = {
  kind: 'moved' | 'lost' | 'healed';
  reservationCode: string;
  startsAt: string;
  unitCode: string | null;
};

/** Satu baris riwayat unit (`unit_history`). */
export type UnitEvent = {
  createdAt: string;
  oldStatus: DemoUnitStatus;
  newStatus: DemoUnitStatus;
  serviceUntil: string | null;
  note: string | null;
  actorName: string | null;
};
