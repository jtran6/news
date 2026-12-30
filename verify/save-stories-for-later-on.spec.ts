import { expect, test } from '../rules/scenario.ts';

test('a story can be saved and unsaved with its Save button', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  const saveButton = (title: string) => headlines.getByRole('button', { name: `Save ${title}`, exact: true });

  await expect(items).toHaveCount(12);
  await expect(headlines.getByRole('button', { name: /^Save / })).toHaveCount(12);
  await expect(page.getByRole('button', { name: 'Saved only', exact: true })).toHaveAttribute('aria-pressed', 'false');

  const openaiSave = saveButton('OpenAI opens a new lab');
  await expect(openaiSave).toBeVisible();
  await expect(openaiSave).toHaveText('Save');
  await expect(openaiSave).toHaveAttribute('aria-pressed', 'false');

  await openaiSave.click();
  await expect(openaiSave).toHaveText('Saved');
  await expect(openaiSave).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();
  await expect(items).toHaveCount(12);

  await page.reload();
  await expect(openaiSave).toHaveText('Saved');
  await expect(openaiSave).toHaveAttribute('aria-pressed', 'true');

  await openaiSave.click();
  await expect(openaiSave).toHaveText('Save');
  await expect(openaiSave).toHaveAttribute('aria-pressed', 'false');
});

test('Saved only filters with topic, source and search and survives a reload', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  const saveButton = (title: string) => headlines.getByRole('button', { name: `Save ${title}`, exact: true });
  const savedOnly = page.getByRole('button', { name: 'Saved only', exact: true });
  const source = page.getByLabel('Source', { exact: true });
  const search = page.getByLabel('Search', { exact: true });

  for (const title of ['OpenAI opens a new lab', 'vLLM v9.1.0', 'Notes on prompt caching']) {
    await saveButton(title).click();
    await expect(saveButton(title)).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  await page.getByRole('button', { name: 'Labs', exact: true }).click();
  await expect(items).toHaveCount(4);
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'false');

  await savedOnly.click();
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Labs', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(source.locator('option:checked')).toHaveText('All sources');
  await expect(search).toHaveValue('');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('OpenAI opens a new lab');

  await source.selectOption({ label: 'OpenAI' });
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(1);

  await source.selectOption({ label: 'All sources' });
  await expect(items).toHaveCount(1);

  await page.getByRole('button', { name: 'Tools', exact: true }).click();
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('vLLM v9.1.0');

  await search.fill('prompt');
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Tools', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(0);

  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(search).toHaveValue('prompt');
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('Notes on prompt caching');

  await page.reload();
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(search).toHaveValue('prompt');
  await expect(items).toHaveCount(1);
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  await search.fill('open');
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(1);

  await savedOnly.click();
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'false');
  await expect(search).toHaveValue('open');
  await expect(items).toHaveCount(2);

  await search.fill('');
  await expect(items).toHaveCount(12);
});

test('Saved only shows the right empty message and unsaving removes a story from the list', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const items = headlines.getByRole('listitem');
  const saveButton = (title: string) => headlines.getByRole('button', { name: `Save ${title}`, exact: true });
  const savedOnly = page.getByRole('button', { name: 'Saved only', exact: true });
  const search = page.getByLabel('Search', { exact: true });

  await saveButton('OpenAI opens a new lab').click();
  await expect(saveButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');
  await saveButton('vLLM v9.1.0').click();
  await expect(saveButton('vLLM v9.1.0')).toHaveAttribute('aria-pressed', 'true');

  await savedOnly.click();
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(2);

  await search.fill('zzzz');
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(0);
  await expect(page.getByText('No headlines found for "zzzz".')).toBeVisible();
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  await search.fill('');
  await expect(items).toHaveCount(2);

  await saveButton('OpenAI opens a new lab').click();
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('vLLM v9.1.0');
  await expect(headlines.getByRole('link', { name: 'OpenAI opens a new lab', exact: true })).toHaveCount(0);

  await saveButton('vLLM v9.1.0').click();
  await expect(items).toHaveCount(0);
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('No saved stories match these filters.')).toBeVisible();
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  await savedOnly.click();
  await expect(savedOnly).toHaveAttribute('aria-pressed', 'false');
  await expect(items).toHaveCount(12);
});

test('saved stories survive a restart and a saved llama.cpp build is kept when a newer one arrives', async ({ page, app, feeds }) => {
  await page.goto('/news');
  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();

  const headlines = page.getByRole('list', { name: 'Headlines', exact: true });
  const saveButton = (title: string) => headlines.getByRole('button', { name: `Save ${title}`, exact: true });

  await saveButton('OpenAI opens a new lab').click();
  await expect(saveButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');

  feeds.publish('llama-cpp', { title: 'b9001', hoursAgo: 1 });
  await app.restart();
  await page.reload();

  await expect(page.getByText('12 stories from 23 sources')).toBeVisible();
  await expect(page.getByRole('link', { name: /^llama\.cpp/ })).toHaveText(['llama.cpp b9001']);
  await expect(saveButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');

  await saveButton('llama.cpp b9001').click();
  await expect(saveButton('llama.cpp b9001')).toHaveAttribute('aria-pressed', 'true');
  await expect(saveButton('llama.cpp b9001')).toHaveText('Saved');

  feeds.publish('llama-cpp', { title: 'b9002' });
  await app.restart();
  await page.reload();

  await expect(page.getByText('13 stories from 23 sources')).toBeVisible();
  await expect(page.getByRole('link', { name: /^llama\.cpp/ })).toHaveText(['llama.cpp b9002', 'llama.cpp b9001']);
  await expect(saveButton('llama.cpp b9001')).toHaveAttribute('aria-pressed', 'true');
  await expect(saveButton('llama.cpp b9001')).toHaveText('Saved');
  await expect(saveButton('llama.cpp b9002')).toHaveAttribute('aria-pressed', 'false');
  await expect(saveButton('llama.cpp b9002')).toHaveText('Save');
  await expect(saveButton('OpenAI opens a new lab')).toHaveAttribute('aria-pressed', 'true');
});
