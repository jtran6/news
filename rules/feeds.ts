// Sample feeds for scenarios, which have no internet. The app downloads them over HTTP from here, as it does real ones.
import { createServer } from 'node:http';

type Sample = { title: string; url: string; hoursAgo: number; replaced?: boolean; description?: string };
type Published = Sample & { date: string };

/** The date is set once, as in a real feed. */
const publishNow = (sample: Sample): Published => ({ ...sample, date: new Date(Date.now() - sample.hoursAgo * 3_600_000).toISOString() });

const story = (title: string, hoursAgo: number): Sample => ({
  title,
  hoursAgo,
  url: `https://example.com/${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
});

/** Two stories are left out by the collector: "A history of bread" and "Bird songs of the Alps". */
const START: Record<string, Sample[]> = {
  openai: [{ ...story('OpenAI opens a new lab', 1), description: '<p>The lab opens in <b>May</b>. It studies small models. A third sentence follows.</p>' }],
  'hacker-news': [story('Show HN: A tiny LLM in your terminal', 2), story('A history of bread', 2)],
  vllm: [story('v9.1.0', 3)],
  'arxiv-cl': [story('Faster inference with smaller caches', 4), story('Bird songs of the Alps', 4)],
  deepmind: [story('DeepMind maps the ocean floor', 5)],
  'simon-willison': [{ ...story('Notes on prompt caching', 6), description: 'Caching saves money' }],
  'llama-cpp': [story('b9000', 7)],
  'arxiv-ai': [story('Agents that test their own code', 8), { ...story('Agents from last year', 8), replaced: true }],
  'google-research': [story('A better weather model', 9)],
  'latent-space': [story('Why evals are hard', 10)],
  mlx: [story('v0.99.0', 11)],
  'hugging-face': [story('Open datasets for robots', 12)],
  'claude-code': [],
  opencode: [],
  'qwen-code': [],
  antigravity: [],
  'grok-build': [],
  amp: [],
  cursor: [],
  kiro: [],
  'kiro-blog': [],
  'aws-ml': [],
  'aws-devops': [],
  // Not one of the app's sources: a feed that a person can add, at `${feeds.url}/my-feed`.
  'my-feed': [story('A story from my own feed', 1)],
};

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

function write(source: string, stories: Published[]): string {
  if (source === 'hacker-news') {
    return JSON.stringify({ hits: stories.map(({ title, url, date }, index) => ({ objectID: String(index), title, url, created_at: date })) });
  }
  const items = stories.map(
    ({ title, url, date, replaced, description }) =>
      `<item><title>${escape(title)}</title><link>${escape(url)}</link><pubDate>${date}</pubDate>${description === undefined ? '' : `<description>${escape(description)}</description>`}<arxiv:announce_type>${replaced ? 'replace' : 'new'}</arxiv:announce_type></item>`,
  );
  return `<?xml version="1.0"?><rss version="2.0" xmlns:arxiv="http://arxiv.org/schemas/atom"><channel><title>${source}</title>${items.join('')}</channel></rss>`;
}

export type Feeds = {
  /** Adds a story to a source, such as 'openai'. The app sees it the next time it collects. */
  publish(source: string, story: { title: string; url?: string; hoursAgo?: number; description?: string }): void;
  /** Gives a story a new address, as websites sometimes do. */
  move(source: string, title: string, url: string): void;
  /** Makes a source answer with an error from now on. */
  fail(source: string): void;
  /** Makes a failed source work again. */
  recover(source: string): void;
};

export async function startFeeds(): Promise<Feeds & { url: string; stop(): Promise<void> }> {
  const feeds = new Map(Object.entries(START).map(([source, stories]) => [source, stories.map(publishNow)]));
  const failed = new Set<string>();
  const known = (source: string): Published[] => {
    const stories = feeds.get(source);
    if (!stories) throw new Error(`There is no source "${source}". Use one of: ${[...feeds.keys()].join(', ')}`);
    return stories;
  };
  const server = createServer((request, response) => {
    const source = (request.url ?? '').slice(1);
    const stories = feeds.get(source);
    if (!stories || failed.has(source)) response.writeHead(stories ? 503 : 404).end();
    else response.end(write(source, stories));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('The sample feeds did not start');
  return {
    url: `http://127.0.0.1:${address.port}`,
    publish: (source, { title, url, hoursAgo = 0, description }) => {
      const sample = story(title, hoursAgo);
      known(source).push(publishNow({ ...sample, url: url ?? sample.url, ...(description === undefined ? {} : { description }) }));
    },
    move: (source, title, url) => {
      const found = known(source).find((each) => each.title === title);
      if (!found) throw new Error(`"${source}" has no story "${title}"`);
      found.url = url;
    },
    fail: (source) => {
      known(source);
      failed.add(source);
    },
    recover: (source) => {
      known(source);
      failed.delete(source);
    },
    stop: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
