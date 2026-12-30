import { expect, test } from 'vitest';
import { makeSummary } from '../shared/summary.ts';

test('no description gives no summary', () => {
  expect(makeSummary(null)).toBeNull();
  expect(makeSummary('')).toBeNull();
});

test('a short description is kept whole', () => {
  expect(makeSummary('Caching saves money')).toBe('Caching saves money');
  expect(makeSummary('One sentence.')).toBe('One sentence.');
  expect(makeSummary('One sentence. A second without an end')).toBe('One sentence. A second without an end');
});

test('only the first two sentences are kept', () => {
  expect(makeSummary('The lab opens in May. It studies small models. A third sentence follows.')).toBe('The lab opens in May. It studies small models.');
  expect(makeSummary('It works! Is it ready? A third sentence follows.')).toBe('It works! Is it ready?');
  expect(makeSummary('First. Second. Third. Fourth.')).toBe('First. Second.');
});

test('punctuation not followed by a space or the end does not end a sentence', () => {
  expect(makeSummary('Hello.World. Next sentence here. A third sentence follows.')).toBe('Hello.World. Next sentence here.');
  expect(makeSummary('Version 1.0 is out. It is fast. A third sentence follows.')).toBe('Version 1.0 is out. It is fast.');
});

test('text of exactly 200 characters is kept whole', () => {
  const text = `${'a'.repeat(199)}.`;
  expect(text).toHaveLength(200);
  expect(makeSummary(text)).toBe(text);
});

test('text longer than 200 characters is cut at the last space before 200', () => {
  const description = `${Array.from({ length: 45 }, () => 'word').join(' ')}. Second sentence follows.`;
  expect(makeSummary(description)).toBe(`${Array.from({ length: 40 }, () => 'word').join(' ')}…`);
  expect(makeSummary(`${Array.from({ length: 45 }, () => 'word').join(' ')}.`)).toBe(`${Array.from({ length: 40 }, () => 'word').join(' ')}…`);
});

test('text longer than 200 characters without a space is cut at 200', () => {
  expect(makeSummary('a'.repeat(250))).toBe(`${'a'.repeat(200)}…`);
  expect(makeSummary(`${'a'.repeat(200)}.`)).toBe(`${'a'.repeat(200)}…`);
});
