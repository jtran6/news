import type { z } from 'zod';

/** One server call: where it lives, what goes in and what comes out. */
export type Endpoint<I extends z.ZodType = z.ZodType, O extends z.ZodType = z.ZodType> = {
  kind: 'query' | 'action';
  url: `/api/${string}`;
  input: I;
  output: O;
};

type Shapes<I, O> = { input: I; output: O };

/** Reads data. Must not change anything on the server. */
export function query<I extends z.ZodType, O extends z.ZodType>(
  url: `/api/${string}`,
  shapes: Shapes<I, O>,
): Endpoint<I, O> {
  return { kind: 'query', url, ...shapes };
}

/** Changes data. Every query on the page reloads after it succeeds. */
export function action<I extends z.ZodType, O extends z.ZodType>(
  url: `/api/${string}`,
  shapes: Shapes<I, O>,
): Endpoint<I, O> {
  return { kind: 'action', url, ...shapes };
}

export type Feature = {
  name: string;
  title: string;
  path: `/${string}`;
  api: Record<string, Endpoint>;
};

export function defineFeature<const F extends Feature>(feature: F): F {
  return feature;
}
