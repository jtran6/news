const MAX_LENGTH = 200;
const MAX_SENTENCES = 2;

/**
 * The first two sentences of a description, or null when there is no description.
 * A sentence ends with `.`, `!` or `?` followed by a space or the end of the text.
 * When the kept text is longer than 200 characters, it is cut at the last space
 * before 200 and an ellipsis is added.
 */
export function makeSummary(description: string | null): string | null {
  if (description === null || description === '') return null;
  let sentences = 0;
  let end = description.length;
  for (let index = 0; index < description.length; index += 1) {
    const char = description[index];
    if ((char === '.' || char === '!' || char === '?') && (index === description.length - 1 || description[index + 1] === ' ')) {
      sentences += 1;
      if (sentences === MAX_SENTENCES) {
        end = index + 1;
        break;
      }
    }
  }
  const kept = description.slice(0, end);
  if (kept.length <= MAX_LENGTH) return kept;
  const cut = kept.lastIndexOf(' ', MAX_LENGTH - 1);
  return `${cut === -1 ? kept.slice(0, MAX_LENGTH) : kept.slice(0, cut)}…`;
}
