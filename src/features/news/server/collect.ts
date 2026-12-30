import { z } from 'zod';
import type { Db } from '../../../framework/server/db.ts';
import { cleanTitle, type Entry, FeedError, fetchText, parseFeed, webLink } from '../../../framework/server/feeds.ts';
import { AWS_WORDS, HACKER_NEWS_WORDS, matcher, PAPER_WORDS } from '../shared/keywords.ts';
import { type Source, type SourceId, SOURCES } from '../shared/sources.ts';
import { makeSummary } from '../shared/summary.ts';
import { addressOf } from './addresses.ts';

const MAX_AGE = 30 * 86_400_000;
/** These publish a build most days or more often, so only the newest is worth showing. */
const NEWEST_ONLY: ReadonlySet<SourceId> = new Set<SourceId>(['llama-cpp', 'claude-code']);
/** Their titles are often only a version number or the part that changed. */
const NAME_FIRST: ReadonlySet<SourceId> = new Set<SourceId>(['vllm', 'llama-cpp', 'mlx', 'claude-code', 'qwen-code', 'kiro']);
/** Qwen Code also lists nightly builds, previews and its SDK. */
const QWEN_RELEASE = /^Release v\d+\.\d+\.\d+$/;
const AWS: ReadonlySet<SourceId> = new Set<SourceId>(['aws-ml', 'aws-devops']);
const aboutAi = matcher(HACKER_NEWS_WORDS);
const aboutAgents = matcher(AWS_WORDS);
const usefulPaper = matcher(PAPER_WORDS);

const hackerNews = z.object({
  hits: z.array(z.object({ objectID: z.string(), title: z.string(), url: z.string().nullish(), created_at: z.string() })),
});

function parseHackerNews(text: string): Entry[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new FeedError('Sent something that is not a feed');
  }
  const parsed = hackerNews.safeParse(data);
  if (!parsed.success) throw new FeedError('Sent something that is not a feed');
  return parsed.data.hits.flatMap((hit) => {
    const title = cleanTitle(hit.title);
    // A question to the community has no link of its own, so use its discussion.
    const url = webLink(hit.url ?? '') ?? webLink(`https://news.ycombinator.com/item?id=${encodeURIComponent(hit.objectID)}`);
    if (title === '' || url === null) return [];
    const date = new Date(hit.created_at);
    return [{ title, url, publishedAt: Number.isNaN(date.getTime()) ? null : date, announceType: null, description: null }];
  });
}

type Found = { title: string; url: string; publishedAt: Date; summary: string | null };

/** What to keep from one source, ready to store. */
export function readSource(source: Source, text: string, now: Date): Found[] {
  let entries = source.id === 'hacker-news' ? parseHackerNews(text) : parseFeed(text);
  if (source.id === 'hacker-news') entries = entries.filter(({ title }) => aboutAi(title));
  if (source.id === 'qwen-code') entries = entries.filter(({ title }) => QWEN_RELEASE.test(title));
  if (AWS.has(source.id)) entries = entries.filter(({ title }) => aboutAgents(title));
  // arXiv lists new versions of old papers again; those aren't news.
  if (source.topic === 'Papers') entries = entries.filter(({ title, announceType }) => !announceType?.startsWith('replace') && usefulPaper(title));
  const seen = new Set<string>();
  const found = entries
    .map(({ title, url, publishedAt, description }) => ({
      title: NAME_FIRST.has(source.id) && !title.toLowerCase().startsWith(source.name.toLowerCase()) ? `${source.name} ${title}` : title,
      url,
      publishedAt: publishedAt === null || publishedAt > now ? now : publishedAt,
      summary: makeSummary(description),
    }))
    .filter(({ publishedAt }) => now.getTime() - publishedAt.getTime() <= MAX_AGE)
    .filter(({ title, publishedAt }) => {
      const key = `${publishedAt.toISOString()} ${title}`;
      return !seen.has(key) && seen.add(key);
    });
  if (!NEWEST_ONLY.has(source.id)) return found;
  return found.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime()).slice(0, 1);
}

async function store(source: Source, found: Found[], db: Db): Promise<void> {
  // The same title and time at a new address is a story that moved, so follow it. A title alone can be used again.
  for (const { title, url, publishedAt } of found) {
    await db.run(
      `update stories set url = $2
       where source = $1 and title = $3 and published_at = $4
         and not exists (select from stories as other where other.url = $2)`,
      [source.id, url, title, publishedAt.toISOString()],
    );
  }
  for (const { title, url, publishedAt, summary } of found) {
    await db.run(
      `insert into stories (source, title, url, published_at, summary) values ($1, $2, $3, $4, $5) on conflict (url) do nothing`,
      [source.id, title, url, publishedAt.toISOString(), summary],
    );
  }
  // A story already stored without a summary gains one when its feed now has a description, but a stored summary is kept.
  for (const { url, summary } of found) {
    if (summary !== null) {
      await db.run(`update stories set summary = $2 where url = $1 and summary is null`, [url, summary]);
    }
  }
  if (NEWEST_ONLY.has(source.id) && found.length > 0) {
    // A saved story is never deleted, even when a newer build arrives.
    await db.run(
      `delete from stories where source = $1 and url <> all($2::text[])
         and not exists (select from saved_stories where saved_stories.story_id = stories.id)`,
      [source.id, found.map(({ url }) => url)],
    );
  }
}

async function collectSource(source: Source, db: Db): Promise<void> {
  let error: string | null = null;
  try {
    await store(source, readSource(source, await fetchText(addressOf(source.id)), new Date()), db);
  } catch (caught) {
    if (!(caught instanceof FeedError)) console.error(caught);
    error = caught instanceof FeedError ? caught.message : 'Something went wrong while saving its stories';
  }
  // updated_at keeps the last time that worked, so the page can say how old the stories are.
  await db.run(
    `insert into source_checks (source, checked_at, updated_at, error) values ($1, now(), case when $2::text is null then now() end, $2)
     on conflict (source) do update set checked_at = now(), updated_at = coalesce(excluded.updated_at, source_checks.updated_at), error = excluded.error`,
    [source.id, error],
  );
}

let running: Promise<void> | null = null;

/** Visits every source once and stores new stories. One failed source doesn't affect the others. Calls made during a run share it. */
export function collect(db: Db): Promise<void> {
  running ??= Promise.all(SOURCES.map((source) => collectSource(source, db)))
    .then(() => undefined)
    .finally(() => {
      running = null;
    });
  return running;
}
