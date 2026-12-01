import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { changeDelayMs, midnightDelayMs, refreshGate } from './refresh-gate';

// Muat ulang setelah sinyal showroom (desain 1C-4 §5.6): sinyal pertama menjadwalkan muat ulang
// 1 detik kemudian, sinyal berikutnya tidak menundanya lagi.

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it('runs once for a burst of triggers', () => {
  const run = vi.fn();
  const gate = refreshGate(1000, run);
  gate.trigger();
  vi.advanceTimersByTime(500);
  gate.trigger();
  vi.advanceTimersByTime(400);
  gate.trigger();
  vi.advanceTimersByTime(99);
  expect(run).toHaveBeenCalledTimes(0);
  vi.advanceTimersByTime(1);
  expect(run).toHaveBeenCalledTimes(1);
});

it('cannot be postponed by a steady stream of triggers (Review Focus 1)', () => {
  const run = vi.fn();
  const gate = refreshGate(1000, run);
  const firstRunAt: number[] = [];
  run.mockImplementation(() => firstRunAt.push(Date.now()));
  const start = Date.now();
  for (let t = 0; t < 5000; t += 200) {
    gate.trigger();
    vi.advanceTimersByTime(200);
  }
  expect(run.mock.calls.length).toBeGreaterThanOrEqual(4);
  expect((firstRunAt[0] ?? 0) - start).toBe(1000);
});

it('runs again for a trigger after the previous run', () => {
  const run = vi.fn();
  const gate = refreshGate(1000, run);
  gate.trigger();
  vi.advanceTimersByTime(1000);
  expect(run).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(100);
  gate.trigger();
  vi.advanceTimersByTime(999);
  expect(run).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1);
  expect(run).toHaveBeenCalledTimes(2);
});

it('cancels a pending run', () => {
  const run = vi.fn();
  const gate = refreshGate(1000, run);
  gate.trigger();
  gate.cancel();
  vi.advanceTimersByTime(2000);
  expect(run).toHaveBeenCalledTimes(0);
});

// Temuan review akhir: jeda muat ulang karena waktu dihitung dari jam server saat halaman dirender,
// bukan dari jam perangkat pengunjung. Jam perangkat yang lebih cepat tidak boleh membuat muat ulang
// terjadi sebelum jam server melewati batasnya, lalu berhenti dijadwalkan.
it('times a scheduled reload from the server render time, not the device clock', () => {
  const renderedAt = '2026-12-01T07:00:00.000Z';
  const nextChangeAt = '2026-12-01T08:00:00.000Z';
  vi.setSystemTime(new Date('2026-12-01T07:05:00.000Z'));
  expect(changeDelayMs(nextChangeAt, renderedAt)).toBe(60 * 60_000 + 1000);
  vi.setSystemTime(new Date('2026-12-01T06:50:00.000Z'));
  expect(changeDelayMs(nextChangeAt, renderedAt)).toBe(60 * 60_000 + 1000);
});

it('never schedules a reload in the past', () => {
  expect(changeDelayMs('2026-12-01T07:00:00.000Z', '2026-12-01T07:00:05.000Z')).toBe(1000);
});

// Hari ini operator berganti hari sedikit setelah tengah malam WIB menurut jam server. Jam perangkat
// yang lebih cepat tidak boleh membuat muat ulang jalan sebelum server berganti hari.
it('times the midnight reload from the server render time, not the device clock', () => {
  const renderedAt = '2026-12-01T16:30:00.000Z'; // 23.30 WIB
  vi.setSystemTime(new Date('2026-12-01T16:58:00.000Z'));
  expect(midnightDelayMs(renderedAt)).toBe(30 * 60_000 + 1000);
  vi.setSystemTime(new Date('2026-12-01T16:00:00.000Z'));
  expect(midnightDelayMs(renderedAt)).toBe(30 * 60_000 + 1000);
});
