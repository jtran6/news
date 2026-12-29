import { useInterval, useQuery } from '../../../framework/client/hooks.ts';
import { news } from '../feature.ts';
import { formatAge } from '../shared/headlines.ts';
import { SOURCES, sourceById } from '../shared/sources.ts';

export function NewsPage() {
  const summary = useQuery(news.api.summary, {});
  const headlines = useQuery(news.api.headlines, {});
  // New stories arrive in the background, so look again now and then.
  const refresh = () => {
    summary.reload();
    headlines.reload();
  };
  useInterval(refresh, 10_000);
  const now = new Date();

  return (
    <>
      <h1>News</h1>
      {summary.status === 'loading' && <p className="quiet">Loading…</p>}
      {summary.status === 'error' && <p role="alert">{summary.message}</p>}
      {summary.status === 'ready' && (
        <p className="quiet">{summary.data.stories === 0 ? 'Collecting stories…' : `${summary.data.stories} stories from ${SOURCES.length} sources`}</p>
      )}
      {headlines.status === 'error' && <p role="alert">{headlines.message}</p>}
      {headlines.status === 'ready' && (
        <>
          <h2>Headlines</h2>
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
