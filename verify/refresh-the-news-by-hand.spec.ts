import { expect, test } from '../rules/scenario.ts';

test('Updated and Refresh sit between the count and the filters, and Refresh picks up new stories without a reload', async ({ page, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();
  await expect(page.getByText('Updated just now')).toBeVisible();

  const refresh = page.getByRole('button', { name: 'Refresh' });
  await expect(refresh).toBeEnabled();
  await expect(refresh).toHaveText(/^Refresh$/);
  await expect(page.getByRole('list', { name: 'Source problems', exact: true })).toHaveCount(0);

  const countBox = await page.getByText('12 stories from 23 sources').boundingBox();
  const updatedBox = await page.getByText('Updated just now').boundingBox();
  const refreshBox = await refresh.boundingBox();
  const filterBox = await page.getByRole('button', { name: 'All', exact: true }).boundingBox();
  if (countBox === null || updatedBox === null || refreshBox === null || filterBox === null) {
    throw new Error('The story count, the update time, the Refresh button or the filters has no position');
  }
  expect(updatedBox.y).toBeGreaterThan(countBox.y);
  expect(refreshBox.y).toBeGreaterThan(countBox.y);
  expect(filterBox.y).toBeGreaterThan(updatedBox.y);
  expect(filterBox.y).toBeGreaterThan(refreshBox.y);
  expect(refreshBox.y).toBeLessThan(updatedBox.y + updatedBox.height);
  expect(updatedBox.y).toBeLessThan(refreshBox.y + refreshBox.height);

  const postResolvers: Array<() => void> = [];
  const postGate = new Promise<void>((resolve) => {
    postResolvers.push(resolve);
  });
  await page.route('**/api/**', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    await postGate;
    await route.continue();
  });

  feeds.publish('openai', { title: 'A second story' });
  await refresh.click();
  await expect(refresh).toBeDisabled();
  await expect(refresh).toHaveText(/^Refreshing…$/);
  for (const resolve of postResolvers) resolve();
  await expect(refresh).toBeEnabled();
  await expect(refresh).toHaveText(/^Refresh$/);

  await expect(page.getByText('13 stories from 23 sources')).toBeVisible();
  await expect(page.getByRole('link', { name: 'A second story', exact: true })).toBeVisible();
  await expect(page.getByText('Updated just now')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Source problems', exact: true })).toHaveCount(0);
});

test('Refresh keeps the topic, source, search, Saved only and Hide read, and keeps saved and read marks', async ({ page, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  const readButton = (title: string) => headlines.getByRole('button', { name: `Read ${title}`, exact: true });
  const saveButton = (title: string) => headlines.getByRole('button', { name: `Save ${title}`, exact: true });
  const savedOnly = page.getByRole('button', { name: 'Saved only', exact: true });
  const hideRead = page.getByRole('button', { name: 'Hide read', exact: true });
  const source = page.getByLabel('Source', { exact: true });
  const search = page.getByLabel('Search', { exact: true });

  await saveButton('OpenAI opens a new lab').click();
  await expect(saveButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');
  await readButton('vLLM v9.1.0').click();
  await expect(readButton('vLLM v9.1.0')).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Labs', exact: true }).click();
  await source.selectOption({ label: 'OpenAI' });
  await search.fill('OpenAI');
  await savedOnly.click();
  await hideRead.click();
  await expect(page.getByRole('button', { name: 'Labs', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(source.locator('option:checked')).toHaveText('OpenAI');
  await expect(search).toHaveValue('OpenAI');
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('OpenAI opens a new lab');

  feeds.publish('openai', { title: 'OpenAI second lab' });
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByRole('button', { name: 'Refresh' })).toHaveText(/^Refresh$/);

  await expect(page.getByText('13 stories from 23 sources')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Labs', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(source.locator('option:checked')).toHaveText('OpenAI');
  await expect(search).toHaveValue('OpenAI');
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(hideRead).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('OpenAI opens a new lab');

  await savedOnly.click();
  await hideRead.click();
  await expect(items).toHaveCount(2);
  await expect(headlines.getByRole('link', { name: 'OpenAI opens a new lab', exact: true })).toBeVisible();
  await expect(headlines.getByRole('link', { name: 'OpenAI second lab', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'All', exact: true }).click();
  await source.selectOption({ label: 'All sources' });
  await search.fill('');
  await expect(items).toHaveCount(13);
  await expect(saveButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');
  await expect(readButton('vLLM v9.1.0')).toHaveAttribute('aria-pressed', 'true');
});

test('a refresh shows failed sources sorted, keeps their stories and updates the others, and recovery clears the warning', async ({ page, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Source problems', exact: true })).toHaveCount(0);

  feeds.fail('openai');
  feeds.fail('mlx');
  feeds.publish('vllm', { title: 'v9.2.0' });
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByRole('button', { name: 'Refresh' })).toHaveText(/^Refresh$/);

  await expect(page.getByText('13 stories from 23 sources')).toBeVisible();
  await expect(page.getByRole('link', { name: 'vLLM v9.2.0', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'OpenAI opens a new lab', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'MLX v0.99.0', exact: true })).toBeVisible();
  await expect(page.getByText('Updated just now')).toBeVisible();

  const problems = page.getByRole('list', { name: 'Source problems', exact: true });
  await expect(problems).toBeVisible();
  const countBox = await page.getByText('13 stories from 23 sources').boundingBox();
  const problemsBox = await problems.boundingBox();
  const filterBox = await page.getByRole('button', { name: 'All', exact: true }).boundingBox();
  if (countBox === null || problemsBox === null || filterBox === null) {
    throw new Error('The story count, the Source problems list or the filters has no position');
  }
  expect(problemsBox.y).toBeGreaterThan(countBox.y);
  expect(filterBox.y).toBeGreaterThan(problemsBox.y);

  const hasWarning = async (): Promise<boolean> => {
    const listClass = (await problems.getAttribute('class')) ?? '';
    if (listClass.split(/\s+/).includes('warning')) return true;
    return (await problems.locator('li.warning').count()) > 0;
  };
  await expect.poll(hasWarning).toBe(true);

  await expect(problems.getByRole('listitem')).toHaveCount(2);
  await expect(problems.getByRole('listitem').nth(0)).toHaveText('MLX: Answered with error 503. Last worked just now.');
  await expect(problems.getByRole('listitem').nth(1)).toHaveText('OpenAI: Answered with error 503. Last worked just now.');

  feeds.recover('openai');
  feeds.recover('mlx');
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByRole('button', { name: 'Refresh' })).toHaveText(/^Refresh$/);
  await expect(problems).toHaveCount(0);
  await expect(page.getByText('13 stories from 23 sources')).toBeVisible();
  await expect(page.getByText('Updated just now')).toBeVisible();
});

test('a source that fails on a restart shows a warning, and recovering it on the next restart clears it', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  feeds.fail('openai');
  await app.restart();
  await page.reload();

  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();
  await expect(page.getByText('Updated just now')).toBeVisible();
  await expect(page.getByRole('link', { name: 'OpenAI opens a new lab', exact: true })).toBeVisible();

  const problems = page.getByRole('list', { name: 'Source problems', exact: true });
  await expect(problems).toBeVisible();
  await expect(problems.getByRole('listitem')).toHaveCount(1);
  await expect(problems.getByRole('listitem').nth(0)).toHaveText('OpenAI: Answered with error 503. Last worked just now.');

  feeds.recover('openai');
  await app.restart();
  await page.reload();
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();
  await expect(problems).toHaveCount(0);
});
