import { afterEach, expect, test, vi } from 'vitest';
import type { Db } from '../server/db.ts';
import { startJobs } from '../server/jobs.ts';

const db: Db = { rows: () => Promise.resolve([]), run: () => Promise.resolve(0) };

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('a job runs at once, then on its schedule, even after it fails', async () => {
  vi.useFakeTimers();
  const log = vi.spyOn(console, 'error').mockReturnValue(undefined);
  const run = vi.fn(() => Promise.resolve()).mockRejectedValueOnce(new Error('no'));
  await startJobs([{ everyMinutes: 30, run }], db);
  expect(run).toHaveBeenCalledTimes(1);
  expect(log).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(29 * 60_000);
  expect(run).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(run).toHaveBeenCalledTimes(2);
});
