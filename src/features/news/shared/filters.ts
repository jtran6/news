import { SOURCES, TOPICS, type Source, type SourceId, type Topic } from './sources.ts';

export type TopicFilter = 'All' | Topic;
export type SourceFilter = 'All' | SourceId;

export type HeadlineFilters = { topic: TopicFilter; source: SourceFilter };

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

/** Unknown topics and sources count as "All" and "All sources". A known source from another topic is kept, so it matches nothing. */
export function normalizeFilters(topic: string, source: string): HeadlineFilters {
  return {
    topic: findTopicFilter(topic) ?? 'All',
    source: findSourceFilter(source) ?? 'All',
  };
}

/** Reads the topic and source from a page address. Missing or unknown values count as "All" and "All sources". */
export function parseFilters(search: string): HeadlineFilters {
  const params = new URLSearchParams(search);
  return normalizeFilters(params.get('topic') ?? '', params.get('source') ?? '');
}

/** A select value is a source id or "All"; anything else counts as "All sources". */
export function parseSourceFilter(value: string): SourceFilter {
  return findSourceFilter(value) ?? 'All';
}

/** Writes the filters into a page address, topic first, then source. */
export function serializeFilters(filters: HeadlineFilters): string {
  const params = new URLSearchParams();
  params.set('topic', filters.topic);
  params.set('source', filters.source);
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
