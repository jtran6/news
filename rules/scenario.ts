// The test function every browser scenario uses. Each scenario gets its own server and an empty database,
// and fails on any page error, console error or server crash, even when its own steps pass.
import { readFileSync } from 'node:fs';
import { SourceMap } from 'node:module';
import path from 'node:path';
import { test as base } from '@playwright/test';
import pg from 'pg';
import { type Feeds, startFeeds } from './feeds.ts';
import { type RunningServer, startServer } from './server.ts';

export { expect } from '@playwright/test';

export type App = {
  /** Stops the server and starts it again with the same database. */
  restart(): Promise<void>;
};

const PG_SOCKET = process.env['JARVIS_PG_SOCKET'] ?? '/tmp';
const databaseUrl = (name: string) => `postgresql://app@localhost/${name}?host=${PG_SOCKET}`;

/** Turns places in the built bundle back into places in src/. */
function toSource(stack: string): string {
  const lines: string[] = [];
  for (const line of stack.split('\n')) {
    const frame = /(?:at (\S+) )?.*\/assets\/([\w.-]+\.js):(\d+):(\d+)/.exec(line);
    if (!frame) {
      if (!line.trim().startsWith('at ')) lines.push(line);
      continue;
    }
    try {
      const map = new SourceMap(JSON.parse(readFileSync(path.join(import.meta.dirname, '../dist/assets', `${frame[2] ?? ''}.map`), 'utf8')));
      const entry = map.findEntry(Number(frame[3]) - 1, Number(frame[4]) - 1);
      if ('originalSource' in entry && /(^|\/)src\//.test(entry.originalSource)) {
        lines.push(`  at ${entry.originalSource.replace(/^(\.\.\/)+/, '')}:${entry.originalLine + 1}`);
      }
    } catch {
      // Without a map the message alone still helps.
    }
  }
  return lines.join('\n');
}

export const test = base.extend<{ app: App; feeds: Feeds & { url: string }; failOnErrors: undefined; server: { current: RunningServer } }>({
  feeds: async ({}, use) => {
    const feeds = await startFeeds();
    await use(feeds);
    await feeds.stop();
  },

  server: async ({ feeds }, use, info) => {
    const name = `scenario_${info.workerIndex}_${info.testId.replace(/\W/g, '_')}_${info.repeatEachIndex}`;
    const admin = new pg.Client({ connectionString: databaseUrl('postgres') });
    await admin.connect();
    await admin.query(`create database "${name}"`);
    await admin.end();
    const options = { port: 3100 + info.parallelIndex, databaseUrl: databaseUrl(name), feedsUrl: feeds.url };
    const server = { current: await startServer(options) };
    await use(server);
    await server.current.stop();
  },

  app: async ({ feeds, server }, use, info) => {
    await use({
      restart: async () => {
        const url = new URL(server.current.url);
        await server.current.stop();
        const name = `scenario_${info.workerIndex}_${info.testId.replace(/\W/g, '_')}_${info.repeatEachIndex}`;
        server.current = await startServer({ port: Number(url.port), databaseUrl: databaseUrl(name), feedsUrl: feeds.url });
      },
    });
  },

  baseURL: async ({ server }, use) => {
    await use(server.current.url);
  },

  failOnErrors: [
    async ({ page, server }, use, info) => {
      const found: string[] = [];
      page.on('pageerror', (error) => found.push(toSource(error.stack ?? error.message)));
      page.on('console', (message) => {
        if (message.type() !== 'error') return;
        const { url } = message.location();
        // The browser logs every refused request. A 4xx from the API is the app saying no, which scenarios may test.
        if (/status of 4\d\d/.test(message.text()) && url.includes('/api/')) return;
        found.push(url ? `${message.text()} (${new URL(url).pathname})` : message.text());
      });

      await use(undefined);

      const { errors, crashed } = server.current;
      const log = errors().trim() === '' ? '' : `\nThe server logged:\n${errors().trim().slice(0, 1500)}`;
      const snapshot = await page.locator('body').ariaSnapshot({ timeout: 2000 }).catch(() => '');
      if (snapshot !== '') await info.attach('page.yml', { body: snapshot, contentType: 'text/yaml' });
      if (log !== '') await info.attach('server.log', { body: errors(), contentType: 'text/plain' });
      if (crashed()) throw new Error(`[server-crash] The server stopped during this scenario.${log}`);
      if (found.length > 0) throw new Error(`[page-error] ${[...new Set(found)].slice(0, 3).join('\n')}${log}`);
    },
    { auto: true },
  ],
});
