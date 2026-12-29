import { useEffect, useRef, useState } from 'react';
import type { z } from 'zod';
import type { Endpoint } from '../shared/feature.ts';
import { call } from './call.ts';

// Features may not use useEffect or raw timers. These hooks replace them.

const reloads = new Set<() => void>();

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong';
}

export type QueryState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T };

/** Loads data, and reloads it after any action succeeds. Call `reload` to load it again at any other time. */
export function useQuery<I extends z.ZodType, O extends z.ZodType>(
  endpoint: Endpoint<I, O>,
  input: z.input<I>,
): QueryState<z.output<O>> & { reload: () => void } {
  const [state, setState] = useState<QueryState<z.output<O>>>({ status: 'loading' });
  const latestInput = useRef(input);
  latestInput.current = input;
  const latestLoad = useRef<(() => void) | null>(null);
  const key = JSON.stringify(input);

  useEffect(() => {
    let newest = 0;
    const load = () => {
      const mine = ++newest;
      call(endpoint, latestInput.current).then(
        (data) => {
          if (mine === newest) setState({ status: 'ready', data });
        },
        (error: unknown) => {
          if (mine === newest) setState({ status: 'error', message: messageOf(error) });
        },
      );
    };
    load();
    latestLoad.current = load;
    reloads.add(load);
    return () => {
      newest = -1;
      latestLoad.current = null;
      reloads.delete(load);
    };
  }, [endpoint, key]);

  return {
    ...state,
    reload: () => {
      latestLoad.current?.();
    },
  };
}

export type ActionResult<T> = { ok: true; data: T } | { ok: false };

/** Runs an action. `run` never throws; read `error` to show what went wrong. */
export function useAction<I extends z.ZodType, O extends z.ZodType>(endpoint: Endpoint<I, O>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (input: z.input<I>): Promise<ActionResult<z.output<O>>> => {
    setPending(true);
    setError(null);
    try {
      const data = await call(endpoint, input);
      for (const reload of reloads) reload();
      return { ok: true, data };
    } catch (caught) {
      setError(messageOf(caught));
      return { ok: false };
    } finally {
      setPending(false);
    }
  };

  return { run, pending, error };
}

/** Calls `tick` every `milliseconds` while the component is on the page. */
export function useInterval(tick: () => void, milliseconds: number): void {
  const latest = useRef(tick);
  latest.current = tick;
  useEffect(() => {
    const id = setInterval(() => {
      latest.current();
    }, milliseconds);
    return () => {
      clearInterval(id);
    };
  }, [milliseconds]);
}

/** Listens for a browser window event while the component is on the page. */
export function useWindowEvent<K extends keyof WindowEventMap>(
  name: K,
  listener: (event: WindowEventMap[K]) => void,
): void {
  const latest = useRef(listener);
  latest.current = listener;
  useEffect(() => {
    const handler = (event: WindowEventMap[K]) => {
      latest.current(event);
    };
    window.addEventListener(name, handler);
    return () => {
      window.removeEventListener(name, handler);
    };
  }, [name]);
}
