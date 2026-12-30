import { expect, test } from '../rules/scenario.ts';

test('hiding LLAMA removes the llama.cpp story, lists llama, and Stop hiding brings it back', async ({ page, app }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const hideBox = page.getByLabel('Hide stories with', { exact: true });
  const hideButton = page.getByRole('button', { name: 'Hide word', exact: true });
  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  const hiddenWords = page.getByRole('list', { name: 'Hidden words', exact: true });
  const hiddenItems = hiddenWords.getByRole('listitem');

  await expect(hideBox).toBeVisible();
  await expect(hiddenWords).toHaveCount(0);
  await expect(items).toHaveCount(12);

  const searchBox = page.getByLabel('Search', { exact: true });
  const searchPosition = await searchBox.boundingBox();
  const hidePosition = await hideBox.boundingBox();
  const headlinesPosition = await headlines.boundingBox();
  if (searchPosition === null || hidePosition === null || headlinesPosition === null) {
    throw new Error('The search box, the hide box or the headline list has no position');
  }
  expect(hidePosition.y).toBeGreaterThan(searchPosition.y);
  expect(headlinesPosition.y).toBeGreaterThan(hidePosition.y);

  await hideBox.fill('  LLAMA  ');
  await hideButton.click();
  await expect(hideBox).toHaveValue('');
  await expect(hiddenItems).toHaveCount(1);
  await expect(hiddenItems.nth(0)).toContainText('llama');
  await expect(hiddenWords.getByRole('button', { name: 'Stop hiding llama', exact: true })).toBeVisible();
  await expect(items).toHaveCount(11);
  await expect(headlines.getByRole('link', { name: 'llama.cpp b9000', exact: true })).toHaveCount(0);
  await expect(headlines.getByRole('link', { name: 'OpenAI opens a new lab', exact: true })).toBeVisible();
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  await page.reload();
  await expect(hiddenItems).toHaveCount(1);
  await expect(hiddenWords.getByRole('button', { name: 'Stop hiding llama', exact: true })).toBeVisible();
  await expect(items).toHaveCount(11);
  await expect(headlines.getByRole('link', { name: 'llama.cpp b9000', exact: true })).toHaveCount(0);
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  await app.restart();
  await page.goto('/news');
  await expect(hiddenItems).toHaveCount(1);
  await expect(items).toHaveCount(11);
  await expect(headlines.getByRole('link', { name: 'llama.cpp b9000', exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'Stop hiding llama', exact: true }).click();
  await expect(hiddenWords).toHaveCount(0);
  await expect(items).toHaveCount(12);
  await expect(headlines.getByRole('link', { name: 'llama.cpp b9000', exact: true })).toBeVisible();

  await page.reload();
  await expect(hiddenWords).toHaveCount(0);
  await expect(items).toHaveCount(12);
  await expect(headlines.getByRole('link', { name: 'llama.cpp b9000', exact: true })).toBeVisible();
});

test('hidden words are listed alphabetically, duplicates change nothing, and hiding works with other filters', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const hideBox = page.getByLabel('Hide stories with', { exact: true });
  const hideButton = page.getByRole('button', { name: 'Hide word', exact: true });
  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  const hiddenWords = page.getByRole('list', { name: 'Hidden words', exact: true });
  const hiddenItems = hiddenWords.getByRole('listitem');

  await hideBox.fill('weather');
  await hideButton.click();
  await expect(hiddenItems).toHaveCount(1);
  await expect(items).toHaveCount(11);

  await hideBox.fill('  LLAMA ');
  await hideButton.click();
  await expect(hiddenItems).toHaveCount(2);
  await expect(items).toHaveCount(10);

  await hideBox.fill('OpenAI');
  await hideButton.click();
  await expect(hideBox).toHaveValue('');
  await expect(hiddenItems).toHaveCount(3);
  await expect(hiddenItems.nth(0)).toContainText('llama');
  await expect(hiddenItems.nth(1)).toContainText('openai');
  await expect(hiddenItems.nth(2)).toContainText('weather');
  await expect(hiddenWords.getByRole('button', { name: 'Stop hiding llama', exact: true })).toBeVisible();
  await expect(hiddenWords.getByRole('button', { name: 'Stop hiding openai', exact: true })).toBeVisible();
  await expect(hiddenWords.getByRole('button', { name: 'Stop hiding weather', exact: true })).toBeVisible();
  await expect(items).toHaveCount(9);
  await expect(headlines.getByRole('link', { name: 'A better weather model', exact: true })).toHaveCount(0);
  await expect(headlines.getByRole('link', { name: 'llama.cpp b9000', exact: true })).toHaveCount(0);
  await expect(headlines.getByRole('link', { name: 'OpenAI opens a new lab', exact: true })).toHaveCount(0);
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  await hideBox.fill(' llama ');
  await hideButton.click();
  await expect(hideBox).toHaveValue('');
  await expect(hiddenItems).toHaveCount(3);
  await expect(items).toHaveCount(9);

  await hideBox.fill('WEATHER');
  await hideButton.click();
  await expect(hideBox).toHaveValue('');
  await expect(hiddenItems).toHaveCount(3);
  await expect(items).toHaveCount(9);

  await page.reload();
  await expect(hiddenItems).toHaveCount(3);
  await expect(hiddenItems.nth(0)).toContainText('llama');
  await expect(hiddenItems.nth(1)).toContainText('openai');
  await expect(hiddenItems.nth(2)).toContainText('weather');
  await expect(items).toHaveCount(9);

  await page.getByRole('button', { name: 'Tools', exact: true }).click();
  await expect(items).toHaveCount(2);
  await expect(headlines.getByRole('link', { name: 'vLLM v9.1.0', exact: true })).toBeVisible();
  await expect(headlines.getByRole('link', { name: 'MLX v0.99.0', exact: true })).toBeVisible();
  await expect(headlines.getByRole('link', { name: 'llama.cpp b9000', exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByLabel('Search', { exact: true }).fill('open');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('Open datasets for robots');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();
});

test('an empty hide box is refused, % and _ hide literally, and words are at most 50 characters', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const hideBox = page.getByLabel('Hide stories with', { exact: true });
  const hideButton = page.getByRole('button', { name: 'Hide word', exact: true });
  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  const hiddenWords = page.getByRole('list', { name: 'Hidden words', exact: true });
  const hiddenItems = hiddenWords.getByRole('listitem');

  await hideButton.click();
  await expect(page.getByText('Type a word first')).toBeVisible();
  await page.reload();
  await expect(hiddenWords).toHaveCount(0);
  await expect(items).toHaveCount(12);

  await hideBox.fill('   ');
  await hideButton.click();
  await expect(page.getByText('Type a word first')).toBeVisible();
  await page.reload();
  await expect(hiddenWords).toHaveCount(0);
  await expect(items).toHaveCount(12);

  feeds.publish('openai', { title: '100% accurate forecast' });
  feeds.publish('openai', { title: '1000 accurate forecast' });
  feeds.publish('openai', { title: 'under_score release' });
  feeds.publish('openai', { title: 'underXscore release' });
  await app.restart();
  await page.goto('/news');
  await expect(page.getByText('16 stories from 23 sources')).toBeVisible();
  await expect(items).toHaveCount(16);

  await hideBox.fill('%');
  await hideButton.click();
  await expect(hideBox).toHaveValue('');
  await expect(hiddenItems).toHaveCount(1);
  await expect(hiddenWords.getByRole('button', { name: 'Stop hiding %', exact: true })).toBeVisible();
  await expect(items).toHaveCount(15);
  await expect(headlines.getByRole('link', { name: '100% accurate forecast', exact: true })).toHaveCount(0);
  await expect(headlines.getByRole('link', { name: '1000 accurate forecast', exact: true })).toBeVisible();
  await expect(headlines.getByRole('link', { name: 'under_score release', exact: true })).toBeVisible();

  await hideBox.fill('_');
  await hideButton.click();
  await expect(hideBox).toHaveValue('');
  await expect(hiddenItems).toHaveCount(2);
  await expect(hiddenWords.getByRole('button', { name: 'Stop hiding _', exact: true })).toBeVisible();
  await expect(items).toHaveCount(14);
  await expect(headlines.getByRole('link', { name: 'under_score release', exact: true })).toHaveCount(0);
  await expect(headlines.getByRole('link', { name: 'underXscore release', exact: true })).toBeVisible();
  await expect(headlines.getByRole('link', { name: '1000 accurate forecast', exact: true })).toBeVisible();

  await hideBox.fill('a'.repeat(60));
  await hideButton.click();
  await expect(hiddenItems).toHaveCount(3);
  await expect(hiddenWords.getByRole('button', { name: `Stop hiding ${'a'.repeat(50)}`, exact: true })).toBeVisible();
  await expect(items).toHaveCount(14);
  await expect(page.getByText('16 stories from 23 sources')).toBeVisible();

  await page.reload();
  await expect(hiddenItems).toHaveCount(3);
  await expect(hiddenWords.getByRole('button', { name: 'Stop hiding %', exact: true })).toBeVisible();
  await expect(hiddenWords.getByRole('button', { name: 'Stop hiding _', exact: true })).toBeVisible();
  await expect(hiddenWords.getByRole('button', { name: `Stop hiding ${'a'.repeat(50)}`, exact: true })).toBeVisible();
  await expect(items).toHaveCount(14);
  await expect(headlines.getByRole('link', { name: '100% accurate forecast', exact: true })).toHaveCount(0);
  await expect(headlines.getByRole('link', { name: 'under_score release', exact: true })).toHaveCount(0);
});

test('hidden words are left out before the newest 200 headlines are taken', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  for (let i = 1; i <= 201; i++) {
    feeds.publish('openai', { title: `Filler story number ${i}` });
  }
  for (let i = 1; i <= 201; i++) {
    feeds.publish('openai', { title: `Hidden story number ${i}` });
  }
  await app.restart();
  await page.goto('/news');

  await expect(page.getByText('414 stories from 23 sources')).toBeVisible();
  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  await expect(items).toHaveCount(200);
  await expect(items.nth(0)).toContainText('Hidden story number 201');

  await page.getByLabel('Hide stories with', { exact: true }).fill('Hidden');
  await page.getByRole('button', { name: 'Hide word', exact: true }).click();

  const hiddenWords = page.getByRole('list', { name: 'Hidden words', exact: true });
  await expect(hiddenWords.getByRole('listitem')).toHaveCount(1);
  await expect(hiddenWords.getByRole('button', { name: 'Stop hiding hidden', exact: true })).toBeVisible();
  await expect(items).toHaveCount(200);
  await expect(items.nth(0)).toContainText('Filler story number 201');
  await expect(items.nth(199)).toContainText('Filler story number 2');
  await expect(headlines.getByRole('link', { name: 'Hidden story number 201', exact: true })).toHaveCount(0);
  await expect(page.getByText('414 stories from 23 sources')).toBeVisible();

  await page.reload();
  await expect(hiddenWords.getByRole('listitem')).toHaveCount(1);
  await expect(items).toHaveCount(200);
  await expect(items.nth(0)).toContainText('Filler story number 201');
  await expect(items.nth(199)).toContainText('Filler story number 2');
});
