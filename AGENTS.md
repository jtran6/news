# Working in this project

A news page for one AI engineer. It collects stories from the sources in `shared/sources.ts` and shows them on one page.

A web app: React in the browser, Node.js on the server, PostgreSQL for data, strict TypeScript throughout.
You edit files. You can't run commands: the checks run after you finish, and any errors come back to you.

## Where code goes

- `src/features/<name>/feature.ts`: name, page path and endpoints. The only file other features may import.
- `src/features/<name>/shared/`: types, zod schemas and pure functions used by both sides.
- `src/features/<name>/client/`: React. `index.tsx` exports `defineClient(feature, Page)`.
- `src/features/<name>/server/`: handlers and SQL. `index.ts` exports `defineServer(feature, { migrations, routes })`.
- `src/features/<name>/tests/`: files named `*.test.ts` or `*.test.tsx`.
- `verify/<name>.spec.ts`: browser scenarios for the feature.
- `src/framework/`: shared machinery. It never imports a feature.
- `src/app/`: starts the program and finds features by filename. Adding a feature needs no change here.

Follow `src/features/news` when adding anything.

## How the news feature works

- `server/collect.ts` visits every source at startup and every 30 minutes. `collect(db)` does it right away.
- Table `stories`: `id`, `source`, `title`, `url`, `published_at`. Newest first is `order by published_at desc, id desc`.
- `parseFeed` in `src/framework/server/feeds.ts` gives each entry a `description`: plain text, at most 300 characters, or null.
- Everything is on `/news`. A second page is an address such as `/news?page=top`: choose it in `NewsPage` from `window.location.search`,
  before any other hook, by returning one component or another. Link to it with a plain `<a href>`.
- `client/news-page.tsx` is long. Put a new part in its own file in `client/`, and its rules as pure functions in `shared/` with unit tests.
- A story that moves to a new address keeps its row. llama.cpp publishes many builds a day, so only its newest is stored.
- Table `source_checks`: `source`, `checked_at`, `updated_at` (last success, or null), `error` (null when it works).
- `shared/sources.ts` has each source's `id`, `name` and `topic`. The tables store the `id`; show the `name`.
- Stories come from other websites. Show them as plain text, and open links with `target="_blank" rel="noreferrer"`.
- The database returns dates as `Date`. Send them to the page as text with `.toISOString()`.

## How to do common things

- Read data: `query(url, { input, output })` in `feature.ts`, then `useQuery(endpoint, input)`.
  Call `reload()` on the result to load it again.
- Change data: `action(url, { input, output })` in `feature.ts`, then `useAction(endpoint)`. Queries reload by themselves.
- Show stored values straight from the query. Don't keep a second copy in `useState`, except text being edited.
- When an action fails, keep what the person typed: clear or close a form only if `result.ok`.
- Repeat something: `useInterval(tick, milliseconds)`.
- Listen to the browser: `useWindowEvent(name, listener)`.
- Tell the user something went wrong: `throw new UserError(message)` in a handler.
- Change a table: add a new migration with the next number. Never edit an existing one.
- Write a scenario: import `{ expect, test }` from `'../rules/scenario.ts'`. Each one starts with an empty database.
  Find things with `page.getByRole` and `page.getByLabel`, as a person would. Call `app.restart()` to restart the server.
- Scenarios have no internet. The app starts with these twelve sample stories, newest first, one hour apart:
  `OpenAI opens a new lab` (OpenAI, 1 hour old), `Show HN: A tiny LLM in your terminal` (Hacker News), `vLLM v9.1.0`,
  `Faster inference with smaller caches` (arXiv cs.CL), `DeepMind maps the ocean floor`, `Notes on prompt caching`
  (Simon Willison), `llama.cpp b9000`, `Agents that test their own code` (arXiv cs.AI), `A better weather model`
  (Google Research), `Why evals are hard` (Latent Space), `MLX v0.99.0`, `Open datasets for robots` (Hugging Face, 12 hours old).
- Each sample links to `https://example.com/` plus its title in the feed, such as `https://example.com/openai-opens-a-new-lab`.
  Check a link's `href`; clicking it fails without internet.
- The coding agent and AWS sources (`claude-code`, `opencode`, `qwen-code`, `antigravity`, `grok-build`, `amp`, `cursor`, `kiro`, `kiro-blog`,
  `aws-ml`, `aws-devops`) start without stories, so the page says `12 stories from 23 sources`.
- Two samples have a description: `OpenAI opens a new lab` has `<p>The lab opens in <b>May</b>. It studies small models. A third sentence follows.</p>`
  and `Notes on prompt caching` has `Caching saves money`. The others have none.
- The sample feeds also serve `${feeds.url}/my-feed`, which is not one of the app's sources. It holds `A story from my own feed`, 1 hour old.
- Change the samples with the `feeds` fixture: `feeds.publish('openai', { title, hoursAgo, url, description })`, `feeds.move('openai', title, url)`,
  `feeds.fail('openai')` and `feeds.recover('openai')`, using source ids. The app sees the change when it next collects, for example after `app.restart()`.
- Pass values to SQL as `$1`, `$2`, never inside the string.

## The look

`src/app/style.css` holds the theme: near-black, cyan and magenta, with monospace details. Use what is there before adding CSS.

- Plain `button`, `input`, `label`, `form`, `h1` and `ul` are already styled.
- Story list: `<ul className="stories">`; in each `<li>`, the link, then `<p className="meta">` with the source and age.
  Add `className="read"` to the `<li>` to dim it.
- Topic colour: `<span className="tag" data-topic="Labs">Labs</span>`, with any of the four topics.
- A dropdown, or any label beside its control: `<div className="field"><label htmlFor="size">Size</label><select id="size">…</select></div>`.
  Never put a dropdown inside its label: every option would become part of its name.
- A row of filters or buttons: `<div className="bar">`. A chosen button has `aria-pressed="true"`.
- `className="quiet"` for less important text, `className="warning"` for a source that failed, `role="alert"` for errors.
- Take colours from the variables at the top of the file. Never use colour alone to say something.

## Not allowed

- `useEffect` or raw timers in features.
- `any`, `as` (except `as const`), `!`, `@ts-ignore`, or comments that turn off lint.
- Skipping or focusing tests, or changing an approved scenario.
- Page errors, console errors or server crashes: any of them fails the scenario.
- Symlinks, or new packages.
- Editing the rules: `rules/`, `eslint.config.js`, `.dependency-cruiser.mjs`, `tsconfig.json`, `vite.config.ts`,
  `playwright.config.ts`, `jarvis.config.ts`, `package.json`, `package-lock.json` or this file.

Import with the file extension, for example `./note.ts`.
