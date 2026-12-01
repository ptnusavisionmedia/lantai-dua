import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { refreshGate } from './refresh-gate';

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
