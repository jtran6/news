// Hacker News and the AWS blogs cover everything and arXiv lists hundreds of papers a day, so only titles with one of these are kept.
// Upper case matters only for words written entirely in capitals. A trailing * matches any ending.

export const HACKER_NEWS_WORDS = [
  'AI', 'LLM*', 'GPT*', 'RAG', 'MCP', 'agentic', 'AI agent*', 'coding agent*', 'language model*', 'machine learning', 'neural',
  'transformer*', 'inference', 'fine-tun*', 'quantiz*', 'embedding*', 'OpenAI', 'Anthropic', 'Claude', 'ChatGPT', 'Codex', 'Gemini',
  'DeepMind', 'DeepSeek', 'Qwen*', 'Llama*', 'Mistral', 'Hugging Face', 'vLLM', 'Ollama', 'PyTorch', 'CUDA',
];

export const PAPER_WORDS = [
  'agent*', 'agentic', 'tool use', 'tool call*', 'function call*', 'MCP', 'code generation', 'coding', 'software engineering', 'program repair',
  'RAG', 'retrieval-augmented', 'inference', 'serving', 'speculative decoding', 'KV cache', 'KV-cache', 'quantiz*', 'long context',
  'long-context', 'mixture-of-experts', 'LoRA', 'fine-tun*', 'distillation', 'prompt injection', 'structured output*', 'context engineering',
];

export const AWS_WORDS = [
  'Kiro', 'Amazon Q', 'AI agent*', 'coding agent*', 'DevOps Agent*', 'agentic', 'AgentCore', 'Bedrock', 'MCP', 'Strands', 'LLM*', 'AI-driven',
  'generative AI', 'Claude',
];

function pattern(word: string): RegExp {
  const open = word.endsWith('*');
  const text = (open ? word.slice(0, -1) : word).replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${text}${open ? '' : '(?![\\p{L}\\p{N}])'}`, /^[A-Z]+\*?$/.test(word) ? 'u' : 'iu');
}

export function matcher(words: string[]): (title: string) => boolean {
  const patterns = words.map(pattern);
  return (title) => patterns.some((each) => each.test(title));
}
