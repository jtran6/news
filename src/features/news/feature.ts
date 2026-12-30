import { z } from 'zod';
import { action, defineFeature, query } from '../../framework/shared/feature.ts';
import { MAX_SEARCH_LENGTH } from './shared/filters.ts';

export const news = defineFeature({
  name: 'news',
  title: 'News',
  path: '/news',
  api: {
    summary: query('/api/news/summary', {
      input: z.object({}),
      output: z.object({
        stories: z.number().int(),
        updatedAt: z.string().nullable(),
        problems: z.array(z.object({ source: z.string(), error: z.string(), updatedAt: z.string().nullable() })),
      }),
    }),
    refresh: action('/api/news/refresh', { input: z.object({}), output: z.object({ refreshed: z.boolean() }) }),
    headlines: query('/api/news/headlines', {
      input: z.object({
        topic: z.string(),
        source: z.string(),
        search: z.string().max(MAX_SEARCH_LENGTH),
        savedOnly: z.boolean(),
        hideRead: z.boolean(),
      }),
      output: z.object({
        headlines: z.array(
          z.object({
            id: z.number().int(),
            source: z.string(),
            title: z.string(),
            url: z.string(),
            publishedAt: z.string(),
            summary: z.string().nullable(),
            saved: z.boolean(),
            read: z.boolean(),
          }),
        ),
      }),
    }),
    hiddenWords: query('/api/news/hidden-words', {
      input: z.object({}),
      output: z.object({ words: z.array(z.string()) }),
    }),
    hideWord: action('/api/news/hide-word', {
      input: z.object({ word: z.string() }),
      output: z.object({ word: z.string() }),
    }),
    showWord: action('/api/news/show-word', {
      input: z.object({ word: z.string() }),
      output: z.object({ word: z.string() }),
    }),
    setSaved: action('/api/news/saved', {
      input: z.object({ storyId: z.number().int(), saved: z.boolean() }),
      output: z.object({ saved: z.boolean() }),
    }),
    setRead: action('/api/news/read', {
      input: z.object({ storyId: z.number().int(), read: z.boolean() }),
      output: z.object({ read: z.boolean() }),
    }),
  },
});
