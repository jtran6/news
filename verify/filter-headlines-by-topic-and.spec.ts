import { expect, test } from '../rules/scenario.ts';

/** The name of the address entry whose value changed between two addresses. */
function changedParam(before: string, after: string): string {
  const from = new URL(before).searchParams;
  const to = new URL(after).searchParams;
  for (const key of to.keys()) {
    if (from.get(key) !== to.get(key)) return key;
  }
  return '';
}

test('topic buttons and the source menu filter headlines between the count and the list', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const allButton = page.getByRole('button', { name: 'All', exact: true });
  const labsButton = page.getByRole('button', { name: 'Labs', exact: true });
  const toolsButton = page.getByRole('button', { name: 'Tools', exact: true });
  const communityButton = page.getByRole('button', { name: 'Community', exact: true });
  const papersButton = page.getByRole('button', { name: 'Papers', exact: true });
  await expect(allButton).toBeVisible();
  await expect(labsButton).toBeVisible();
  await expect(toolsButton).toBeVisible();
  await expect(communityButton).toBeVisible();
  await expect(papersButton).toBeVisible();
  await expect(allButton).toHaveAttribute('aria-pressed', 'true');
  await expect(labsButton).toHaveAttribute('aria-pressed', 'false');
  await expect(toolsButton).toHaveAttribute('aria-pressed', 'false');
  await expect(communityButton).toHaveAttribute('aria-pressed', 'false');
  await expect(papersButton).toHaveAttribute('aria-pressed', 'false');

  const source = page.getByLabel('Source', { exact: true });
  await expect(source).toBeVisible();
  await expect(source.locator('option')).toHaveCount(24);
  await expect(source.locator('option').first()).toHaveText('All sources');
  await expect(source.locator('option', { hasText: 'OpenAI' })).toHaveCount(1);
  await expect(source.locator('option', { hasText: 'arXiv cs.AI' })).toHaveCount(1);

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  await expect(headlines).toBeVisible();
  const countBox = await page.getByText('12 stories from 23 sources').boundingBox();
  const filterBox = await allButton.boundingBox();
  const listBox = await headlines.boundingBox();
  if (countBox === null || filterBox === null || listBox === null) {
    throw new Error('The story count, the filters or the headline list has no position');
  }
  expect(filterBox.y).toBeGreaterThan(countBox.y);
  expect(listBox.y).toBeGreaterThan(filterBox.y);

  const items = headlines.getByRole('listitem');
  await expect(items).toHaveCount(12);

  await labsButton.click();
  await expect(labsButton).toHaveAttribute('aria-pressed', 'true');
  await expect(allButton).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();
  await expect(items).toHaveCount(4);
  for (const title of ['OpenAI opens a new lab', 'DeepMind maps the ocean floor', 'A better weather model', 'Open datasets for robots']) {
    await expect(items.filter({ hasText: title })).toHaveCount(1);
  }
  await expect(source.locator('option')).toHaveCount(5);
  await expect(source.locator('option').first()).toHaveText('All sources');
  for (const name of ['Google DeepMind', 'Google Research', 'Hugging Face', 'OpenAI']) {
    await expect(source.locator('option', { hasText: name })).toHaveCount(1);
  }

  await source.selectOption({ label: 'OpenAI' });
  await expect(source.locator('option:checked')).toHaveText('OpenAI');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('OpenAI opens a new lab');

  await source.selectOption({ label: 'All sources' });
  await expect(source.locator('option:checked')).toHaveText('All sources');
  await expect(items).toHaveCount(4);

  await toolsButton.click();
  await expect(toolsButton).toHaveAttribute('aria-pressed', 'true');
  await expect(labsButton).toHaveAttribute('aria-pressed', 'false');
  await expect(source.locator('option:checked')).toHaveText('All sources');
  await expect(source.locator('option')).toHaveCount(15);
  await expect(source.locator('option').first()).toHaveText('All sources');
  for (const name of ['MLX', 'llama.cpp', 'vLLM']) {
    await expect(source.locator('option', { hasText: name })).toHaveCount(1);
  }
  await expect(items).toHaveCount(3);
  await expect(items.filter({ hasText: 'vLLM v9.1.0' })).toHaveCount(1);
  await expect(items.filter({ hasText: 'llama.cpp b9000' })).toHaveCount(1);
  await expect(items.filter({ hasText: 'MLX v0.99.0' })).toHaveCount(1);
});

test('filters are kept in the address after a reload and unknown values fall back to All', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const papersButton = page.getByRole('button', { name: 'Papers', exact: true });
  const source = page.getByLabel('Source', { exact: true });
  await papersButton.click();
  await source.selectOption({ label: 'arXiv cs.AI' });

  const items = page.getByRole('list', { name: 'Headlines', exact: true }).getByRole('listitem');
  await expect(papersButton).toHaveAttribute('aria-pressed', 'true');
  await expect(source.locator('option:checked')).toHaveText('arXiv cs.AI');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('Agents that test their own code');
  await expect.poll(() => new URL(page.url()).search).not.toBe('');

  await page.reload();
  await expect(papersButton).toHaveAttribute('aria-pressed', 'true');
  await expect(source.locator('option:checked')).toHaveText('arXiv cs.AI');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('Agents that test their own code');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const unknown = new URL(page.url());
  for (const key of [...unknown.searchParams.keys()]) unknown.searchParams.set(key, 'No such value');
  await page.goto(unknown.toString());
  await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(source.locator('option:checked')).toHaveText('All sources');
  await expect(source.locator('option')).toHaveCount(24);
  await expect(items).toHaveCount(12);
});

test('filtering happens before the newest 200 are taken', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  for (let i = 1; i <= 201; i++) {
    feeds.publish('vllm', { title: `Tool story number ${i}`, hoursAgo: 0 });
  }
  await app.restart();
  await page.reload();

  await expect(page.getByText('213 stories from 23 sources')).toBeVisible();
  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  await expect(items).toHaveCount(200);
  await expect(items.nth(0)).toContainText('Tool story number 201');
  await expect(items.nth(199)).toContainText('Tool story number 2');

  await page.getByRole('button', { name: 'Labs', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Labs', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('213 stories from 23 sources')).toBeVisible();
  await expect(items).toHaveCount(4);
  for (const title of ['OpenAI opens a new lab', 'DeepMind maps the ocean floor', 'A better weather model', 'Open datasets for robots']) {
    await expect(items.filter({ hasText: title })).toHaveCount(1);
  }
});

test('a topic with a source from another topic shows no matching stories', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const source = page.getByLabel('Source', { exact: true });
  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });

  await page.getByRole('button', { name: 'Labs', exact: true }).click();
  await expect(headlines.getByRole('listitem')).toHaveCount(4);
  await expect.poll(() => new URL(page.url()).search).not.toBe('');
  const labsAddress = page.url();

  await page.getByRole('button', { name: 'Tools', exact: true }).click();
  await expect(headlines.getByRole('listitem')).toHaveCount(3);
  await expect.poll(() => new URL(page.url()).search).not.toBe('');
  const toolsAddress = page.url();

  await source.selectOption({ label: 'vLLM' });
  await expect(headlines.getByRole('listitem')).toHaveCount(1);
  await expect.poll(() => new URL(page.url()).search).not.toBe('');
  const toolsVllmAddress = page.url();

  const topicParam = changedParam(labsAddress, toolsAddress);
  const sourceParam = changedParam(toolsAddress, toolsVllmAddress);
  if (topicParam === '' || sourceParam === '') {
    throw new Error('The address did not record a topic and a source separately');
  }
  const mismatched = new URL(labsAddress);
  mismatched.searchParams.set(sourceParam, new URL(toolsVllmAddress).searchParams.get(sourceParam) ?? '');
  await page.goto(mismatched.toString());

  await expect(page.getByText('No stories match these filters.')).toBeVisible();
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();
  await expect(headlines.getByRole('listitem')).toHaveCount(0);
});
