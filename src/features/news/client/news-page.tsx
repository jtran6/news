import { useInterval, useQuery } from '../../../framework/client/hooks.ts';
import { news } from '../feature.ts';
import { SOURCES } from '../shared/sources.ts';

export function NewsPage() {
  const summary = useQuery(news.api.summary, {});
  // New stories arrive in the background, so look again now and then.
  useInterval(summary.reload, 10_000);

  return (
    <>
      <h1>News</h1>
      {summary.status === 'loading' && <p className="quiet">Loading…</p>}
      {summary.status === 'error' && <p role="alert">{summary.message}</p>}
      {summary.status === 'ready' && (
        <p className="quiet">{summary.data.stories === 0 ? 'Collecting stories…' : `${summary.data.stories} stories from ${SOURCES.length} sources`}</p>
      )}
    </>
  );
}
