import { expect, test } from '../rules/scenario.ts';

test('headlines are listed newest first under the story count', async ({ page }) => {
  await page.goto('/news');
  const count = page.getByText('12 stories from 12 sources');
  await expect(count).toBeVisible();
  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  await expect(headlines).toBeVisible();

  const countBox = await count.boundingBox();
  const listBox = await headlines.boundingBox();
  if (countBox === null || listBox === null) throw new Error('The story count or headline list has no position');
  expect(listBox.y).toBeGreaterThan(countBox.y);

  const items = headlines.getByRole('listitem');
  await expect(items).toHaveCount(12);

  await expect(items.nth(0)).toContainText('OpenAI opens a new lab');
  await expect(items.nth(0)).toContainText('OpenAI');
  await expect(items.nth(0)).toContainText('Labs');
  await expect(items.nth(0)).toContainText('1h ago');

  await expect(items.nth(1)).toContainText('Show HN: A tiny LLM in your terminal');
  await expect(items.nth(1)).toContainText('Hacker News');
  await expect(items.nth(1)).toContainText('Community');
  await expect(items.nth(1)).toContainText('2h ago');

  await expect(items.nth(2)).toContainText('vLLM v9.1.0');
  await expect(items.nth(2)).toContainText('vLLM');
  await expect(items.nth(2)).toContainText('Tools');
  await expect(items.nth(2)).toContainText('3h ago');

  await expect(items.nth(3)).toContainText('Faster inference with smaller caches');
  await expect(items.nth(3)).toContainText('arXiv cs.CL');
  await expect(items.nth(3)).toContainText('Papers');
  await expect(items.nth(3)).toContainText('4h ago');

  await expect(items.nth(11)).toContainText('Open datasets for robots');
  await expect(items.nth(11)).toContainText('Hugging Face');
  await expect(items.nth(11)).toContainText('Labs');
  await expect(items.nth(11)).toContainText('12h ago');

  const firstLink = page.getByRole('link', { name: 'OpenAI opens a new lab', exact: true });
  await expect(firstLink).toBeVisible();
  await expect(firstLink).toHaveAttribute('href', 'https://example.com/openai-opens-a-new-lab');
  await expect(firstLink).toHaveAttribute('target', '_blank');
});

test('headline ages show just now, hours and days', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 12 sources')).toBeVisible();

  feeds.publish('openai', { title: 'Fresh story', hoursAgo: 0 });
  feeds.publish('deepmind', { title: 'Story from three hours ago', hoursAgo: 3 });
  feeds.publish('google-research', { title: 'Story from two days ago', hoursAgo: 48 });
  await app.restart();
  await page.reload();

  await expect(page.getByText('15 stories from 12 sources')).toBeVisible();
  const items = page.getByRole('list', { name: 'Headlines', exact: true }).getByRole('listitem');
  await expect(items).toHaveCount(15);
  await expect(items.nth(0)).toContainText('Fresh story');

  const fresh = items.filter({ hasText: 'Fresh story' });
  await expect(fresh).toHaveCount(1);
  await expect(fresh).toContainText('OpenAI');
  await expect(fresh).toContainText('Labs');
  await expect(fresh).toContainText('just now');

  const threeHours = items.filter({ hasText: 'Story from three hours ago' });
  await expect(threeHours).toHaveCount(1);
  await expect(threeHours).toContainText('Google DeepMind');
  await expect(threeHours).toContainText('Labs');
  await expect(threeHours).toContainText('3h ago');

  const twoDays = items.filter({ hasText: 'Story from two days ago' });
  await expect(twoDays).toHaveCount(1);
  await expect(twoDays).toContainText('Google Research');
  await expect(twoDays).toContainText('Labs');
  await expect(twoDays).toContainText('2d ago');
});

test('headlines with HTML are shown as plain text', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 12 sources')).toBeVisible();

  feeds.publish('openai', {
    title: '<b>Breaking</b> news from the lab',
    url: 'https://example.com/html-headline',
    hoursAgo: 0,
  });
  await app.restart();
  await page.reload();

  await expect(page.getByText('13 stories from 12 sources')).toBeVisible();
  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const item = headlines.getByRole('listitem').filter({ hasText: '<b>Breaking</b> news from the lab' });
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('OpenAI');
  await expect(item).toContainText('Labs');
  await expect(item).toContainText('just now');

  const link = headlines.getByRole('link', { name: '<b>Breaking</b> news from the lab', exact: true });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', 'https://example.com/html-headline');
  await expect(link).toHaveAttribute('target', '_blank');
});

test('only the newest 200 headlines are listed', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 12 sources')).toBeVisible();

  for (let i = 1; i <= 201; i++) {
    feeds.publish('openai', { title: `Headline number ${i}`, hoursAgo: 0 });
  }
  await app.restart();
  await page.reload();

  await expect(page.getByText('213 stories from 12 sources')).toBeVisible();
  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  await expect(items).toHaveCount(200);
  await expect(items.nth(0)).toContainText('Headline number 201');
  await expect(items.nth(199)).toContainText('Headline number 2');
  await expect(headlines.getByRole('link', { name: 'Headline number 2', exact: true })).toHaveCount(1);
  await expect(headlines.getByRole('link', { name: 'Headline number 1', exact: true })).toHaveCount(0);
});
