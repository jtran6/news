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
import { groupHeadlinesByTopic } from '../shared/group-headlines.ts';
import { SOURCES } from '../shared/sources.ts';
import { formatSourceProblem, formatUpdatedAt } from '../shared/status.ts';
import { HiddenWords } from './hidden-words.tsx';
import { StoryItem } from './story-item.tsx';

export function NewsPage() {
  const [filters, setFilters] = useState<HeadlineFilters>(() => parseFilters(window.location.search));
  useWindowEvent('popstate', () => {
    setFilters(parseFilters(window.location.search));
  });
  const summary = useQuery(news.api.summary, {});
  // The view is only how the page is laid out, so it is not sent to the server.
  const headlines = useQuery(news.api.headlines, {
    topic: filters.topic,
    source: filters.source,
    search: filters.search,
    savedOnly: filters.savedOnly,
    hideRead: filters.hideRead,
  });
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

  const handleSetRead = (storyId: number, read: boolean) => {
    void setRead.run({ storyId, read });
  };

  const handleSetSaved = (storyId: number, saved: boolean) => {
    void setSaved.run({ storyId, saved });
  };

  const emptyMessage =
    headlines.status === 'ready' && headlines.data.headlines.length === 0 ? (
      searchWords(filters.search).length > 0 ? (
        <p>No headlines found for "{filters.search}".</p>
      ) : filters.savedOnly ? (
        <p>No saved stories match these filters.</p>
      ) : filters.hideRead ? (
        <p>No unread stories match these filters.</p>
      ) : (
        <p>No stories match these filters.</p>
      )
    ) : null;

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
        <button
          type="button"
          aria-pressed={filters.view === 'topics'}
          onClick={() => updateFilters({ ...filters, view: filters.view === 'topics' ? 'headlines' : 'topics' })}
        >
          By topic
        </button>
      </div>
      <HiddenWords />
      {setSaved.error && <p role="alert">{setSaved.error}</p>}
      {setRead.error && <p role="alert">{setRead.error}</p>}
      {headlines.status === 'error' && <p role="alert">{headlines.message}</p>}
      {headlines.status === 'ready' &&
        (filters.view === 'topics' ? (
          <>
            {emptyMessage}
            {groupHeadlinesByTopic(headlines.data.headlines).map((section) => (
              <section key={section.topic}>
                <h3>{section.topic}</h3>
                <ul aria-label={section.topic} className="stories">
                  {section.headlines.map((headline) => (
                    <StoryItem key={headline.id} headline={headline} now={now} onSetRead={handleSetRead} onSetSaved={handleSetSaved} />
                  ))}
                </ul>
              </section>
            ))}
          </>
        ) : (
          <>
            <h2>Headlines</h2>
            {emptyMessage}
            <ul aria-label="Headlines" className="stories">
              {headlines.data.headlines.map((headline) => (
                <StoryItem key={headline.id} headline={headline} now={now} onSetRead={handleSetRead} onSetSaved={handleSetSaved} />
              ))}
            </ul>
          </>
        ))}
    </>
  );
}
