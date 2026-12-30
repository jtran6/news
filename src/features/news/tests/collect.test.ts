import { expect, test } from 'vitest';
import { readSource } from '../server/collect.ts';
import { AWS_WORDS, HACKER_NEWS_WORDS, matcher, PAPER_WORDS } from '../shared/keywords.ts';
import { type SourceId, SOURCES } from '../shared/sources.ts';

const now = new Date('2026-12-29T12:00:00Z');

function read(id: SourceId, text: string) {
  const source = SOURCES.find((each) => each.id === id);
  if (!source) throw new Error('missing source');
  return readSource(source, text, now);
}

const rss = (...items: { title: string; date?: string; type?: string }[]) =>
  `<rss><channel>${items.map(({ title, date = '2026-12-29T10:00:00Z', type = 'new' }, index) => `<item><title>${title}</title><link>https://a.example/${index}</link><pubDate>${date}</pubDate><arxiv:announce_type xmlns:arxiv="x">${type}</arxiv:announce_type></item>`).join('')}</channel></rss>`;

const titles = (stories: { title: string }[]) => stories.map(({ title }) => title);

test('Hacker News keeps AI stories, and links a question to its discussion', () => {
  const hit = (objectID: string, title: string, url?: string) => ({ objectID, title, url, created_at: '2026-12-29T10:00:00Z' });
  const text = JSON.stringify({ hits: [hit('1', 'Ask HN: Which LLM do you use?'), hit('2', 'Roller coaster rules', 'https://a.example/')] });
  expect(read('hacker-news', text)).toEqual([
    { title: 'Ask HN: Which LLM do you use?', url: 'https://news.ycombinator.com/item?id=1', publishedAt: new Date('2026-12-29T10:00:00Z'), summary: null },
  ]);
  expect(() => read('hacker-news', '{"hits":[{}]}')).toThrow('not a feed');
  expect(() => read('hacker-news', '<html>')).toThrow('not a feed');
});

test('papers keep new work that matches the keywords', () => {
  const text = rss({ title: 'Agents that plan' }, { title: 'Agents again', type: 'replace' }, { title: 'Agents once more', type: 'replace-cross' }, { title: 'Bird songs' });
  expect(titles(read('arxiv-cl', text))).toEqual(['Agents that plan']);
});

test('release titles say which tool they are for', () => {
  expect(titles(read('vllm', rss({ title: 'v1.0' }, { title: 'vLLM v2.0' })))).toEqual(['vLLM v1.0', 'vLLM v2.0']);
});

test('the Kiro changelog names Kiro, and its blog keeps its own titles', () => {
  expect(titles(read('kiro', rss({ title: 'CLI: Themes' }, { title: 'Kiro 2.0' })))).toEqual(['Kiro CLI: Themes', 'Kiro 2.0']);
  expect(titles(read('kiro-blog', rss({ title: 'Introducing the validation agent' })))).toEqual(['Introducing the validation agent']);
});

test('Qwen Code keeps full releases only', () => {
  const others = ['Release v0.34.0-nightly.20261230.e1193db4', 'Release v0.34.1-preview.0', 'SDK TypeScript Release v0.1.65', 'Qwen Code Desktop v0.35.0'];
  const text = rss({ title: 'Release v0.35.0' }, ...others.map((title) => ({ title })));
  expect(titles(read('qwen-code', text))).toEqual(['Qwen Code Release v0.35.0']);
});

test('only the newest Claude Code release is kept', () => {
  const text = rss({ title: 'v2.1.357', date: '2026-12-28T10:00:00Z' }, { title: 'v2.1.358', date: '2026-12-29T10:00:00Z' });
  expect(titles(read('claude-code', text))).toEqual(['Claude Code v2.1.358']);
});

test('AWS blogs keep posts about AI agents', () => {
  const text = rss({ title: 'Secure MCP integrations on AWS' }, { title: 'CloudFormation now supports stack aliases' }, { title: 'A review pipeline for AI coding agents' });
  for (const id of ['aws-ml', 'aws-devops'] as const) expect(titles(read(id, text))).toEqual(['Secure MCP integrations on AWS', 'A review pipeline for AI coding agents']);
  const useful = matcher(AWS_WORDS);
  expect(useful('Disable after contact work for individual agents')).toBe(false);
});

test('stories older than 30 days are left out and future dates become now', () => {
  const stories = read('openai', rss({ title: 'old', date: '2026-11-01T00:00:00Z' }, { title: 'early', date: '2027-01-05T00:00:00Z' }, { title: 'undated', date: '?' }));
  expect(stories.map(({ title, publishedAt }) => [title, publishedAt])).toEqual([
    ['early', now],
    ['undated', now],
  ]);
});

test('keywords match whole words', () => {
  const news = matcher(HACKER_NEWS_WORDS);
  for (const title of ['AI in 2027', 'New LLMs', 'claude deletes', 'Fine-tuning tips', 'What is GPT-6?']) expect(news(title), title).toBe(true);
  for (const title of ['Air travel', 'I said ai ai', 'Rag rugs', 'Maintaining a boat', 'Travel agents']) expect(news(title), title).toBe(false);
  const papers = matcher(PAPER_WORDS);
  expect(papers('Multi-Agent planning')).toBe(true);
  expect(papers('Reagents in chemistry')).toBe(false);
});

test('a story listed twice is kept once', () => {
  const story = { title: 'Same', date: '2026-12-29T10:00:00Z' };
  expect(read('latent-space', rss(story, story, { title: 'Same', date: '2026-12-28T10:00:00Z' }))).toHaveLength(2);
});

test('a description becomes a short summary, and no description gives none', () => {
  const text = `<rss><channel><item><title>With a description</title><link>https://a.example/1</link><pubDate>2026-12-29T10:00:00Z</pubDate><description>First sentence. Second sentence. Third sentence.</description></item><item><title>Without a description</title><link>https://a.example/2</link><pubDate>2026-12-29T10:00:00Z</pubDate></item></channel></rss>`;
  expect(read('openai', text).map(({ title, summary }) => [title, summary])).toEqual([
    ['With a description', 'First sentence. Second sentence.'],
    ['Without a description', null],
  ]);
});

test('only the newest llama.cpp build is kept', () => {
  const stories = read('llama-cpp', rss({ title: 'b2', date: '2026-12-29T09:00:00Z' }, { title: 'b3', date: '2026-12-29T11:00:00Z' }, { title: 'b1', date: '2026-12-28T10:00:00Z' }));
  expect(titles(stories)).toEqual(['llama.cpp b3']);
});
