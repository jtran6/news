import { expect, test } from '../rules/scenario.ts';

test('By topic is off at first and, when on, replaces Headlines with sections in topic order', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const byTopic = page.getByRole('button', { name: 'By topic', exact: true });
  const hideRead = page.getByRole('button', { name: 'Hide read', exact: true });
  await expect(page.locator('.bar').getByRole('button', { name: 'By topic', exact: true })).toBeVisible();
  await expect(byTopic).toBeVisible();
  await expect(byTopic).toHaveAttribute('aria-pressed', 'false');

  const hideReadBox = await hideRead.boundingBox();
  const byTopicBox = await byTopic.boundingBox();
  if (hideReadBox === null || byTopicBox === null) {
    throw new Error('The Hide read or By topic button has no position');
  }
  expect(byTopicBox.y > hideReadBox.y || (byTopicBox.y === hideReadBox.y && byTopicBox.x > hideReadBox.x)).toBe(true);

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  await expect(headlines).toBeVisible();
  const items = headlines.getByRole('listitem');
  await expect(items).toHaveCount(12);
  await expect(items.nth(0)).toContainText('OpenAI opens a new lab');
  await expect(items.nth(11)).toContainText('Open datasets for robots');

  await byTopic.click();
  await expect(byTopic).toHaveAttribute('aria-pressed', 'true');
  await expect(headlines).toHaveCount(0);

  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(4);
  const headingBoxes: number[] = [];
  for (const topic of ['Labs', 'Tools', 'Community', 'Papers']) {
    const heading = page.getByRole('heading', { name: topic, exact: true, level: 3 });
    await expect(heading).toBeVisible();
    const box = await heading.boundingBox();
    if (box === null) throw new Error(`The ${topic} heading has no position`);
    headingBoxes.push(box.y);
  }
  expect(headingBoxes[1] ?? -1).toBeGreaterThan(headingBoxes[0] ?? -1);
  expect(headingBoxes[2] ?? -1).toBeGreaterThan(headingBoxes[1] ?? -1);
  expect(headingBoxes[3] ?? -1).toBeGreaterThan(headingBoxes[2] ?? -1);

  await expect(page.getByRole('listitem')).toHaveCount(12);

  const labs = page.getByRole('list', { name: 'Labs', exact: true });
  const labsItems = labs.getByRole('listitem');
  await expect(labs).toBeVisible();
  await expect(labsItems).toHaveCount(4);
  for (const [index, title] of ['OpenAI opens a new lab', 'DeepMind maps the ocean floor', 'A better weather model', 'Open datasets for robots'].entries()) {
    await expect(labsItems.nth(index)).toContainText(title);
  }
  await expect(labs.getByRole('link', { name: 'OpenAI opens a new lab', exact: true })).toHaveAttribute('href', 'https://example.com/openai-opens-a-new-lab');
  const readButton = labs.getByRole('button', { name: 'Read OpenAI opens a new lab', exact: true });
  await expect(readButton).toHaveText('Mark read');
  await expect(readButton).toHaveAttribute('aria-pressed', 'false');
  await expect(labs.getByRole('button', { name: 'Save OpenAI opens a new lab', exact: true })).toHaveText('Save');

  const toolsItems = page.getByRole('list', { name: 'Tools', exact: true }).getByRole('listitem');
  await expect(toolsItems).toHaveCount(3);
  for (const [index, title] of ['vLLM v9.1.0', 'llama.cpp b9000', 'MLX v0.99.0'].entries()) {
    await expect(toolsItems.nth(index)).toContainText(title);
  }

  const communityItems = page.getByRole('list', { name: 'Community', exact: true }).getByRole('listitem');
  await expect(communityItems).toHaveCount(3);
  for (const [index, title] of ['Show HN: A tiny LLM in your terminal', 'Notes on prompt caching', 'Why evals are hard'].entries()) {
    await expect(communityItems.nth(index)).toContainText(title);
  }

  const papersItems = page.getByRole('list', { name: 'Papers', exact: true }).getByRole('listitem');
  await expect(papersItems).toHaveCount(2);
  for (const [index, title] of ['Faster inference with smaller caches', 'Agents that test their own code'].entries()) {
    await expect(papersItems.nth(index)).toContainText(title);
  }

  await byTopic.click();
  await expect(byTopic).toHaveAttribute('aria-pressed', 'false');
  await expect(headlines).toBeVisible();
  await expect(items).toHaveCount(12);
});

test('By topic is kept in the address as view=topics, survives a reload and an unknown view counts as off', async ({ page }) => {
  await page.goto('/news?view=topics');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();
  const byTopic = page.getByRole('button', { name: 'By topic', exact: true });
  await expect(byTopic).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('list', { name: 'Headlines', exact: true })).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Labs', exact: true })).toBeVisible();

  await page.goto('/news?view=not-a-view');
  await expect(byTopic).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('list', { name: 'Headlines', exact: true }).getByRole('listitem')).toHaveCount(12);

  await page.goto('/news');
  await expect(byTopic).toHaveAttribute('aria-pressed', 'false');
  await byTopic.click();
  await expect(byTopic).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => new URL(page.url()).searchParams.get('view')).toBe('topics');

  await page.reload();
  await expect(byTopic).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('list', { name: 'Headlines', exact: true })).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Labs', exact: true })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Papers', exact: true })).toBeVisible();
});

test('other filters still decide which stories appear in sections and topics without stories are left out', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const byTopic = page.getByRole('button', { name: 'By topic', exact: true });
  await byTopic.click();
  await expect(byTopic).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(4);

  await page.getByRole('button', { name: 'Papers', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Papers', exact: true, level: 3 })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Labs', exact: true, level: 3 })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Tools', exact: true, level: 3 })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Community', exact: true, level: 3 })).toHaveCount(0);
  const papersItems = page.getByRole('list', { name: 'Papers', exact: true }).getByRole('listitem');
  await expect(papersItems).toHaveCount(2);
  await expect(papersItems.nth(0)).toContainText('Faster inference with smaller caches');
  await expect(papersItems.nth(1)).toContainText('Agents that test their own code');
  await expect(page.getByRole('listitem')).toHaveCount(2);

  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(4);
  await expect(page.getByRole('listitem')).toHaveCount(12);

  const search = page.getByLabel('Search', { exact: true });
  await search.fill('open');
  await expect(page.getByRole('heading', { name: 'Labs', exact: true, level: 3 })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Tools', exact: true, level: 3 })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Community', exact: true, level: 3 })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Papers', exact: true, level: 3 })).toHaveCount(0);
  const labsItems = page.getByRole('list', { name: 'Labs', exact: true }).getByRole('listitem');
  await expect(labsItems).toHaveCount(2);
  await expect(labsItems.nth(0)).toContainText('OpenAI opens a new lab');
  await expect(labsItems.nth(1)).toContainText('Open datasets for robots');

  await search.fill('');
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(4);

  const source = page.getByLabel('Source', { exact: true });
  await source.selectOption({ label: 'OpenAI' });
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(1);
  await expect(labsItems).toHaveCount(1);
  await expect(labsItems.nth(0)).toContainText('OpenAI opens a new lab');

  await source.selectOption({ label: 'All sources' });
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(4);
  await expect(labsItems).toHaveCount(4);

  const readButton = page.getByRole('list', { name: 'Labs', exact: true }).getByRole('button', {
    name: 'Read OpenAI opens a new lab',
    exact: true,
  });
  await readButton.click();
  await expect(readButton).toHaveAttribute('aria-pressed', 'true');
  await expect(readButton).toHaveText('Read');

  await page.getByRole('button', { name: 'Hide read', exact: true }).click();
  await expect(labsItems).toHaveCount(3);
  await expect(labsItems.nth(0)).toContainText('DeepMind maps the ocean floor');
  await expect(page.getByRole('list', { name: 'Tools', exact: true }).getByRole('listitem')).toHaveCount(3);
  await expect(page.getByRole('list', { name: 'Papers', exact: true }).getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('listitem')).toHaveCount(11);
});
