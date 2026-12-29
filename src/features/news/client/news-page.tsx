import { useState } from 'react';
import { useInterval, useQuery, useWindowEvent } from '../../../framework/client/hooks.ts';
import { news } from '../feature.ts';
import {
  MAX_SEARCH_LENGTH,
  normalizeSearch,
  parseFilters,
  parseSourceFilter,
  searchWords,
  serializeFilters,
  sourcesForTopic,
  TOPIC_FILTERS,
  type HeadlineFilters,
} from '../shared/filters.ts';
import { formatAge } from '../shared/headlines.ts';
import { SOURCES, sourceById } from '../shared/sources.ts';

export function NewsPage() {
  const [filters, setFilters] = useState<HeadlineFilters>(() => parseFilters(window.location.search));
  useWindowEvent('popstate', () => {
    setFilters(parseFilters(window.location.search));
  });
  const summary = useQuery(news.api.summary, {});
  const headlines = useQuery(news.api.headlines, filters);
  // New stories arrive in the background, so look again now and then.
  const refresh = () => {
    summary.reload();
    headlines.reload();
  };
  useInterval(refresh, 10_000);
  const now = new Date();

  const updateFilters = (next: HeadlineFilters) => {
    setFilters(next);
    window.history.replaceState(null, '', `${window.location.pathname}${serializeFilters(next)}`);
  };

  return (
    <>
      <h1>News</h1>
      {summary.status === 'loading' && <p className="quiet">Loading…</p>}
      {summary.status === 'error' && <p role="alert">{summary.message}</p>}
      {summary.status === 'ready' && (
        <p className="quiet">{summary.data.stories === 0 ? 'Collecting stories…' : `${summary.data.stories} stories from ${SOURCES.length} sources`}</p>
      )}
      <div className="bar">
        {TOPIC_FILTERS.map((topic) => (
          <button
            key={topic}
            type="button"
            aria-pressed={filters.topic === topic}
            onClick={() => updateFilters({ topic, source: 'All', search: filters.search })}
          >
            {topic}
          </button>
        ))}
        <div className="field">
          <label htmlFor="news-source">Source</label>
          <select
            id="news-source"
            value={filters.source}
            onChange={(event) =>
              updateFilters({ topic: filters.topic, source: parseSourceFilter(event.target.value), search: filters.search })
            }
          >
            <option value="All">All sources</option>
            {sourcesForTopic(filters.topic).map((source) => (
              <option key={source.id} value={source.id}>
                {source.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="news-search">Search</label>
          <input
            id="news-search"
            type="text"
            value={filters.search}
            maxLength={MAX_SEARCH_LENGTH}
            onChange={(event) =>
              updateFilters({ topic: filters.topic, source: filters.source, search: normalizeSearch(event.target.value) })
            }
          />
        </div>
      </div>
      {headlines.status === 'error' && <p role="alert">{headlines.message}</p>}
      {headlines.status === 'ready' && (
        <>
          <h2>Headlines</h2>
          {headlines.data.headlines.length === 0 &&
            (searchWords(filters.search).length > 0 ? (
              <p>No headlines found for "{filters.search}".</p>
            ) : (
              <p>No stories match these filters.</p>
            ))}
          <ul aria-label="Headlines" className="stories">
            {headlines.data.headlines.map((headline) => {
              const source = sourceById(headline.source);
              return (
                <li key={headline.url}>
                  <a href={headline.url} target="_blank" rel="noreferrer">
                    {headline.title}
                  </a>
                  <p className="meta">
                    <span>{source?.name ?? headline.source}</span>
                    {source && (
                      <span className="tag" data-topic={source.topic}>
                        {source.topic}
                      </span>
                    )}
                    <span>{formatAge(new Date(headline.publishedAt), now)}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
