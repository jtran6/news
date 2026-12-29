import { z } from 'zod';
import { defineFeature, query } from '../../framework/shared/feature.ts';

export const news = defineFeature({
  name: 'news',
  title: 'News',
  path: '/news',
  api: {
    summary: query('/api/news/summary', { input: z.object({}), output: z.object({ stories: z.number().int() }) }),
  },
});
