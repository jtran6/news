import { z } from 'zod';
import { defineFeature, query } from '../../framework/shared/feature.ts';

export const news = defineFeature({
  name: 'news',
  title: 'News',
  path: '/news',
  api: {
    summary: query('/api/news/summary', { input: z.object({}), output: z.object({ stories: z.number().int() }) }),
    headlines: query('/api/news/headlines', {
      input: z.object({ topic: z.string(), source: z.string() }),
      output: z.object({
        headlines: z.array(
          z.object({ source: z.string(), title: z.string(), url: z.string(), publishedAt: z.string() }),
        ),
      }),
    }),
  },
});
