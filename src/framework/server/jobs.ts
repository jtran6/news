import type { Db } from './db.ts';

export type Job = { everyMinutes: number; run(db: Db): Promise<void> };

/** Runs every job now and then on its schedule. Resolves when each has run once. A failed run is logged and tried again later. */
export async function startJobs(jobs: Job[], db: Db): Promise<void> {
  const repeat = async (job: Job): Promise<void> => {
    try {
      await job.run(db);
    } catch (error) {
      console.error(error);
    }
    // The next wait starts after this run ends, so runs never overlap.
    setTimeout(() => void repeat(job), job.everyMinutes * 60_000);
  };
  await Promise.all(jobs.map(repeat));
}
