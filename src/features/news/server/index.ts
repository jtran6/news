import { z } from 'zod';
import { defineServer, handle } from '../../../framework/server/feature.ts';
import { news } from '../feature.ts';
import { matchingSourceIds, normalizeFilters, searchLikePattern, searchWords } from '../shared/filters.ts';
import { HEADLINE_LIMIT } from '../shared/headlines.ts';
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
  ],
  routes: [
    handle(news.api.summary, async (_input, db) => {
      const [row] = await db.rows(z.object({ stories: z.number().int() }), 'select count(*)::integer as stories from stories');
      if (!row) throw new Error('The database did not return a count');
      return row;
    }),
    handle(news.api.headlines, async (input, db) => {
      const filters = normalizeFilters(input.topic, input.source, input.search);
      const ids = matchingSourceIds(filters);
      if (ids.length === 0) return { headlines: [] };
      const words = searchWords(filters.search);
      const conditions = words.map((_, index) => `lower(title) like $${index + 3} escape '!'`).join(' and ');
      const where = conditions === '' ? 'source = ANY($1::text[])' : `source = ANY($1::text[]) and ${conditions}`;
      const rows = await db.rows(
        z.object({ source: z.string(), title: z.string(), url: z.string(), published_at: z.date() }),
        `select source, title, url, published_at from stories where ${where} order by published_at desc, id desc limit $2`,
        [ids, HEADLINE_LIMIT, ...words.map(searchLikePattern)],
      );
      return {
        headlines: rows.map(({ source, title, url, published_at }) => ({
          source,
          title,
          url,
          publishedAt: published_at.toISOString(),
        })),
      };
    }),
  ],
  jobs: [{ everyMinutes: 30, run: collect }],
});
