import { TOPICS, sourceById, type Topic } from './sources.ts';

export type TopicSection<T> = { topic: Topic; headlines: T[] };

/**
 * Groups headlines by the topic of their source, in TOPICS order.
 * The order of headlines inside each section is the order they were given,
 * so a newest-first list stays newest-first in every section.
 * Topics without stories are left out, as are stories from unknown sources.
 */
export function groupHeadlinesByTopic<T extends { source: string }>(headlines: readonly T[]): TopicSection<T>[] {
  const sections: TopicSection<T>[] = [];
  for (const topic of TOPICS) {
    const inTopic = headlines.filter((headline) => sourceById(headline.source)?.topic === topic);
    if (inTopic.length > 0) sections.push({ topic, headlines: inTopic });
  }
  return sections;
}
