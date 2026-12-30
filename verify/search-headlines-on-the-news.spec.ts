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

test('search matches part of a word, ignores case and needs every word in any order', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 16 sources')).toBeVisible();

  const search = page.getByLabel('Search', { exact: true });
  await expect(search).toBeVisible();
  await expect(page.getByRole('list', { name: 'Headlines', exact: true })).toBeVisible();
  const countBox = await page.getByText('12 stories from 16 sources').boundingBox();
  const searchBox = await search.boundingBox();
  const listBox = await page.getByRole('list', { name: 'Headlines', exact: true }).boundingBox();
  if (countBox === null || searchBox === null || listBox === null) {
    throw new Error('The story count, the search box or the headline list has no position');
  }
  expect(searchBox.y).toBeGreaterThan(countBox.y);
  expect(listBox.y).toBeGreaterThan(searchBox.y);

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');

  await search.pressSequentially('infer');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('Faster inference with smaller caches');
  await expect(page.getByText('12 stories from 16 sources')).toBeVisible();

  await search.fill('INFER');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('Faster inference with smaller caches');

  await search.fill('caches smaller');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('Faster inference with smaller caches');

  await search.fill('infer prompt');
  await expect(items).toHaveCount(0);
  await expect(page.getByText('No headlines found for "infer prompt".')).toBeVisible();
  await expect(page.getByText('12 stories from 16 sources')).toBeVisible();

  await search.fill('   ');
  await expect(items).toHaveCount(12);

  await search.fill('');
  await expect(items).toHaveCount(12);

  await search.fill('a'.repeat(120));
  await expect(search).toHaveValue('a'.repeat(100));
  await search.fill('');
  await expect(items).toHaveCount(12);
});

test('search works with topic and source filters, keeps the text and survives a reload', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 16 sources')).toBeVisible();

  const search = page.getByLabel('Search', { exact: true });
  const source = page.getByLabel('Source', { exact: true });
  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');

  await search.fill('open');
  await expect(items).toHaveCount(2);
  await expect(items.filter({ hasText: 'OpenAI opens a new lab' })).toHaveCount(1);
  await expect(items.filter({ hasText: 'Open datasets for robots' })).toHaveCount(1);
  await expect.poll(() => new URL(page.url()).search).not.toBe('');
  await expect(page.getByText('12 stories from 16 sources')).toBeVisible();

  await page.getByRole('button', { name: 'Labs', exact: true }).click();
  await expect(search).toHaveValue('open');
  await expect(items).toHaveCount(2);

  await source.selectOption({ label: 'OpenAI' });
  await expect(search).toHaveValue('open');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('OpenAI opens a new lab');

  await source.selectOption({ label: 'All sources' });
  await expect(search).toHaveValue('open');
  await expect(items).toHaveCount(2);

  await page.getByRole('button', { name: 'Papers', exact: true }).click();
  await expect(search).toHaveValue('open');
  await expect(items).toHaveCount(0);
  await expect(page.getByText('No headlines found for "open".')).toBeVisible();

  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(search).toHaveValue('open');
  await expect(items).toHaveCount(2);

  await page.reload();
  await expect(search).toHaveValue('open');
  await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(2);
  await expect(page.getByText('12 stories from 16 sources')).toBeVisible();
});

test('search treats % and _ literally, and empty search keeps the old no-match message', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 16 sources')).toBeVisible();

  feeds.publish('openai', { title: '100% accurate forecast' });
  feeds.publish('openai', { title: '1000 accurate forecast' });
  feeds.publish('openai', { title: 'under_score release' });
  feeds.publish('openai', { title: 'underXscore release' });
  await app.restart();
  await page.goto('/news');

  await expect(page.getByText('16 stories from 16 sources')).toBeVisible();
  const search = page.getByLabel('Search', { exact: true });
  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');

  await search.fill('%');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('100% accurate forecast');

  await search.fill('_');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('under_score release');

  await search.fill('100% accurate');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('100% accurate forecast');

  await search.fill('zzzz');
  await expect(items).toHaveCount(0);
  await expect(page.getByText('No headlines found for "zzzz".')).toBeVisible();
  await expect(page.getByText('16 stories from 16 sources')).toBeVisible();

  await search.fill('   ');
  await expect(items).toHaveCount(16);

  await search.fill('');
  await expect(items).toHaveCount(16);

  const source = page.getByLabel('Source', { exact: true });
  await page.getByRole('button', { name: 'Labs', exact: true }).click();
  await expect(items).toHaveCount(8);
  await expect.poll(() => new URL(page.url()).search).not.toBe('');
  const labsAddress = page.url();

  await page.getByRole('button', { name: 'Tools', exact: true }).click();
  await expect(items).toHaveCount(3);
  await expect.poll(() => new URL(page.url()).search).not.toBe('');
  const toolsAddress = page.url();

  await source.selectOption({ label: 'vLLM' });
  await expect(items).toHaveCount(1);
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
  await expect(page.getByText('16 stories from 16 sources')).toBeVisible();
  await expect(items).toHaveCount(0);
});

test('search runs on the server over every story, then takes the newest 200 matches', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 16 sources')).toBeVisible();

  for (let i = 1; i <= 201; i++) {
    feeds.publish('openai', { title: `Searchable story number ${i}` });
  }
  for (let i = 1; i <= 201; i++) {
    feeds.publish('openai', { title: `Filler story number ${i}` });
  }
  await app.restart();
  await page.reload();

  await expect(page.getByText('414 stories from 16 sources')).toBeVisible();
  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  await expect(items).toHaveCount(200);
  await expect(items.nth(0)).toContainText('Filler story number 201');

  await page.getByLabel('Search', { exact: true }).fill('searchable');
  await expect(items).toHaveCount(200);
  await expect(items.nth(0)).toContainText('Searchable story number 201');
  await expect(items.nth(199)).toContainText('Searchable story number 2');
  await expect(headlines.getByRole('link', { name: 'Searchable story number 1', exact: true })).toHaveCount(0);
  await expect(page.getByText('414 stories from 16 sources')).toBeVisible();
});
