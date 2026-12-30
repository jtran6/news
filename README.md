# News

A cyberpunk news page for AI engineers that runs on your own computer. It collects headlines from AI labs, tools, coding
agents, communities and arXiv every 30 minutes.

![The news page, showing sample headlines with topic filters, search, and buttons to save and mark as read](docs/screenshot.png)

- Filter by topic or source, and search headlines.
- Save stories for later, and hide the ones you've read.
- See which sources are failing and when the news was last updated.
- No account, tracking or AI service. The app only contacts the sources it lists.

## Run it

You need [Node.js](https://nodejs.org) 24 or newer and [Docker](https://www.docker.com), which runs the PostgreSQL database.

```bash
npm ci
docker compose up -d --wait
npm run build
DATABASE_URL=postgresql://app@127.0.0.1:5433/news npm start
```

Then open <http://127.0.0.1:3000/news>. Set `PORT` to use another port.

To stop the database, run `docker compose down`. Your stories are kept; adding `-v` deletes them.

**The app has no login.** It only accepts connections from your own computer. Don't put it on the internet as it is.

## Choose your sources

- `src/features/news/shared/sources.ts` lists each source's name and topic.
- `src/features/news/server/addresses.ts` has their RSS or Atom addresses.
- `src/features/news/shared/keywords.ts` has the words that choose stories from Hacker News, the AWS blogs and arXiv.

A new source also needs a line in `rules/feeds.ts`, which holds the sample stories the browser tests use.

## Check your changes

```bash
npx tsc
npx eslint .
npx depcruise src
npx vitest run
```

The browser tests need the database running and the page built:

```bash
npx playwright install chromium
npm run build
JARVIS_PG_SOCKET=127.0.0.1 PGPORT=5433 npx playwright test --reporter=list
```

Each browser test makes its own database and never touches your stories.

## How it was built

Most features were written by a language model running locally, guided and checked by a framework called Nivo (once called
jarvis, a name some files still use). [AGENTS.md](AGENTS.md) has the instructions the model follows.

The app is React, Node.js, PostgreSQL and strict TypeScript. `src/framework` is shared machinery, `src/features/news` is the
news page, and `verify` has the browser tests.

## License

The code is under the [MIT License](LICENSE). Headlines belong to their publishers; the app stores only titles, links and dates.
