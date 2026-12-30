import { expect, test } from '../rules/scenario.ts';

test('sample stories show their first two sentences under the meta line, and stories without a description show none', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  await expect(items).toHaveCount(12);
  await expect(headlines.locator('p.quiet')).toHaveCount(2);

  const openai = items.filter({ hasText: 'OpenAI opens a new lab' });
  await expect(openai).toHaveCount(1);
  const openaiSummary = openai.locator('p.quiet');
  await expect(openaiSummary).toHaveCount(1);
  await expect(openaiSummary).toBeVisible();
  await expect(openaiSummary).toHaveText('The lab opens in May. It studies small models.');
  await expect(openai.getByText('A third sentence follows.', { exact: true })).toHaveCount(0);

  await expect(openai.locator('p.meta')).toBeVisible();
  const metaBox = await openai.locator('p.meta').boundingBox();
  const summaryBox = await openaiSummary.boundingBox();
  if (metaBox === null || summaryBox === null) throw new Error('The meta line or the summary has no position');
  expect(summaryBox.y).toBeGreaterThan(metaBox.y);

  const notes = items.filter({ hasText: 'Notes on prompt caching' });
  await expect(notes).toHaveCount(1);
  await expect(notes.locator('p.quiet')).toHaveCount(1);
  await expect(notes.locator('p.quiet')).toHaveText('Caching saves money');

  const mlx = items.filter({ hasText: 'MLX v0.99.0' });
  await expect(mlx).toHaveCount(1);
  await expect(mlx.locator('p.quiet')).toHaveCount(0);
});

test('a new story shows its first two sentences and cuts a long one at 200 characters', async ({ page, app, feeds }) => {
  feeds.publish('openai', {
    title: 'A bright idea',
    description: 'It works! Is it ready? A third sentence follows.',
  });
  feeds.publish('openai', {
    title: 'A long description',
    description: `${Array.from({ length: 45 }, () => 'word').join(' ')}. Second sentence follows.`,
  });
  await app.restart();
  await page.goto('/news');
  await expect(page.getByText('14 stories from 23 sources')).toBeVisible();

  const items = page.getByRole('list', { name: 'Headlines', exact: true }).getByRole('listitem');

  const bright = items.filter({ hasText: 'A bright idea' });
  await expect(bright).toHaveCount(1);
  await expect(bright.locator('p.quiet')).toHaveCount(1);
  await expect(bright.locator('p.quiet')).toHaveText('It works! Is it ready?');
  await expect(bright.getByText('A third sentence follows.', { exact: true })).toHaveCount(0);

  const longStory = items.filter({ hasText: 'A long description' });
  await expect(longStory).toHaveCount(1);
  await expect(longStory.locator('p.quiet')).toHaveCount(1);
  await expect(longStory.locator('p.quiet')).toHaveText(`${Array.from({ length: 40 }, () => 'word').join(' ')}…`);
  await expect(longStory.getByText('Second sentence follows.', { exact: true })).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('14 stories from 23 sources')).toBeVisible();
  await expect(bright.locator('p.quiet')).toHaveText('It works! Is it ready?');
  await expect(longStory.locator('p.quiet')).toHaveText(`${Array.from({ length: 40 }, () => 'word').join(' ')}…`);
});

test('a stored story without a summary gains one on the next collection and keeps the one it has', async ({ page, app, feeds }) => {
  feeds.publish('openai', { title: 'A story that gains a summary', url: 'https://example.com/gains-a-summary', hoursAgo: 1 });
  await app.restart();
  await page.goto('/news');
  await expect(page.getByText('13 stories from 23 sources')).toBeVisible();

  const item = page.getByRole('list', { name: 'Headlines', exact: true }).getByRole('listitem').filter({ hasText: 'A story that gains a summary' });
  await expect(item).toHaveCount(1);
  await expect(item.locator('p.quiet')).toHaveCount(0);

  feeds.publish('openai', {
    title: 'A story that gains a summary',
    url: 'https://example.com/gains-a-summary',
    hoursAgo: 1,
    description: 'First sentence here. Second sentence here. A third sentence follows.',
  });
  await app.restart();
  await page.reload();
  await expect(page.getByText('13 stories from 23 sources')).toBeVisible();
  await expect(item.locator('p.quiet')).toHaveCount(1);
  await expect(item.locator('p.quiet')).toHaveText('First sentence here. Second sentence here.');

  feeds.publish('openai', {
    title: 'A story that gains a summary',
    url: 'https://example.com/gains-a-summary',
    hoursAgo: 1,
    description: 'Changed first sentence. Changed second sentence.',
  });
  await app.restart();
  await page.reload();
  await expect(page.getByText('13 stories from 23 sources')).toBeVisible();
  await expect(item.locator('p.quiet')).toHaveText('First sentence here. Second sentence here.');
  await expect(item.getByText('Changed first sentence.', { exact: true })).toHaveCount(0);
});

test('search still looks at titles only, not at summaries', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const items = page.getByRole('list', { name: 'Headlines', exact: true }).getByRole('listitem');
  const openai = items.filter({ hasText: 'OpenAI opens a new lab' });
  await expect(openai.locator('p.quiet')).toHaveText('The lab opens in May. It studies small models.');

  const search = page.getByLabel('Search', { exact: true });
  await search.fill('small');
  await expect(items).toHaveCount(0);
  await expect(page.getByText('No headlines found for "small".')).toBeVisible();

  await search.fill('lab');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('OpenAI opens a new lab');
});
