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

test('a story that moves to a new address is listed once, with the new address', async ({ page, app, feeds }) => {
  feeds.move('latent-space', 'Why evals are hard', 'https://example.com/evals');
  await app.restart();
  await page.goto('/news');
  await expect(page.getByText('12 stories from 12 sources')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Why evals are hard' })).toHaveAttribute('href', 'https://example.com/evals');
});

test('two stories with the same title at different times are both listed', async ({ page, app, feeds }) => {
  feeds.publish('simon-willison', { title: 'Notes on prompt caching', url: 'https://example.com/part-two' });
  await app.restart();
  await page.goto('/news');
  await expect(page.getByRole('link', { name: 'Notes on prompt caching' })).toHaveCount(2);
});

test('only the newest llama.cpp build is listed, and other tools keep their releases', async ({ page, app, feeds }) => {
  feeds.publish('llama-cpp', { title: 'b9001', hoursAgo: 1 });
  feeds.publish('llama-cpp', { title: 'b9002' });
  feeds.publish('vllm', { title: 'v9.2.0' });
  await app.restart();
  await page.goto('/news');
  await expect(page.getByRole('link', { name: /^vLLM/ })).toHaveCount(2);
  await expect(page.getByRole('link', { name: /^llama\.cpp/ })).toHaveText(['llama.cpp b9002']);
});

test('a llama.cpp build that was read still makes way for a newer one', async ({ page, app, feeds }) => {
  await page.goto('/news');
  const read = page.getByRole('button', { name: 'Read llama.cpp b9000', exact: true });
  await read.click();
  await expect(read).toHaveAttribute('aria-pressed', 'true');
  feeds.publish('llama-cpp', { title: 'b9001' });
  await app.restart();
  await page.reload();
  await expect(page.getByRole('link', { name: /^llama\.cpp/ })).toHaveText(['llama.cpp b9001']);
});
