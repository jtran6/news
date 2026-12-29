import { expect, test } from 'vitest';
import { formatAge } from '../shared/headlines.ts';
import { sourceById } from '../shared/sources.ts';

const now = new Date('2026-12-29T12:00:00Z');
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

test('ages under an hour are just now', () => {
  expect(formatAge(hoursAgo(0), now)).toBe('just now');
  expect(formatAge(hoursAgo(0.99), now)).toBe('just now');
  expect(formatAge(new Date(now.getTime() + 60_000), now)).toBe('just now');
});

test('ages up to a day are whole hours', () => {
  expect(formatAge(hoursAgo(1), now)).toBe('1h ago');
  expect(formatAge(hoursAgo(3.99), now)).toBe('3h ago');
  expect(formatAge(hoursAgo(12), now)).toBe('12h ago');
  expect(formatAge(hoursAgo(23.99), now)).toBe('23h ago');
});

test('ages from a day are whole days', () => {
  expect(formatAge(hoursAgo(24), now)).toBe('1d ago');
  expect(formatAge(hoursAgo(48), now)).toBe('2d ago');
  expect(formatAge(hoursAgo(72.99), now)).toBe('3d ago');
});

test('a source id gives its display name and topic', () => {
  expect(sourceById('openai')).toMatchObject({ name: 'OpenAI', topic: 'Labs' });
  expect(sourceById('hacker-news')).toMatchObject({ name: 'Hacker News', topic: 'Community' });
  expect(sourceById('vllm')).toMatchObject({ name: 'vLLM', topic: 'Tools' });
  expect(sourceById('arxiv-cl')).toMatchObject({ name: 'arXiv cs.CL', topic: 'Papers' });
  expect(sourceById('unknown')).toBeUndefined();
});
