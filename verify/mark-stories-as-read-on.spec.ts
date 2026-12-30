import { expect, test } from '../rules/scenario.ts';

test('the Read button marks a story read, dims it and can be undone without changing its saved state', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  const readButton = (title: string) => headlines.getByRole('button', { name: `Read ${title}`, exact: true });
  const saveButton = (title: string) => headlines.getByRole('button', { name: `Save ${title}`, exact: true });
  const hideRead = page.getByRole('button', { name: 'Hide read', exact: true });
  const savedOnly = page.getByRole('button', { name: 'Saved only', exact: true });

  await expect(items).toHaveCount(12);
  await expect(headlines.getByRole('button', { name: /^Read / })).toHaveCount(12);
  await expect(hideRead).toHaveAttribute('aria-pressed', 'false');
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'false');

  const item = items.filter({ hasText: 'OpenAI opens a new lab' });
  await expect(item).toHaveCount(1);
  await expect(item).not.toHaveClass(/read/);
  await expect(item.getByRole('button')).toHaveCount(2);
  await expect(item.getByRole('button').nth(0)).toHaveText('Mark read');
  await expect(item.getByRole('button').nth(0)).toHaveAttribute('aria-label', 'Read OpenAI opens a new lab');
  await expect(item.getByRole('button').nth(1)).toHaveText('Save');

  const read = readButton('OpenAI opens a new lab');
  await expect(read).toBeVisible();
  await expect(read).toHaveText('Mark read');
  await expect(read).toHaveAttribute('aria-pressed', 'false');

  await saveButton('OpenAI opens a new lab').click();
  await expect(saveButton('OpenAI opens a new lab')).toHaveText('Saved');
  await expect(saveButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');

  await read.click();
  await expect(read).toHaveText('Read');
  await expect(read).toHaveAttribute('aria-pressed', 'true');
  await expect(item).toHaveClass(/read/);
  await expect(items).toHaveCount(12);
  await expect(saveButton('OpenAI opens a new lab')).toHaveText('Saved');
  await expect(saveButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  await page.reload();
  await expect(read).toHaveText('Read');
  await expect(read).toHaveAttribute('aria-pressed', 'true');
  await expect(item).toHaveClass(/read/);
  await expect(saveButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');

  await read.click();
  await expect(read).toHaveText('Mark read');
  await expect(read).toHaveAttribute('aria-pressed', 'false');
  await expect(item).not.toHaveClass(/read/);
  await expect(saveButton('OpenAI opens a new lab')).toHaveText('Saved');
  await expect(saveButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');
});

test('clicking a headline opens it in a new tab and marks it as read', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  const readButton = (title: string) => headlines.getByRole('button', { name: `Read ${title}`, exact: true });
  const hideRead = page.getByRole('button', { name: 'Hide read', exact: true });

  const link = headlines.getByRole('link', { name: 'OpenAI opens a new lab', exact: true });
  await expect(link).toHaveAttribute('href', 'https://example.com/openai-opens-a-new-lab');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(readButton('OpenAI opens a new lab')).toHaveText('Mark read');
  await expect(readButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'false');

  const popupPromise = page.waitForEvent('popup');
  await link.click();
  const popup = await popupPromise;
  await popup.close();

  await expect(readButton('OpenAI opens a new lab')).toHaveText('Read');
  await expect(readButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');
  await expect(items.filter({ hasText: 'OpenAI opens a new lab' })).toHaveClass(/read/);
  await expect(items).toHaveCount(12);
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  await hideRead.click();
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(11);
  await expect(link).toHaveCount(0);

  await hideRead.click();
  await expect(hideRead).toHaveAttribute('aria-pressed', 'false');
  await expect(items).toHaveCount(12);
  await expect(readButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');
});

test('Hide read works with the other filters, survives a reload and uses its own empty message', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  const readButton = (title: string) => headlines.getByRole('button', { name: `Read ${title}`, exact: true });
  const saveButton = (title: string) => headlines.getByRole('button', { name: `Save ${title}`, exact: true });
  const hideRead = page.getByRole('button', { name: 'Hide read', exact: true });
  const savedOnly = page.getByRole('button', { name: 'Saved only', exact: true });
  const source = page.getByLabel('Source', { exact: true });
  const search = page.getByLabel('Search', { exact: true });

  await expect(page.locator('.bar').getByRole('button', { name: 'Hide read', exact: true })).toBeVisible();
  await expect(page.locator('.bar').getByRole('button', { name: 'Saved only', exact: true })).toBeVisible();
  await expect(hideRead).toHaveAttribute('aria-pressed', 'false');
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'false');
  await expect(items).toHaveCount(12);

  await readButton('OpenAI opens a new lab').click();
  await expect(readButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');
  await readButton('vLLM v9.1.0').click();
  await expect(readButton('vLLM v9.1.0')).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(12);

  await hideRead.click();
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(source.locator('option:checked')).toHaveText('All sources');
  await expect(search).toHaveValue('');
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'false');
  await expect(items).toHaveCount(10);
  await expect(headlines.getByRole('link', { name: 'OpenAI opens a new lab', exact: true })).toHaveCount(0);
  await expect(headlines.getByRole('link', { name: 'vLLM v9.1.0', exact: true })).toHaveCount(0);
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  await page.reload();
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(10);
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  await page.getByRole('button', { name: 'Tools', exact: true }).click();
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Tools', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText('llama.cpp b9000');
  await expect(items.nth(1)).toContainText('MLX v0.99.0');

  await source.selectOption({ label: 'vLLM' });
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(0);
  await expect(page.getByText('No unread stories match these filters.')).toBeVisible();
  await expect(page.getByText('No stories match these filters.')).toHaveCount(0);
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'false');
  await expect(search).toHaveValue('');

  await source.selectOption({ label: 'All sources' });
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(2);

  await search.fill('llama');
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Tools', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('llama.cpp b9000');

  await search.fill('zzzz');
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(0);
  await expect(page.getByText('No headlines found for "zzzz".')).toBeVisible();
  await expect(page.getByText('No unread stories match these filters.')).toHaveCount(0);

  await search.fill('');
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(2);

  await saveButton('MLX v0.99.0').click();
  await expect(saveButton('MLX v0.99.0')).toHaveAttribute('aria-pressed', 'true');
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');

  await savedOnly.click();
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(search).toHaveValue('');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('MLX v0.99.0');

  await readButton('MLX v0.99.0').click();
  await expect(items).toHaveCount(0);
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('No saved stories match these filters.')).toBeVisible();

  await savedOnly.click();
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'false');
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(items).toHaveCount(9);

  await search.fill('open');
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('Open datasets for robots');

  await hideRead.click();
  await expect(hideRead).toHaveAttribute('aria-pressed', 'false');
  await expect(search).toHaveValue('open');
  await expect(items).toHaveCount(2);
  await expect(readButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');

  await search.fill('');
  await expect(items).toHaveCount(12);
});

test('read marks survive a restart and Hide read is applied before the newest 200', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  const readButton = (title: string) => headlines.getByRole('button', { name: `Read ${title}`, exact: true });
  const hideRead = page.getByRole('button', { name: 'Hide read', exact: true });
  const search = page.getByLabel('Search', { exact: true });

  await readButton('OpenAI opens a new lab').click();
  await expect(readButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');

  feeds.publish('openai', { title: 'A second story' });
  await app.restart();
  await page.reload();

  await expect(page.getByText('13 stories from 23 sources')).toBeVisible();
  await expect(items).toHaveCount(13);
  await expect(readButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');
  await expect(readButton('OpenAI opens a new lab')).toHaveText('Read');
  await expect(readButton('A second story')).toHaveAttribute('aria-pressed', 'false');
  await expect(readButton('A second story')).toHaveText('Mark read');

  for (let i = 1; i <= 201; i++) {
    feeds.publish('vllm', { title: `vLLM Filler story number ${i}` });
  }
  await app.restart();
  await page.reload();

  await expect(page.getByText('214 stories from 23 sources')).toBeVisible();
  await expect(items).toHaveCount(200);
  await expect(items.nth(0)).toContainText('vLLM Filler story number 201');
  await expect(items.nth(199)).toContainText('vLLM Filler story number 2');

  await readButton('vLLM Filler story number 201').click();
  await expect(readButton('vLLM Filler story number 201')).toHaveAttribute('aria-pressed', 'true');
  await expect(items.filter({ hasText: 'vLLM Filler story number 201' })).toHaveClass(/read/);
  await expect(page.getByText('214 stories from 23 sources')).toBeVisible();

  await hideRead.click();
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(200);
  await expect(items.nth(0)).toContainText('vLLM Filler story number 200');
  await expect(items.nth(199)).toContainText('vLLM Filler story number 1');
  await expect(headlines.getByRole('link', { name: 'vLLM Filler story number 201', exact: true })).toHaveCount(0);
  await expect(page.getByText('214 stories from 23 sources')).toBeVisible();

  await search.fill('OpenAI opens');
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(0);
  await expect(page.getByText('No headlines found for "OpenAI opens".')).toBeVisible();

  await search.fill('');
  await expect(items).toHaveCount(200);
});
