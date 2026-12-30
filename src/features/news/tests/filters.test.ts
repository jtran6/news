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
  titleMatchesSearch,
} from '../shared/filters.ts';

test('missing filters count as All and All sources', () => {
  expect(parseFilters('')).toEqual({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false, view: 'headlines' });
  expect(parseFilters('?topic=Labs')).toEqual({ topic: 'Labs', source: 'All', search: '', savedOnly: false, hideRead: false, view: 'headlines' });
  expect(parseFilters('?source=openai')).toEqual({
    topic: 'All',
    source: 'openai',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
});

test('unknown topics and sources count as All and All sources', () => {
  expect(parseFilters('?topic=No%20such%20value&source=No%20such%20value')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
  expect(normalizeFilters('labs', 'OpenAI')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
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
    view: 'headlines',
  });
  expect(matchingSourceIds({ topic: 'Labs', source: 'vllm', search: '', savedOnly: false, hideRead: false, view: 'headlines' })).toEqual([]);
  expect(matchingSourceIds({ topic: 'Labs', source: 'openai', search: '', savedOnly: false, hideRead: false, view: 'headlines' })).toEqual([
    'openai',
  ]);
});

test('sources for a topic are listed by name', () => {
  expect(sourcesForTopic('All')).toHaveLength(23);
  expect(sourcesForTopic('Labs').map(({ name }) => name)).toEqual(['Google DeepMind', 'Google Research', 'Hugging Face', 'OpenAI']);
  expect(sourcesForTopic('Tools').map(({ name }) => name)).toEqual([
    'Amp',
    'Antigravity',
    'AWS DevOps',
    'AWS Machine Learning',
    'Claude Code',
    'Cursor',
    'Grok Build',
    'Kiro',
    'Kiro blog',
    'llama.cpp',
    'MLX',
    'OpenCode',
    'Qwen Code',
    'vLLM',
  ]);
  expect(sourcesForTopic('Community').map(({ name }) => name)).toEqual(['Hacker News', 'Latent Space', 'Simon Willison']);
  expect(sourcesForTopic('Papers').map(({ name }) => name)).toEqual(['arXiv cs.AI', 'arXiv cs.CL']);
});

test('matching source ids follow both choices', () => {
  expect(matchingSourceIds({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false, view: 'headlines' })).toHaveLength(23);
  expect(matchingSourceIds({ topic: 'Tools', source: 'All', search: '', savedOnly: false, hideRead: false, view: 'headlines' }).sort()).toEqual([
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
  expect(matchingSourceIds({ topic: 'All', source: 'arxiv-ai', search: '', savedOnly: false, hideRead: false, view: 'headlines' })).toEqual([
    'arxiv-ai',
  ]);
  expect(matchingSourceIds({ topic: 'Papers', source: 'arxiv-ai', search: '', savedOnly: false, hideRead: false, view: 'headlines' })).toEqual([
    'arxiv-ai',
  ]);
});

test('filters round trip through the address, topic first', () => {
  const filters = {
    topic: 'Papers' as const,
    source: 'arxiv-ai' as const,
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines' as const,
  };
  expect(serializeFilters(filters)).toBe('?topic=Papers&source=arxiv-ai');
  expect(parseFilters(serializeFilters(filters))).toEqual(filters);
  expect(parseFilters(serializeFilters({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false, view: 'headlines' }))).toEqual(
    {
      topic: 'All',
      source: 'All',
      search: '',
      savedOnly: false,
      hideRead: false,
      view: 'headlines',
    },
  );
});

test('search round trips through the address after topic and source', () => {
  const filters = {
    topic: 'Labs' as const,
    source: 'openai' as const,
    search: 'open lab',
    savedOnly: false,
    hideRead: false,
    view: 'headlines' as const,
  };
  expect(serializeFilters(filters)).toBe('?topic=Labs&source=openai&search=open+lab');
  expect(parseFilters(serializeFilters(filters))).toEqual(filters);
  expect(parseFilters('?topic=Labs&source=openai&search=open')).toEqual({
    topic: 'Labs',
    source: 'openai',
    search: 'open',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
});

test('empty and whitespace-only search is left out of the address', () => {
  expect(serializeFilters({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false, view: 'headlines' })).toBe(
    '?topic=All&source=All',
  );
  expect(serializeFilters({ topic: 'All', source: 'All', search: '   ', savedOnly: false, hideRead: false, view: 'headlines' })).toBe(
    '?topic=All&source=All',
  );
});

test('saved-only round trips through the address and is off for unknown values', () => {
  const filters = {
    topic: 'Tools' as const,
    source: 'All' as const,
    search: 'prompt',
    savedOnly: true,
    hideRead: false,
    view: 'headlines' as const,
  };
  expect(serializeFilters(filters)).toBe('?topic=Tools&source=All&search=prompt&savedOnly=true');
  expect(parseFilters(serializeFilters(filters))).toEqual(filters);
  expect(parseFilters('?savedOnly=true')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: true,
    hideRead: false,
    view: 'headlines',
  });
  expect(parseFilters('?savedOnly=1')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: true,
    hideRead: false,
    view: 'headlines',
  });
  expect(parseFilters('?savedOnly=false')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
  expect(parseFilters('?savedOnly=No%20such%20value')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
  expect(normalizeFilters('All', 'All', '', true)).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: true,
    hideRead: false,
    view: 'headlines',
  });
  expect(serializeFilters({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false, view: 'headlines' })).toBe(
    '?topic=All&source=All',
  );
});

test('hide-read round trips through the address after saved-only and is off for unknown values', () => {
  const filters = {
    topic: 'Tools' as const,
    source: 'All' as const,
    search: 'prompt',
    savedOnly: true,
    hideRead: true,
    view: 'headlines' as const,
  };
  expect(serializeFilters(filters)).toBe('?topic=Tools&source=All&search=prompt&savedOnly=true&hideRead=true');
  expect(parseFilters(serializeFilters(filters))).toEqual(filters);
  expect(parseFilters('?hideRead=true')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: true,
    view: 'headlines',
  });
  expect(parseFilters('?hideRead=1')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: true,
    view: 'headlines',
  });
  expect(parseFilters('?hideRead=false')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
  expect(parseFilters('?hideRead=No%20such%20value')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
  expect(normalizeFilters('All', 'All', '', true, true)).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: true,
    hideRead: true,
    view: 'headlines',
  });
  expect(normalizeFilters('All', 'All', '', false, true)).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: true,
    view: 'headlines',
  });
  expect(serializeFilters({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: true, view: 'headlines' })).toBe(
    '?topic=All&source=All&hideRead=true',
  );
  expect(serializeFilters({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false, view: 'headlines' })).toBe(
    '?topic=All&source=All',
  );
});

test('topics view round trips through the address after hide-read and is off for unknown values', () => {
  const filters = {
    topic: 'All' as const,
    source: 'All' as const,
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'topics' as const,
  };
  expect(serializeFilters(filters)).toBe('?topic=All&source=All&view=topics');
  expect(parseFilters(serializeFilters(filters))).toEqual(filters);
  expect(parseFilters('?view=topics')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'topics',
  });
  expect(parseFilters('?view=headlines')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
  expect(parseFilters('?view=No%20such%20value')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
  expect(parseFilters('?view=true')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
  expect(normalizeFilters('All', 'All', '', false, false, 'topics')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'topics',
  });
  expect(normalizeFilters('All', 'All', '', false, false, 'unknown')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
  expect(normalizeFilters('All', 'All')).toEqual({
    topic: 'All',
    source: 'All',
    search: '',
    savedOnly: false,
    hideRead: false,
    view: 'headlines',
  });
  expect(serializeFilters({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: true, view: 'topics' })).toBe(
    '?topic=All&source=All&hideRead=true&view=topics',
  );
  expect(serializeFilters({ topic: 'All', source: 'All', search: '', savedOnly: false, hideRead: false, view: 'headlines' })).toBe(
    '?topic=All&source=All',
  );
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

test('a search word matches a whole word, a camelCase part, or the start of a longer word', () => {
  expect(titleMatchesSearch('Faster inference with smaller caches', ['infer'])).toBe(true);
  expect(titleMatchesSearch('Faster inference with smaller caches', ['INFER'])).toBe(true);
  expect(titleMatchesSearch('OpenAI opens a new lab', ['open'])).toBe(true);
  expect(titleMatchesSearch('Open datasets for robots', ['open'])).toBe(true);
  expect(titleMatchesSearch('OpenAI opens a new lab', ['lab'])).toBe(true);
  expect(titleMatchesSearch('llama.cpp b9000', ['llama'])).toBe(true);
  expect(titleMatchesSearch('Faster inference with smaller caches', ['caches', 'smaller'])).toBe(true);
  expect(titleMatchesSearch('Faster inference with smaller caches', ['infer', 'prompt'])).toBe(false);
  expect(titleMatchesSearch('Notes on prompt caching', [])).toBe(true);
});

test('a search word only one or two letters short of a longer word does not match it', () => {
  expect(titleMatchesSearch('Faster inference with smaller caches', ['small'])).toBe(false);
  expect(titleMatchesSearch('Small models are great', ['small'])).toBe(true);
  expect(titleMatchesSearch('Faster inference with smaller caches', ['small', 'lab'])).toBe(false);
});

test('search words with punctuation match literally, anywhere', () => {
  expect(titleMatchesSearch('100% accurate forecast', ['%'])).toBe(true);
  expect(titleMatchesSearch('1000 accurate forecast', ['%'])).toBe(false);
  expect(titleMatchesSearch('under_score release', ['_'])).toBe(true);
  expect(titleMatchesSearch('underXscore release', ['_'])).toBe(false);
  expect(titleMatchesSearch('100% accurate forecast', ['100%', 'accurate'])).toBe(true);
});
