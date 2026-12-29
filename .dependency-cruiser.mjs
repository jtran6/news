// Import rules. Each comment is the fix shown to whoever broke the rule, looked up by the rule's unique name.
const CLIENT = '^src/(framework/client/|features/[^/]+/client/|app/client\\.tsx$)';
const SERVER = '^src/(framework/server/|features/[^/]+/server/|app/server\\.ts$)';
const SHARED = '^src/(framework/shared/|features/[^/]+/(shared/|feature\\.ts$))';
const packages = (...names) => `(^|/)node_modules/(@types/)?(${names.join('|')})(/|$)`;
const rule = (name, from, to, comment) => ({ name, severity: 'error', comment, from, to });

export default {
  forbidden: [
    rule(
      'framework-imports-product',
      { path: '^src/framework/' },
      { path: '^src/(features|app)/' },
      'Remove this import. The framework must work without any feature: have the feature pass the value in as an argument, usually through its feature.ts, client/index.tsx or server/index.ts.',
    ),
    rule(
      'feature-internals',
      { path: '^src/features/([^/]+)/' },
      { path: '^src/features/', pathNot: ['^src/features/$1/', '^src/features/[^/]+/feature\\.ts$'] },
      "Import from the other feature's feature.ts instead. If it isn't exported there, add it to that feature.ts.",
    ),
    rule(
      'feature-imports-app',
      { path: '^src/features/' },
      { path: '^src/app/' },
      'Remove this import. src/app only starts the program; move anything features need into src/framework.',
    ),
    rule(
      'app-imports-feature',
      { path: '^src/app/' },
      { path: '^src/features/' },
      'Remove this import. src/app finds features by filename: export the page from client/index.tsx or the routes from server/index.ts.',
    ),
    rule(
      'client-imports-server',
      { path: CLIENT },
      { path: SERVER },
      "Client code can't import server code. Call the server with useQuery or useAction and an endpoint from feature.ts. Move shared types to shared/.",
    ),
    rule(
      'server-imports-client',
      { path: SERVER },
      { path: CLIENT },
      "Server code can't import client code. Move shared types and pure functions to shared/.",
    ),
    rule(
      'client-imports-database',
      { path: CLIENT },
      { path: packages('pg') },
      "The database isn't available in the browser. Add an endpoint in feature.ts and call it with useQuery or useAction.",
    ),
    rule(
      'client-imports-node',
      { path: CLIENT },
      { dependencyTypes: ['core'] },
      "Node.js modules don't exist in the browser. Do this work in server/ and call it with useQuery or useAction.",
    ),
    rule(
      'server-imports-react',
      { path: SERVER },
      { path: packages('react', 'react-dom') },
      "React belongs in client/. Return plain data from the server and render it in client/.",
    ),
    rule(
      'shared-is-neutral',
      { path: SHARED },
      { path: [CLIENT, SERVER, packages('pg', 'react', 'react-dom')] },
      'Both sides load this file, so it may hold only types, schemas and pure functions. Move browser code to client/ and database code to server/.',
    ),
    rule(
      'shared-imports-node',
      { path: SHARED },
      { dependencyTypes: ['core'] },
      "Both sides load this file and Node.js modules don't exist in the browser. Move this code to server/.",
    ),
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: { extensions: ['.ts', '.tsx', '.js', '.json'], conditionNames: ['import', 'types', 'default'] },
  },
};
