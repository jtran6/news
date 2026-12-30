import { z } from 'zod';
import { defineServer, handle, UserError } from '../../../framework/server/feature.ts';
import { news } from '../feature.ts';
import { matchingSourceIds, normalizeFilters, searchLikePattern, searchWords, titleMatchesSearch } from '../shared/filters.ts';
import { HEADLINE_LIMIT } from '../shared/headlines.ts';
import { normalizeHiddenWord, sortHiddenWords } from '../shared/hidden-words.ts';
import { sortProblemsByName } from '../shared/status.ts';
import { collect } from './collect.ts';

export default defineServer(news, {
  migrations: [
    {
      id: '001-create',
      sql: `
        create table stories (
          id integer generated always as identity primary key,
          source text not null,
          title text not null,
          url text not null unique,
          published_at timestamptz not null
        );
        create index stories_newest on stories (published_at desc, id desc);
        create table source_checks (
          source text primary key,
          checked_at timestamptz not null,
          updated_at timestamptz,
          error text
        )`,
    },
    {
      id: '002-moved-stories',
      sql: `
        delete from stories using stories as newer
        where newer.source = stories.source and newer.title = stories.title
          and newer.published_at = stories.published_at and newer.id > stories.id`,
    },
    {
      id: '003-saved-stories',
      sql: `
        create table saved_stories (
          story_id integer primary key references stories(id) on delete cascade,
          saved_at timestamptz not null default now()
        )`,
    },
    {
      id: '004-read-stories',
      sql: `
        create table read_stories (
          story_id integer primary key references stories(id) on delete cascade,
          read_at timestamptz not null default now()
        )`,
    },
    {
      id: '005-story-summaries',
      sql: `
        alter table stories add column summary text`,
    },
    {
      id: '006-hidden-words',
      sql: `
        create table hidden_words (
          word text primary key check (length(word) <= 50)
        )`,
    },
  ],
  routes: [
    handle(news.api.summary, async (_input, db) => {
      const [row] = await db.rows(z.object({ stories: z.number().int() }), 'select count(*)::integer as stories from stories');
      if (!row) throw new Error('The database did not return a count');
      const [latest] = await db.rows(
        z.object({ updated_at: z.date().nullable() }),
        'select max(updated_at) as updated_at from source_checks',
      );
      const problemRows = await db.rows(
        z.object({ source: z.string(), error: z.string(), updated_at: z.date().nullable() }),
        'select source, error, updated_at from source_checks where error is not null',
      );
      return {
        stories: row.stories,
        updatedAt: latest?.updated_at?.toISOString() ?? null,
        problems: sortProblemsByName(
          problemRows.map((problem) => ({
            source: problem.source,
            error: problem.error,
            updatedAt: problem.updated_at?.toISOString() ?? null,
          })),
        ),
      };
    }),
    handle(news.api.refresh, async (_input, db) => {
      await collect(db);
      return { refreshed: true };
    }),
    handle(news.api.headlines, async (input, db) => {
      const filters = normalizeFilters(input.topic, input.source, input.search, input.savedOnly, input.hideRead);
      const ids = matchingSourceIds(filters);
      if (ids.length === 0) return { headlines: [] };
      const words = searchWords(filters.search);
      const hiddenRows = await db.rows(z.object({ word: z.string() }), 'select word from hidden_words');
      const hiddenWords = sortHiddenWords(hiddenRows.map(({ word }) => word));
      // With a search, the LIKE patterns only narrow the candidates to titles containing each word;
      // titleMatchesSearch then decides, from the title alone, and the newest matches are kept.
      // Without a search, the limit in the query keeps only the newest stories.
      // Hidden words are excluded with the same LIKE patterns, in the query, so they are left
      // out before that limit is taken. % and _ in a hidden word match only themselves.
      const values: unknown[] = [ids];
      let next = 1;
      const searchConditions = words.map((word) => {
        next += 1;
        values.push(searchLikePattern(word));
        return `lower(stories.title) like $${next} escape '!'`;
      });
      const hiddenConditions = hiddenWords.map((word) => {
        next += 1;
        values.push(searchLikePattern(word));
        return `lower(stories.title) not like $${next} escape '!'`;
      });
      let where = 'stories.source = ANY($1::text[])';
      if (filters.savedOnly) where += ' and saved_stories.story_id is not null';
      if (filters.hideRead) where += ' and read_stories.story_id is null';
      if (searchConditions.length > 0) where += ` and ${searchConditions.join(' and ')}`;
      if (hiddenConditions.length > 0) where += ` and ${hiddenConditions.join(' and ')}`;
      let limit = '';
      if (words.length === 0) {
        next += 1;
        values.push(HEADLINE_LIMIT);
        limit = ` limit $${next}`;
      }
      const rows = await db.rows(
        z.object({
          id: z.number().int(),
          source: z.string(),
          title: z.string(),
          url: z.string(),
          published_at: z.date(),
          summary: z.string().nullable(),
          saved: z.boolean(),
          read: z.boolean(),
        }),
        `select stories.id, stories.source, stories.title, stories.url, stories.published_at, stories.summary,
                saved_stories.story_id is not null as saved,
                read_stories.story_id is not null as "read"
           from stories
           left join saved_stories on saved_stories.story_id = stories.id
           left join read_stories on read_stories.story_id = stories.id
          where ${where}
          order by stories.published_at desc, stories.id desc${limit}`,
        values,
      );
      return {
        headlines: rows
          .map(({ id, source, title, url, published_at, summary, saved, read }) => ({
            id,
            source,
            title,
            url,
            publishedAt: published_at.toISOString(),
            summary,
            saved,
            read,
          }))
          .filter(({ title }) => titleMatchesSearch(title, words))
          .slice(0, HEADLINE_LIMIT),
      };
    }),
    handle(news.api.hiddenWords, async (_input, db) => {
      const rows = await db.rows(z.object({ word: z.string() }), 'select word from hidden_words');
      return { words: sortHiddenWords(rows.map(({ word }) => word)) };
    }),
    handle(news.api.hideWord, async (input, db) => {
      const word = normalizeHiddenWord(input.word);
      if (word === '') throw new UserError('Type a word first');
      await db.run('insert into hidden_words (word) values ($1) on conflict (word) do nothing', [word]);
      return { word };
    }),
    handle(news.api.showWord, async (input, db) => {
      const word = normalizeHiddenWord(input.word);
      await db.run('delete from hidden_words where word = $1', [word]);
      return { word };
    }),
    handle(news.api.setSaved, async (input, db) => {
      const [story] = await db.rows(z.object({ id: z.number().int() }), 'select id from stories where id = $1', [
        input.storyId,
      ]);
      if (!story) throw new UserError('Story not found', 404);
      if (input.saved) {
        await db.run('insert into saved_stories (story_id) values ($1) on conflict (story_id) do nothing', [input.storyId]);
      } else {
        await db.run('delete from saved_stories where story_id = $1', [input.storyId]);
      }
      return { saved: input.saved };
    }),
    handle(news.api.setRead, async (input, db) => {
      const [story] = await db.rows(z.object({ id: z.number().int() }), 'select id from stories where id = $1', [
        input.storyId,
      ]);
      if (!story) throw new UserError('Story not found', 404);
      if (input.read) {
        await db.run('insert into read_stories (story_id) values ($1) on conflict (story_id) do nothing', [input.storyId]);
      } else {
        await db.run('delete from read_stories where story_id = $1', [input.storyId]);
      }
      return { read: input.read };
    }),
  ],
  jobs: [{ everyMinutes: 30, run: collect }],
});
