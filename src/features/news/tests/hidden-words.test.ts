import { expect, test } from 'vitest';
import { MAX_HIDDEN_WORD_LENGTH, normalizeHiddenWord, sortHiddenWords } from '../shared/hidden-words.ts';

test('a hidden word is trimmed and lower-cased', () => {
  expect(normalizeHiddenWord('  LLAMA  ')).toBe('llama');
  expect(normalizeHiddenWord('OpenAI')).toBe('openai');
  expect(normalizeHiddenWord('weather')).toBe('weather');
  expect(normalizeHiddenWord('%')).toBe('%');
  expect(normalizeHiddenWord('_')).toBe('_');
});

test('an empty or whitespace-only hidden word becomes empty', () => {
  expect(normalizeHiddenWord('')).toBe('');
  expect(normalizeHiddenWord('   ')).toBe('');
});

test('a hidden word is kept to 50 characters', () => {
  expect(MAX_HIDDEN_WORD_LENGTH).toBe(50);
  expect(normalizeHiddenWord('a'.repeat(60))).toBe('a'.repeat(50));
  expect(normalizeHiddenWord(`  ${'a'.repeat(60)}  `)).toBe('a'.repeat(50));
  expect(normalizeHiddenWord('a'.repeat(50))).toBe('a'.repeat(50));
});

test('hidden words are listed alphabetically', () => {
  expect(sortHiddenWords(['weather', 'llama', 'openai'])).toEqual(['llama', 'openai', 'weather']);
  expect(sortHiddenWords([])).toEqual([]);
  expect(sortHiddenWords(['_'])).toEqual(['_']);
  const input = ['weather', 'llama'];
  expect(sortHiddenWords(input)).toEqual(['llama', 'weather']);
  expect(input).toEqual(['weather', 'llama']);
});
