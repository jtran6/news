import { expect, test } from '../rules/scenario.ts';

test('stories are collected when the app starts', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByRole('heading', { name: 'News' })).toBeVisible();
  await expect(page.getByText('12 stories from 12 sources')).toBeVisible();
});

test('a restart adds new stories and keeps old ones once', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 12 sources')).toBeVisible();
  feeds.publish('openai', { title: 'A second story' });
  await app.restart();
  await page.reload();
  await expect(page.getByText('13 stories from 12 sources')).toBeVisible();
});

test('a failed source does not affect the others', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 12 sources')).toBeVisible();
  feeds.fail('openai');
  feeds.publish('mlx', { title: 'v1.0.0' });
  await app.restart();
  await page.reload();
  await expect(page.getByText('13 stories from 12 sources')).toBeVisible();
});
