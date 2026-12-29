import { expect, test } from 'vitest';
import { matchingSourceIds, normalizeFilters, parseFilters, parseSourceFilter, serializeFilters, sourcesForTopic } from '../shared/filters.ts';

test('missing filters count as All and All sources', () => {
  expect(parseFilters('')).toEqual({ topic: 'All', source: 'All' });
  expect(parseFilters('?topic=Labs')).toEqual({ topic: 'Labs', source: 'All' });
  expect(parseFilters('?source=openai')).toEqual({ topic: 'All', source: 'openai' });
});

test('unknown topics and sources count as All and All sources', () => {
  expect(parseFilters('?topic=No%20such%20value&source=No%20such%20value')).toEqual({ topic: 'All', source: 'All' });
  expect(normalizeFilters('labs', 'OpenAI')).toEqual({ topic: 'All', source: 'All' });
  expect(parseSourceFilter('No such value')).toBe('All');
  expect(parseSourceFilter('All')).toBe('All');
  expect(parseSourceFilter('vllm')).toBe('vllm');
});

test('a known source from another topic is kept so it matches nothing', () => {
  expect(parseFilters('?topic=Labs&source=vllm')).toEqual({ topic: 'Labs', source: 'vllm' });
  expect(matchingSourceIds({ topic: 'Labs', source: 'vllm' })).toEqual([]);
  expect(matchingSourceIds({ topic: 'Labs', source: 'openai' })).toEqual(['openai']);
});

test('sources for a topic are listed by name', () => {
  expect(sourcesForTopic('All')).toHaveLength(12);
  expect(sourcesForTopic('Labs').map(({ name }) => name)).toEqual(['Google DeepMind', 'Google Research', 'Hugging Face', 'OpenAI']);
  expect(sourcesForTopic('Tools').map(({ name }) => name)).toEqual(['llama.cpp', 'MLX', 'vLLM']);
  expect(sourcesForTopic('Community').map(({ name }) => name)).toEqual(['Hacker News', 'Latent Space', 'Simon Willison']);
  expect(sourcesForTopic('Papers').map(({ name }) => name)).toEqual(['arXiv cs.AI', 'arXiv cs.CL']);
});

test('matching source ids follow both choices', () => {
  expect(matchingSourceIds({ topic: 'All', source: 'All' })).toHaveLength(12);
  expect(matchingSourceIds({ topic: 'Tools', source: 'All' }).sort()).toEqual(['llama-cpp', 'mlx', 'vllm']);
  expect(matchingSourceIds({ topic: 'All', source: 'arxiv-ai' })).toEqual(['arxiv-ai']);
  expect(matchingSourceIds({ topic: 'Papers', source: 'arxiv-ai' })).toEqual(['arxiv-ai']);
});

test('filters round trip through the address, topic first', () => {
  const filters = { topic: 'Papers' as const, source: 'arxiv-ai' as const };
  expect(serializeFilters(filters)).toBe('?topic=Papers&source=arxiv-ai');
  expect(parseFilters(serializeFilters(filters))).toEqual(filters);
  expect(parseFilters(serializeFilters({ topic: 'All', source: 'All' }))).toEqual({ topic: 'All', source: 'All' });
});
