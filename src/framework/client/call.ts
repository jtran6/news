import { z } from 'zod';
import type { Endpoint } from '../shared/feature.ts';

const failure = z.object({ error: z.string() });

export async function call<I extends z.ZodType, O extends z.ZodType>(
  endpoint: Endpoint<I, O>,
  input: z.input<I>,
): Promise<z.output<O>> {
  const body = JSON.stringify(input);
  const response =
    endpoint.kind === 'query'
      ? await fetch(`${endpoint.url}?${new URLSearchParams({ input: body }).toString()}`)
      : await fetch(endpoint.url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body,
        });
  const data: unknown = await response.json();
  if (!response.ok) {
    const parsed = failure.safeParse(data);
    throw new Error(parsed.success ? parsed.data.error : `Request failed (${response.status})`);
  }
  return endpoint.output.parse(data);
}
