export const MAX_HIDDEN_WORD_LENGTH = 50;

/** Trims, lower-cases and keeps at most 50 characters. An empty or whitespace-only value becomes an empty string. */
export function normalizeHiddenWord(value: string): string {
  return value.trim().toLowerCase().slice(0, MAX_HIDDEN_WORD_LENGTH);
}

/** The words in alphabetical order, by the plain order of their characters. */
export function sortHiddenWords(words: readonly string[]): string[] {
  return [...words].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}
