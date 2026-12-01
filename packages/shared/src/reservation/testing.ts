import type {
  BoardUnit,
  OpeningWeek,
  OperatorReservation,
  ReservableVariant,
  ReservationSettings,
  ShowroomSeats,
  ShowroomUnit,
  Slot,
} from './types';

/** Jam buka data contoh: Senin–Sabtu 10.00–21.00, Minggu 12.00–20.00, tanpa libur. */
export const WEEK: OpeningWeek = {
  byIsoDow: {
    1: { opens: '10.00', closes: '21.00' },
    2: { opens: '10.00', closes: '21.00' },
    3: { opens: '10.00', closes: '21.00' },
    4: { opens: '10.00', closes: '21.00' },
    5: { opens: '10.00', closes: '21.00' },
    6: { opens: '10.00', closes: '21.00' },
    7: { opens: '12.00', closes: '20.00' },
  },
  closures: [],
};

export function makeBoardUnit(overrides: Partial<BoardUnit> = {}): BoardUnit {
  return {
    id: 'unit-1',
    code: 'DM-M-001',
    name: 'VortexSeries Ignix F1 · White',
    areaId: 'area-1',
    areaName: 'Meja Kontrol',
    areaReservable: true,
    areaCapacity: 3,
    status: 'available',
    serviceUntil: null,
    statusChangedAt: '2026-11-28T03:00:00Z',
    ...overrides,
  };
}

export function makeOperatorReservation(
  overrides: Partial<OperatorReservation> = {},
): OperatorReservation {
  return {
    id: 'res-1',
    code: 'L2D-H7K3QX9P',
    status: 'scheduled',
    startsAt: '2026-11-28T07:00:00Z',
    endsAt: '2026-11-28T07:30:00Z',
    note: null,
    cancelReason: null,
    areaName: 'Meja Kontrol',
    items: [],
    customerName: 'Raka Pratama',
    whatsapp: '6281234500001',
    hygieneNotes: [],
    createdAt: '2026-11-27T07:00:00Z',
    seatAreaIds: ['area-1'],
    ...overrides,
  };
}

export const SETTINGS: ReservationSettings = {
  sessionMinutes: 30,
  minLeadMinutes: 60,
  maxDaysAhead: 14,
  maxActiveReservations: 2,
  cancelCutoffMinutes: 60,
  checkinOpenMinutes: 60,
  noShowAfterMinutes: 15,
};

let unitCounter = 0;

/** Satu unit hasil `showroom_units`: unit tersedia di Meja Kontrol, tanpa jam pakai. */
export function makeShowroomUnit(overrides: Partial<ShowroomUnit> = {}): ShowroomUnit {
  unitCounter += 1;
  return {
    unitId: `unit-${unitCounter}`,
    status: 'available',
    serviceUntil: null,
    variantId: 'var-a',
    sku: 'SKU-A',
    variantName: 'Black',
    productSlug: 'produk-a',
    modelName: 'Model A',
    brandName: 'Merek',
    categorySlug: 'mouse',
    categoryName: 'Mouse',
    categorySort: 1001,
    tryMode: 'unit',
    areaId: 'area-1',
    areaName: 'Meja Kontrol',
    areaKind: 'desk',
    areaCapacity: 3,
    areaReservable: true,
    areaSort: 1,
    overdueSession: false,
    busy: [],
    ...overrides,
  };
}

export function makeShowroomSeats(overrides: Partial<ShowroomSeats> = {}): ShowroomSeats {
  return { areaId: 'area-1', capacity: 3, seats: [], overdueSessions: 0, ...overrides };
}

let counter = 0;

export function makeVariant(overrides: Partial<ReservableVariant> = {}): ReservableVariant {
  counter += 1;
  return {
    id: `var-${counter}`,
    sku: `SKU-${counter}`,
    name: 'Putih',
    productSlug: `produk-${counter}`,
    productName: `Merek Model ${counter}`,
    categorySlug: 'mouse',
    categoryName: 'Mouse',
    categorySort: 1001,
    areaId: 'area-1',
    areaName: 'Meja Kontrol',
    assignableUnits: 1,
    servicingUnits: 0,
    servicingUntil: null,
    ...overrides,
  };
}

export function makeSlot(overrides: Partial<Slot> = {}): Slot {
  return {
    startsAt: '2026-11-30T07:00:00Z',
    endsAt: '2026-11-30T07:30:00Z',
    date: '2026-11-30',
    time: '14.00',
    available: true,
    reason: null,
    reasonVariantId: null,
    ...overrides,
  };
}
