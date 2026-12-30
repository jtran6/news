import { expect, test } from 'vitest';
import { groupHeadlinesByTopic } from '../shared/group-headlines.ts';

const headline = (source: string, title: string) => ({ source, title });

test('groups in topic order and keeps the given order inside each section', () => {
  expect(
    groupHeadlinesByTopic([
      headline('openai', 'OpenAI opens a new lab'),
      headline('hacker-news', 'Show HN: A tiny LLM in your terminal'),
      headline('vllm', 'vLLM v9.1.0'),
      headline('arxiv-cl', 'Faster inference with smaller caches'),
      headline('deepmind', 'DeepMind maps the ocean floor'),
      headline('simon-willison', 'Notes on prompt caching'),
      headline('llama-cpp', 'llama.cpp b9000'),
      headline('arxiv-ai', 'Agents that test their own code'),
      headline('google-research', 'A better weather model'),
      headline('latent-space', 'Why evals are hard'),
      headline('mlx', 'MLX v0.99.0'),
      headline('hugging-face', 'Open datasets for robots'),
    ]),
  ).toEqual([
    {
      topic: 'Labs',
      headlines: [
        headline('openai', 'OpenAI opens a new lab'),
        headline('deepmind', 'DeepMind maps the ocean floor'),
        headline('google-research', 'A better weather model'),
        headline('hugging-face', 'Open datasets for robots'),
      ],
    },
    {
      topic: 'Tools',
      headlines: [headline('vllm', 'vLLM v9.1.0'), headline('llama-cpp', 'llama.cpp b9000'), headline('mlx', 'MLX v0.99.0')],
    },
    {
      topic: 'Community',
      headlines: [
        headline('hacker-news', 'Show HN: A tiny LLM in your terminal'),
        headline('simon-willison', 'Notes on prompt caching'),
        headline('latent-space', 'Why evals are hard'),
      ],
    },
    {
      topic: 'Papers',
      headlines: [headline('arxiv-cl', 'Faster inference with smaller caches'), headline('arxiv-ai', 'Agents that test their own code')],
    },
  ]);
});

test('leaves topics without stories out', () => {
  expect(groupHeadlinesByTopic([headline('vllm', 'vLLM v9.1.0'), headline('mlx', 'MLX v0.99.0')])).toEqual([
    { topic: 'Tools', headlines: [headline('vllm', 'vLLM v9.1.0'), headline('mlx', 'MLX v0.99.0')] },
  ]);
  expect(groupHeadlinesByTopic([headline('arxiv-ai', 'Agents that test their own code')])).toEqual([
    { topic: 'Papers', headlines: [headline('arxiv-ai', 'Agents that test their own code')] },
  ]);
});

test('an empty list gives no sections', () => {
  expect(groupHeadlinesByTopic([])).toEqual([]);
});

test('stories from unknown sources are left out', () => {
  expect(groupHeadlinesByTopic([headline('unknown', 'Mystery story'), headline('openai', 'OpenAI opens a new lab')])).toEqual([
    { topic: 'Labs', headlines: [headline('openai', 'OpenAI opens a new lab')] },
  ]);
});

test('other fields on a headline are kept', () => {
  const stories = [{ source: 'openai', title: 'OpenAI opens a new lab', id: 7, read: false }];
  expect(groupHeadlinesByTopic(stories)).toEqual([{ topic: 'Labs', headlines: stories }]);
});
