export const TOPICS = ['Labs', 'Tools', 'Community', 'Papers'] as const;
export type Topic = (typeof TOPICS)[number];

/** Every place stories come from. The addresses are in server/addresses.ts. */
export const SOURCES = [
  { id: 'openai', name: 'OpenAI', topic: 'Labs' },
  { id: 'deepmind', name: 'Google DeepMind', topic: 'Labs' },
  { id: 'google-research', name: 'Google Research', topic: 'Labs' },
  { id: 'hugging-face', name: 'Hugging Face', topic: 'Labs' },
  { id: 'vllm', name: 'vLLM', topic: 'Tools' },
  { id: 'llama-cpp', name: 'llama.cpp', topic: 'Tools' },
  { id: 'mlx', name: 'MLX', topic: 'Tools' },
  { id: 'claude-code', name: 'Claude Code', topic: 'Tools' },
  { id: 'opencode', name: 'OpenCode', topic: 'Tools' },
  { id: 'qwen-code', name: 'Qwen Code', topic: 'Tools' },
  { id: 'antigravity', name: 'Antigravity', topic: 'Tools' },
  { id: 'grok-build', name: 'Grok Build', topic: 'Tools' },
  { id: 'amp', name: 'Amp', topic: 'Tools' },
  { id: 'cursor', name: 'Cursor', topic: 'Tools' },
  { id: 'kiro', name: 'Kiro', topic: 'Tools' },
  { id: 'kiro-blog', name: 'Kiro blog', topic: 'Tools' },
  { id: 'aws-ml', name: 'AWS Machine Learning', topic: 'Tools' },
  { id: 'aws-devops', name: 'AWS DevOps', topic: 'Tools' },
  { id: 'hacker-news', name: 'Hacker News', topic: 'Community' },
  { id: 'simon-willison', name: 'Simon Willison', topic: 'Community' },
  { id: 'latent-space', name: 'Latent Space', topic: 'Community' },
  { id: 'arxiv-cl', name: 'arXiv cs.CL', topic: 'Papers' },
  { id: 'arxiv-ai', name: 'arXiv cs.AI', topic: 'Papers' },
] as const satisfies { id: string; name: string; topic: Topic }[];

export type Source = (typeof SOURCES)[number];
export type SourceId = Source['id'];

/** Looks a stored source id up for its display name and topic. */
export function sourceById(id: string): Source | undefined {
  return SOURCES.find((source) => source.id === id);
}
