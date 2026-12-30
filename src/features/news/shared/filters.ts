import { SOURCES, TOPICS, type Source, type SourceId, type Topic } from './sources.ts';

export type TopicFilter = 'All' | Topic;
export type SourceFilter = 'All' | SourceId;
export type NewsView = 'headlines' | 'topics';

export type HeadlineFilters = { topic: TopicFilter; source: SourceFilter; search: string; savedOnly: boolean; hideRead: boolean; view: NewsView };

export const MAX_SEARCH_LENGTH = 100;

/** Keeps at most `MAX_SEARCH_LENGTH` characters, as the search box does. */
export function normalizeSearch(value: string): string {
  return value.slice(0, MAX_SEARCH_LENGTH);
}

/** The words to look for: split on whitespace, with empty pieces dropped. Empty or whitespace-only search has no words. */
export function searchWords(search: string): string[] {
  return search.split(/\s+/).filter((word) => word !== '');
}

/**
 * A SQL LIKE pattern matching `word` anywhere in a headline, case-insensitively when compared
 * against `lower(title)`. The escape character is `!`, so `!`, `%` and `_` in the word match only
 * themselves.
 */
export function searchLikePattern(word: string): string {
  return `%${word.toLowerCase().replace(/([!%_])/g, '!$1')}%`;
}

export const TOPIC_FILTERS: readonly TopicFilter[] = ['All', ...TOPICS];

function findTopicFilter(value: string): TopicFilter | undefined {
  for (const topic of TOPIC_FILTERS) {
    if (topic === value) return topic;
  }
  return undefined;
}

function findSourceFilter(value: string): SourceFilter | undefined {
  if (value === 'All') return 'All';
  for (const source of SOURCES) {
    if (source.id === value) return source.id;
  }
  return undefined;
}

/** Unknown topics and sources count as "All" and "All sources". A known source from another topic is kept, so it matches nothing. An unknown view counts as the headlines view. */
export function normalizeFilters(
  topic: string,
  source: string,
  search = '',
  savedOnly = false,
  hideRead = false,
  view = 'headlines',
): HeadlineFilters {
  return {
    topic: findTopicFilter(topic) ?? 'All',
    source: findSourceFilter(source) ?? 'All',
    search: normalizeSearch(search),
    savedOnly,
    hideRead,
    view: view === 'topics' ? 'topics' : 'headlines',
  };
}

function parseFlag(value: string | null): boolean {
  return value === 'true' || value === '1';
}

/** Reads the topic, source, search, saved-only, hide-read and view choices from a page address. Missing or unknown values count as "All" and "All sources", and saved-only and hide-read count as off. A missing or unknown view counts as the headlines view. */
export function parseFilters(search: string): HeadlineFilters {
  const params = new URLSearchParams(search);
  return normalizeFilters(
    params.get('topic') ?? '',
    params.get('source') ?? '',
    params.get('search') ?? '',
    parseFlag(params.get('savedOnly')),
    parseFlag(params.get('hideRead')),
    params.get('view') ?? '',
  );
}

/** A select value is a source id or "All"; anything else counts as "All sources". */
export function parseSourceFilter(value: string): SourceFilter {
  return findSourceFilter(value) ?? 'All';
}

/** Writes the filters into a page address, topic first, then source, then search, then saved-only, then hide-read, then view. Empty or whitespace-only search is left out, saved-only and hide-read are left out when they are off, and the view is left out when it is the headlines view. */
export function serializeFilters(filters: HeadlineFilters): string {
  const params = new URLSearchParams();
  params.set('topic', filters.topic);
  params.set('source', filters.source);
  if (filters.search.trim() !== '') params.set('search', filters.search);
  if (filters.savedOnly) params.set('savedOnly', 'true');
  if (filters.hideRead) params.set('hideRead', 'true');
  if (filters.view === 'topics') params.set('view', 'topics');
  return `?${params.toString()}`;
}

/** The sources for a topic, by name. "All" has every source. */
export function sourcesForTopic(topic: TopicFilter): Source[] {
  const sources = topic === 'All' ? [...SOURCES] : SOURCES.filter((source) => source.topic === topic);
  return sources.sort((a, b) => a.name.localeCompare(b.name));
}

/** The stored source ids that match both choices. A source from another topic matches nothing. */
export function matchingSourceIds(filters: HeadlineFilters): SourceId[] {
  const ids = sourcesForTopic(filters.topic).map((source) => source.id);
  if (filters.source === 'All') return ids;
  return ids.includes(filters.source) ? [filters.source] : [];
}
