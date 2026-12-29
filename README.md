# News

A cyberpunk news page for one AI engineer, built with jarvis. It collects stories from twelve sources every 30 minutes.

```bash
node ~/code/jarvis/bin/jarvis.ts start ~/code/news
```

Then open <http://127.0.0.1:3000>. Sources are in `src/features/news/shared/sources.ts` and `server/addresses.ts`; the words that
choose Hacker News stories and papers are in `src/features/news/shared/keywords.ts`.
