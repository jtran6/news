import { expect, test } from 'vitest';
import { formatSourceProblem, formatUpdatedAt, sortProblemsByName } from '../shared/status.ts';

const now = new Date('2026-12-29T12:00:00Z');
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();

test('the update time uses the same ages as the list', () => {
  expect(formatUpdatedAt(null, now)).toBe('Not updated yet');
  expect(formatUpdatedAt(hoursAgo(0), now)).toBe('Updated just now');
  expect(formatUpdatedAt(hoursAgo(2), now)).toBe('Updated 2h ago');
  expect(formatUpdatedAt(hoursAgo(26), now)).toBe('Updated 1d ago');
});

test('failed sources are sorted by name, not by id or storage order', () => {
  const problems = sortProblemsByName([
    { source: 'openai', error: 'Answered with error 503', updatedAt: hoursAgo(0) },
    { source: 'mlx', error: 'Answered with error 503', updatedAt: hoursAgo(0) },
    { source: 'deepmind', error: 'Answered with error 503', updatedAt: hoursAgo(0) },
  ]);
  expect(problems.map(({ source }) => source)).toEqual(['deepmind', 'mlx', 'openai']);
});

test('a failed source says when it last worked', () => {
  expect(formatSourceProblem({ source: 'openai', error: 'Answered with error 503', updatedAt: hoursAgo(0) }, now)).toBe(
    'OpenAI: Answered with error 503. Last worked just now.',
  );
  expect(formatSourceProblem({ source: 'mlx', error: 'Answered with error 503', updatedAt: hoursAgo(2) }, now)).toBe(
    'MLX: Answered with error 503. Last worked 2h ago.',
  );
});

test('a failed source that has never worked says so', () => {
  expect(formatSourceProblem({ source: 'openai', error: 'Answered with error 503', updatedAt: null }, now)).toBe(
    'OpenAI: Answered with error 503. It has not worked yet.',
  );
});
