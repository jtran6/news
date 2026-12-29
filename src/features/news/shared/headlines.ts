export const HEADLINE_LIMIT = 200;

const HOUR = 3_600_000;
const DAY = 86_400_000;

/** "just now" under an hour, whole hours up to a day, then whole days. */
export function formatAge(publishedAt: Date, now: Date): string {
  const elapsed = now.getTime() - publishedAt.getTime();
  if (!Number.isFinite(elapsed) || elapsed < HOUR) return 'just now';
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h ago`;
  return `${Math.floor(elapsed / DAY)}d ago`;
}
