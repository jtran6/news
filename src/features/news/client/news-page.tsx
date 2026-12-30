import { useState } from 'react';
import { useAction, useInterval, useQuery, useWindowEvent } from '../../../framework/client/hooks.ts';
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
import { formatSourceProblem, formatUpdatedAt } from '../shared/status.ts';

export function NewsPage() {
  const [filters, setFilters] = useState<HeadlineFilters>(() => parseFilters(window.location.search));
  useWindowEvent('popstate', () => {
    setFilters(parseFilters(window.location.search));
  });
  const summary = useQuery(news.api.summary, {});
  const headlines = useQuery(news.api.headlines, filters);
  const setSaved = useAction(news.api.setSaved);
  const setRead = useAction(news.api.setRead);
  const refreshAction = useAction(news.api.refresh);
  // New stories arrive in the background, so look again now and then.
  const poll = () => {
    summary.reload();
    headlines.reload();
  };
  useInterval(poll, 10_000);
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
        <>
          <p className="quiet">{summary.data.stories === 0 ? 'Collecting stories…' : `${summary.data.stories} stories from ${SOURCES.length} sources`}</p>
          <div className="bar">
            <p className="quiet">{formatUpdatedAt(summary.data.updatedAt, now)}</p>
            <button
              type="button"
              disabled={refreshAction.pending}
              onClick={() => {
                void refreshAction.run({});
              }}
            >
              {refreshAction.pending ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
          {refreshAction.error && <p role="alert">{refreshAction.error}</p>}
          {summary.data.problems.length > 0 && (
            <ul aria-label="Source problems" className="warning">
              {summary.data.problems.map((problem) => (
                <li key={problem.source} className="warning">
                  {formatSourceProblem(problem, now)}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <div className="bar">
        {TOPIC_FILTERS.map((topic) => (
          <button
            key={topic}
            type="button"
            aria-pressed={filters.topic === topic}
            onClick={() => updateFilters({ ...filters, topic, source: 'All' })}
          >
            {topic}
          </button>
        ))}
        <div className="field">
          <label htmlFor="news-source">Source</label>
          <select
            id="news-source"
            value={filters.source}
            onChange={(event) => updateFilters({ ...filters, source: parseSourceFilter(event.target.value) })}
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
            onChange={(event) => updateFilters({ ...filters, search: normalizeSearch(event.target.value) })}
          />
        </div>
        <button type="button" aria-pressed={filters.savedOnly} onClick={() => updateFilters({ ...filters, savedOnly: !filters.savedOnly })}>
          Saved only
        </button>
        <button type="button" aria-pressed={filters.hideRead} onClick={() => updateFilters({ ...filters, hideRead: !filters.hideRead })}>
          Hide read
        </button>
      </div>
      {setSaved.error && <p role="alert">{setSaved.error}</p>}
      {setRead.error && <p role="alert">{setRead.error}</p>}
      {headlines.status === 'error' && <p role="alert">{headlines.message}</p>}
      {headlines.status === 'ready' && (
        <>
          <h2>Headlines</h2>
          {headlines.data.headlines.length === 0 &&
            (searchWords(filters.search).length > 0 ? (
              <p>No headlines found for "{filters.search}".</p>
            ) : filters.savedOnly ? (
              <p>No saved stories match these filters.</p>
            ) : filters.hideRead ? (
              <p>No unread stories match these filters.</p>
            ) : (
              <p>No stories match these filters.</p>
            ))}
          <ul aria-label="Headlines" className="stories">
            {headlines.data.headlines.map((headline) => {
              const source = sourceById(headline.source);
              return (
                <li key={headline.id} className={headline.read ? 'read' : undefined}>
                  <a
                    href={headline.url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => {
                      if (!headline.read) {
                        void setRead.run({ storyId: headline.id, read: true });
                      }
                    }}
                  >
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
                  <div className="actions">
                    <button
                      type="button"
                      aria-label={`Read ${headline.title}`}
                      aria-pressed={headline.read}
                      onClick={() => {
                        void setRead.run({ storyId: headline.id, read: !headline.read });
                      }}
                    >
                      {headline.read ? 'Read' : 'Mark read'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Save ${headline.title}`}
                      aria-pressed={headline.saved}
                      onClick={() => {
                        void setSaved.run({ storyId: headline.id, saved: !headline.saved });
                      }}
                    >
                      {headline.saved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
