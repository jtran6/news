import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { connect } from '../framework/server/db.ts';
import { ServerFeature } from '../framework/server/feature.ts';
import { createApp } from '../framework/server/http.ts';
import { startJobs } from '../framework/server/jobs.ts';

// Every feature folder with a server/index.ts is loaded here by itself.
async function findFeatures(): Promise<ServerFeature[]> {
  const root = path.join(import.meta.dirname, '../features');
  const features: ServerFeature[] = [];
  for (const name of readdirSync(root).sort()) {
    const file = path.join(root, name, 'server/index.ts');
    if (!existsSync(file)) continue;
    const module: unknown = await import(pathToFileURL(file).href);
    if (typeof module !== 'object' || module === null || !('default' in module) || !(module.default instanceof ServerFeature)) {
      throw new Error(`${name}/server/index.ts must export default defineServer(...)`);
    }
    features.push(module.default);
  }
  return features;
}

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('Set DATABASE_URL to a PostgreSQL address');
const port = Number(process.env['PORT'] ?? 3000);

const features = await findFeatures();
const db = connect(databaseUrl);
await db.migrate(
  features.flatMap(({ feature, migrations }) => migrations.map(({ id, sql }) => ({ id: `${feature.name}/${id}`, sql }))),
);

createApp({
  routes: features.flatMap((feature) => feature.routes),
  db,
  clientDir: path.join(import.meta.dirname, '../../dist'),
}).listen(port, '127.0.0.1', () => {
  console.log(`Listening on http://127.0.0.1:${port}`);
});

await startJobs(features.flatMap(({ jobs }) => jobs), db);
process.send?.('ready'); // scenarios wait for this, so the first stories are always there
