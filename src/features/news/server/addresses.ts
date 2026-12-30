import type { SourceId } from '../shared/sources.ts';

const DAY = 86_400_000;

/** The only addresses the collector may visit. */
const ADDRESSES: Record<SourceId, () => string> = {
  openai: () => 'https://openai.com/news/rss.xml',
  deepmind: () => 'https://deepmind.google/blog/rss.xml',
  'google-research': () => 'https://research.google/blog/rss/',
  'hugging-face': () => 'https://huggingface.co/blog/feed.xml',
  vllm: () => 'https://github.com/vllm-project/vllm/releases.atom',
  'llama-cpp': () => 'https://github.com/ggml-org/llama.cpp/releases.atom',
  mlx: () => 'https://github.com/ml-explore/mlx/releases.atom',
  'claude-code': () => 'https://github.com/anthropics/claude-code/releases.atom',
  opencode: () => 'https://opencode.ai/changelog.xml',
  'qwen-code': () => 'https://github.com/QwenLM/qwen-code/releases.atom',
  antigravity: () => 'https://antigravity.google/blog/rss.xml',
  'grok-build': () => 'https://grok.com/product/build/changelog/rss.xml',
  amp: () => 'https://ampcode.com/news.rss',
  cursor: () => 'https://cursor.com/changelog/rss.xml',
  kiro: () => 'https://kiro.dev/changelog/feed.rss',
  'kiro-blog': () => 'https://kiro.dev/blog/feed.rss',
  'aws-ml': () => 'https://aws.amazon.com/blogs/machine-learning/feed/',
  'aws-devops': () => 'https://aws.amazon.com/blogs/devops/feed/',
  'hacker-news': () => {
    const since = Math.floor((Date.now() - 3 * DAY) / 1000);
    const filters = encodeURIComponent(`points>50,created_at_i>${since}`);
    return `https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=500&numericFilters=${filters}`;
  },
  'simon-willison': () => 'https://simonwillison.net/atom/everything/',
  'latent-space': () => 'https://latent.space/feed',
  'arxiv-cl': () => 'https://rss.arxiv.org/rss/cs.CL',
  'arxiv-ai': () => 'https://rss.arxiv.org/rss/cs.AI',
};

/** Scenarios have no internet, so they set NEWS_SAMPLE_FEEDS to a small server with sample feeds. */
export function addressOf(id: SourceId): string {
  const samples = process.env['NEWS_SAMPLE_FEEDS'];
  return samples === undefined ? ADDRESSES[id]() : `${samples}/${id}`;
}
