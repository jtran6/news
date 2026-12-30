import { formatAge } from './headlines.ts';
import { sourceById } from './sources.ts';

export type SourceProblem = { source: string; error: string; updatedAt: string | null };

function problemName(problem: SourceProblem): string {
  return sourceById(problem.source)?.name ?? problem.source;
}

/** "Updated just now" from the newest time any source last worked, or "Not updated yet" when none has. */
export function formatUpdatedAt(updatedAt: string | null, now: Date): string {
  if (updatedAt === null) return 'Not updated yet';
  return `Updated ${formatAge(new Date(updatedAt), now)}`;
}

/** Failed sources by display name, so the list reads the same whatever order they were stored in. */
export function sortProblemsByName(problems: readonly SourceProblem[]): SourceProblem[] {
  return [...problems].sort((a, b) => problemName(a).localeCompare(problemName(b)));
}

/** "OpenAI: <message>. Last worked just now." or "OpenAI: <message>. It has not worked yet." */
export function formatSourceProblem(problem: SourceProblem, now: Date): string {
  const name = problemName(problem);
  if (problem.updatedAt === null) return `${name}: ${problem.error}. It has not worked yet.`;
  return `${name}: ${problem.error}. Last worked ${formatAge(new Date(problem.updatedAt), now)}.`;
}
