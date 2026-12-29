import { existsSync, readdirSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import path from 'node:path';
import type { Db } from './db.ts';
import { type Route, UserError } from './feature.ts';

const MAX_BODY = 1_000_000;
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

type Reply = { status: number; type: string; body: string | Buffer };

function json(status: number, value: unknown): Reply {
  return { status, type: 'application/json', body: JSON.stringify(value) };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new UserError('The request is not valid JSON');
  }
}

async function readBody(request: IncomingMessage): Promise<string> {
  // Requiring JSON stops other websites from posting to this server with a plain form.
  if (request.headers['content-type'] !== 'application/json') throw new UserError('Send JSON', 415);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const part: unknown = chunk;
    if (!Buffer.isBuffer(part)) throw new Error('Expected the request body as bytes');
    size += part.length;
    if (size > MAX_BODY) throw new UserError('The request is too large', 413);
    chunks.push(part);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function callRoute(route: Route, request: IncomingMessage, url: URL, db: Db): Promise<Reply> {
  const method = route.endpoint.kind === 'query' ? 'GET' : 'POST';
  if (request.method !== method) return json(405, { error: `Use ${method}` });
  try {
    const text = method === 'GET' ? (url.searchParams.get('input') ?? '{}') : await readBody(request);
    return json(200, await route.run(parseJson(text), db));
  } catch (error) {
    if (error instanceof UserError) return json(error.status, { error: error.message });
    console.error(error);
    return json(500, { error: 'Something went wrong on the server' });
  }
}

/** Lists the built files once, so a request can never name a path outside them. */
function listFiles(root: string): Map<string, string> {
  const files = new Map<string, string>();
  if (!existsSync(root)) return files;
  for (const name of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    const full = path.join(root, name);
    if (statSync(full).isFile()) files.set(`/${name.split(path.sep).join('/')}`, full);
  }
  return files;
}

export function createApp(options: { routes: Route[]; db: Db; clientDir: string }): Server {
  const routes = new Map<string, Route>();
  for (const route of options.routes) {
    if (routes.has(route.endpoint.url)) throw new Error(`Two endpoints use ${route.endpoint.url}`);
    routes.set(route.endpoint.url, route);
  }
  const files = listFiles(options.clientDir);

  const answer = async (request: IncomingMessage): Promise<Reply> => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const route = routes.get(url.pathname);
    if (route) return callRoute(route, request, url, options.db);
    if (url.pathname.startsWith('/api/')) return json(404, { error: 'No such endpoint' });
    const wanted = path.extname(url.pathname) === '' ? '/index.html' : url.pathname;
    const file = files.get(wanted);
    if (!file) return json(404, { error: 'Not found' });
    return { status: 200, type: TYPES[path.extname(file)] ?? 'application/octet-stream', body: await readFile(file) };
  };

  return createServer((request, response) => {
    answer(request)
      .catch((error: unknown) => {
        console.error(error);
        return json(500, { error: 'Something went wrong on the server' });
      })
      .then(
        ({ status, type, body }) => {
          response.writeHead(status, { 'content-type': type, 'x-content-type-options': 'nosniff' }).end(body);
        },
        () => response.destroy(),
      );
  });
}
