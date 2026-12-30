import { formatAge } from '../shared/headlines.ts';
import { sourceById } from '../shared/sources.ts';

export type StoryItemData = {
  id: number;
  source: string;
  title: string;
  url: string;
  publishedAt: string;
  summary: string | null;
  saved: boolean;
  read: boolean;
};

export function StoryItem({
  headline,
  now,
  onSetRead,
  onSetSaved,
}: {
  headline: StoryItemData;
  now: Date;
  onSetRead: (storyId: number, read: boolean) => void;
  onSetSaved: (storyId: number, saved: boolean) => void;
}) {
  const source = sourceById(headline.source);
  return (
    <li className={headline.read ? 'read' : undefined}>
      <a
        href={headline.url}
        target="_blank"
        rel="noreferrer"
        onClick={() => {
          if (!headline.read) {
            onSetRead(headline.id, true);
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
      {headline.summary !== null && <p className="quiet">{headline.summary}</p>}
      <div className="actions">
        <button
          type="button"
          aria-label={`Read ${headline.title}`}
          aria-pressed={headline.read}
          onClick={() => {
            onSetRead(headline.id, !headline.read);
          }}
        >
          {headline.read ? 'Read' : 'Mark read'}
        </button>
        <button
          type="button"
          aria-label={`Save ${headline.title}`}
          aria-pressed={headline.saved}
          onClick={() => {
            onSetSaved(headline.id, !headline.saved);
          }}
        >
          {headline.saved ? 'Saved' : 'Save'}
        </button>
      </div>
    </li>
  );
}
