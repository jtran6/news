import type { z } from 'zod';
import type { Endpoint, Feature } from '../shared/feature.ts';
import type { Db, Migration } from './db.ts';
import type { Job } from './jobs.ts';

/** Throw this from a handler to send the user a message with a 4xx status. */
export class UserError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export type Route = { endpoint: Endpoint; run(input: unknown, db: Db): Promise<unknown> };

/** Connects an endpoint to its code. Input and output are both checked. */
export function handle<I extends z.ZodType, O extends z.ZodType>(
  endpoint: Endpoint<I, O>,
  handler: (input: z.output<I>, db: Db) => Promise<z.input<O>>,
): Route {
  return {
    endpoint,
    async run(raw, db) {
      const input = endpoint.input.safeParse(raw);
      if (!input.success) throw new UserError(input.error.issues[0]?.message ?? 'Invalid input');
      return endpoint.output.parse(await handler(input.data, db));
    },
  };
}

/** `jobs` run when the server starts and then on a schedule. */
type Parts = { migrations: Migration[]; routes: Route[]; jobs?: Job[] };

export class ServerFeature {
  readonly feature: Feature;
  readonly migrations: Migration[];
  readonly routes: Route[];
  readonly jobs: Job[];

  constructor(feature: Feature, parts: Parts) {
    this.feature = feature;
    this.migrations = parts.migrations;
    this.routes = parts.routes;
    this.jobs = parts.jobs ?? [];
    for (const [name, endpoint] of Object.entries(feature.api)) {
      if (!parts.routes.some((route) => route.endpoint === endpoint)) {
        throw new Error(`Feature "${feature.name}" has no handler for api.${name}. Add one in its server/index.ts.`);
      }
    }
  }
}

export function defineServer(feature: Feature, parts: Parts): ServerFeature {
  return new ServerFeature(feature, parts);
}
