import { expect, test } from 'vitest';
import {
  matchingSourceIds,
  MAX_SEARCH_LENGTH,
  normalizeFilters,
  normalizeSearch,
  parseFilters,
  parseSourceFilter,
  searchLikePattern,
  searchWords,
  serializeFilters,
  sourcesForTopic,
} from '../shared/filters.ts';

test('missing filters count as All and All sources', () => {
  expect(parseFilters('')).toEqual({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false });
  expect(parseFilters('?topic=Labs')).toEqual({ topic: 'Labs', source: 'All', search: '', savedOnly: false, hideRead: false });
  expect(parseFilters('?source=openai')).toEqual({ topic: 'All', source: 'openai', search: '', savedOnly: false, hideRead: false });
});

test('unknown topics and sources count as All and All sources', () => {
  expect(parseFilters('?topic=No%20such%20value&source=No%20such%20value')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
  });
  expect(normalizeFilters('labs', 'OpenAI')).toEqual({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false });
  expect(parseSourceFilter('No such value')).toBe('All');
  expect(parseSourceFilter('All')).toBe('All');
  expect(parseSourceFilter('vllm')).toBe('vllm');
});

test('a known source from another topic is kept so it matches nothing', () => {
  expect(parseFilters('?topic=Labs&source=vllm')).toEqual({
    topic: 'Labs',
    source: 'vllm',
    search: '',
    savedOnly: false,
    hideRead: false,
  });
  expect(matchingSourceIds({ topic: 'Labs', source: 'vllm', search: '', savedOnly: false, hideRead: false })).toEqual([]);
  expect(matchingSourceIds({ topic: 'Labs', source: 'openai', search: '', savedOnly: false, hideRead: false })).toEqual(['openai']);
});

test('sources for a topic are listed by name', () => {
  expect(sourcesForTopic('All')).toHaveLength(23);
  expect(sourcesForTopic('Labs').map(({ name }) => name)).toEqual(['Google DeepMind', 'Google Research', 'Hugging Face', 'OpenAI']);
  expect(sourcesForTopic('Tools').map(({ name }) => name)).toEqual(['Amp', 'Antigravity', 'AWS DevOps', 'AWS Machine Learning', 'Claude Code', 'Cursor', 'Grok Build', 'Kiro', 'Kiro blog', 'llama.cpp', 'MLX', 'OpenCode', 'Qwen Code', 'vLLM']);
  expect(sourcesForTopic('Community').map(({ name }) => name)).toEqual(['Hacker News', 'Latent Space', 'Simon Willison']);
  expect(sourcesForTopic('Papers').map(({ name }) => name)).toEqual(['arXiv cs.AI', 'arXiv cs.CL']);
});

test('matching source ids follow both choices', () => {
  expect(matchingSourceIds({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false })).toHaveLength(23);
  expect(matchingSourceIds({ topic: 'Tools', source: 'All', search: '', savedOnly: false, hideRead: false }).sort()).toEqual([
    'amp',
    'antigravity',
    'aws-devops',
    'aws-ml',
    'claude-code',
    'cursor',
    'grok-build',
    'kiro',
    'kiro-blog',
    'llama-cpp',
    'mlx',
    'opencode',
    'qwen-code',
    'vllm',
  ]);
  expect(matchingSourceIds({ topic: 'All', source: 'arxiv-ai', search: '', savedOnly: false, hideRead: false })).toEqual(['arxiv-ai']);
  expect(matchingSourceIds({ topic: 'Papers', source: 'arxiv-ai', search: '', savedOnly: false, hideRead: false })).toEqual(['arxiv-ai']);
});

test('filters round trip through the address, topic first', () => {
  const filters = { topic: 'Papers' as const, source: 'arxiv-ai' as const, search: '', savedOnly: false, hideRead: false };
  expect(serializeFilters(filters)).toBe('?topic=Papers&source=arxiv-ai');
  expect(parseFilters(serializeFilters(filters))).toEqual(filters);
  expect(parseFilters(serializeFilters({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false }))).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
  });
});

test('search round trips through the address after topic and source', () => {
  const filters = { topic: 'Labs' as const, source: 'openai' as const, search: 'open lab', savedOnly: false, hideRead: false };
  expect(serializeFilters(filters)).toBe('?topic=Labs&source=openai&search=open+lab');
  expect(parseFilters(serializeFilters(filters))).toEqual(filters);
  expect(parseFilters('?topic=Labs&source=openai&search=open')).toEqual({
    topic: 'Labs',
    source: 'openai',
    search: 'open',
    savedOnly: false,
    hideRead: false,
  });
});

test('empty and whitespace-only search is left out of the address', () => {
  expect(serializeFilters({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false })).toBe('?topic=All&source=All');
  expect(serializeFilters({ topic: 'All', source: 'All', search: '   ', savedOnly: false, hideRead: false })).toBe('?topic=All&source=All');
});

test('saved-only round trips through the address and is off for unknown values', () => {
  const filters = { topic: 'Tools' as const, source: 'All' as const, search: 'prompt', savedOnly: true, hideRead: false };
  expect(serializeFilters(filters)).toBe('?topic=Tools&source=All&search=prompt&savedOnly=true');
  expect(parseFilters(serializeFilters(filters))).toEqual(filters);
  expect(parseFilters('?savedOnly=true')).toEqual({ topic: 'All', source: 'All', search: '', savedOnly: true, hideRead: false });
  expect(parseFilters('?savedOnly=1')).toEqual({ topic: 'All', source: 'All', search: '', savedOnly: true, hideRead: false });
  expect(parseFilters('?savedOnly=false')).toEqual({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false });
  expect(parseFilters('?savedOnly=No%20such%20value')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
  });
  expect(normalizeFilters('All', 'All', '', true)).toEqual({ topic: 'All', source: 'All', search: '', savedOnly: true, hideRead: false });
  expect(serializeFilters({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false })).toBe('?topic=All&source=All');
});

test('hide-read round trips through the address after saved-only and is off for unknown values', () => {
  const filters = { topic: 'Tools' as const, source: 'All' as const, search: 'prompt', savedOnly: true, hideRead: true };
  expect(serializeFilters(filters)).toBe('?topic=Tools&source=All&search=prompt&savedOnly=true&hideRead=true');
  expect(parseFilters(serializeFilters(filters))).toEqual(filters);
  expect(parseFilters('?hideRead=true')).toEqual({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: true });
  expect(parseFilters('?hideRead=1')).toEqual({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: true });
  expect(parseFilters('?hideRead=false')).toEqual({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false });
  expect(parseFilters('?hideRead=No%20such%20value')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
  });
  expect(normalizeFilters('All', 'All', '', true, true)).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: true,
    hideRead: true,
  });
  expect(normalizeFilters('All', 'All', '', false, true)).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: true,
  });
  expect(serializeFilters({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: true })).toBe(
    '?topic=All&source=All&hideRead=true',
  );
  expect(serializeFilters({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false })).toBe('?topic=All&source=All');
});

test('search is kept to 100 characters', () => {
  expect(MAX_SEARCH_LENGTH).toBe(100);
  expect(normalizeSearch('a'.repeat(120))).toBe('a'.repeat(100));
  expect(normalizeSearch('short')).toBe('short');
  expect(parseFilters(`?search=${'a'.repeat(120)}`).search).toBe('a'.repeat(100));
});

test('search words split on whitespace and drop empties', () => {
  expect(searchWords('')).toEqual([]);
  expect(searchWords('   ')).toEqual([]);
  expect(searchWords('infer')).toEqual(['infer']);
  expect(searchWords('caches  smaller\tprompt')).toEqual(['caches', 'smaller', 'prompt']);
});

test('search LIKE patterns match anywhere, case-insensitively, with % _ and ! literal', () => {
  expect(searchLikePattern('INFER')).toBe('%infer%');
  expect(searchLikePattern('%')).toBe('%!%%');
  expect(searchLikePattern('_')).toBe('%!_%');
  expect(searchLikePattern('100%')).toBe('%100!%%');
  expect(searchLikePattern('under_score')).toBe('%under!_score%');
  expect(searchLikePattern('a!b')).toBe('%a!!b%');
});
