import { spawn } from 'node:child_process';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { startFeeds } from './feeds.ts';

const root = path.join(import.meta.dirname, '..');

export type RunningServer = {
  url: string;
  /** Everything the server printed to its error log. */
  errors(): string;
  /** True when the server ended without being asked to. */
  crashed(): boolean;
  stop(): Promise<void>;
};

/** Starts the real app with sample feeds, then waits until it answers and has collected its first stories. */
export async function startServer(options: { port: number; databaseUrl: string; feedsUrl?: string }): Promise<RunningServer> {
  const ownFeeds = options.feedsUrl === undefined ? await startFeeds() : null;
  const url = `http://127.0.0.1:${options.port}`;
  const child = spawn(process.execPath, ['src/app/server.ts'], {
    cwd: root,
    env: { ...process.env, PORT: String(options.port), DATABASE_URL: options.databaseUrl, NEWS_SAMPLE_FEEDS: options.feedsUrl ?? ownFeeds?.url },
    stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
  });
  let errors = '';
  let stopping = false;
  let ended = false;
  let ready = false;
  child.once('message', () => {
    ready = true;
  });
  child.stderr?.setEncoding('utf8').on('data', (text: string) => {
    if (errors.length < 20_000) errors += text;
  });
  const exit = new Promise<void>((resolve) => {
    child.once('close', () => {
      ended = true;
      resolve();
    });
  });
  const stop = async () => {
    stopping = true;
    if (!ended) child.kill('SIGKILL');
    await exit;
    await ownFeeds?.stop();
  };

  const deadline = Date.now() + 10_000;
  for (;;) {
    if (ended) {
      await stop();
      throw new Error(`The server stopped while starting.\n${errors}`);
    }
    if (ready && await fetch(url).then((response) => response.ok, () => false)) break;
    if (Date.now() > deadline) {
      await stop();
      throw new Error(`The server did not serve the page within 10 seconds.\n${errors}`);
    }
    await sleep(50);
  }
  return { url, errors: () => errors, crashed: () => ended && !stopping, stop };
}
