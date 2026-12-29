import { expect, test, vi } from 'vitest';
import { z } from 'zod';
import type { Db } from '../server/db.ts';
import { defineServer, handle, UserError } from '../server/feature.ts';
import { action, defineFeature } from '../shared/feature.ts';

const db: Db = { rows: () => Promise.resolve([]), run: () => Promise.resolve(0) };
const double = action('/api/sample/double', { input: z.object({ n: z.number() }), output: z.number() });
const sample = defineFeature({ name: 'sample', title: 'Sample', path: '/sample', api: { double } });

test('a handler receives checked input', async () => {
  const route = handle(double, ({ n }) => Promise.resolve(n * 2));
  await expect(route.run({ n: 4 }, db)).resolves.toBe(8);
});

test('bad input is refused before the handler runs', async () => {
  const handler = vi.fn(() => Promise.resolve(1));
  await expect(handle(double, handler).run({ n: 'four' }, db)).rejects.toBeInstanceOf(UserError);
  expect(handler).not.toHaveBeenCalled();
});

test('a feature with a missing handler is refused', () => {
  expect(() => defineServer(sample, { migrations: [], routes: [] })).toThrow('no handler for api.double');
});
