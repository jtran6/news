import pg from 'pg';
import type { z } from 'zod';

export type Db = {
  /** Runs SQL and checks every returned row against `shape`. */
  rows<S extends z.ZodType>(shape: S, sql: string, values?: unknown[]): Promise<z.output<S>[]>;
  /** Runs SQL and returns the number of rows it changed. */
  run(sql: string, values?: unknown[]): Promise<number>;
};

export type Migration = { id: string; sql: string };

export function connect(url: string): Db & { migrate(all: Migration[]): Promise<void>; close(): Promise<void> } {
  const pool = new pg.Pool({ connectionString: url });
  return {
    async rows(shape, sql, values = []) {
      const result = await pool.query(sql, values);
      return result.rows.map((row: unknown) => shape.parse(row));
    },
    async run(sql, values = []) {
      const result = await pool.query(sql, values);
      return result.rowCount ?? 0;
    },
    async migrate(all) {
      const client = await pool.connect();
      try {
        await client.query('begin');
        await client.query('select pg_advisory_xact_lock(1)');
        await client.query('create table if not exists _migrations (id text primary key)');
        for (const { id, sql } of all) {
          const added = await client.query('insert into _migrations values ($1) on conflict do nothing', [id]);
          if (added.rowCount === 1) await client.query(sql);
        }
        await client.query('commit');
      } catch (error) {
        await client.query('rollback');
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}
