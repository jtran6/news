import { expect, test } from '../rules/scenario.ts';

test('coding agent stories are listed under Tools', async ({ page, app, feeds }) => {
  const stories: [source: string, published: string, shown: string][] = [
    ['claude-code', 'v2.1.358', 'Claude Code v2.1.358'],
    ['opencode', 'Persistent mode on more models', 'Persistent mode on more models'],
    ['qwen-code', 'Release v0.35.0', 'Qwen Code Release v0.35.0'],
    ['antigravity', 'Introducing Agent View', 'Introducing Agent View'],
    ['grok-build', 'Grok Build 2.0.31', 'Grok Build 2.0.31'],
    ['amp', 'Hot-Swappable Orbs', 'Hot-Swappable Orbs'],
    ['cursor', 'Voice Chat with Agents', 'Voice Chat with Agents'],
  ];
  for (const [source, title] of stories) feeds.publish(source, { title });
  feeds.publish('qwen-code', { title: 'Release v0.35.1-nightly.20261230' });
  await app.restart();
  await page.goto('/news');
  await expect(page.getByText('19 stories from 23 sources')).toBeVisible();
  await page.getByRole('button', { name: 'Tools', exact: true }).click();
  for (const [, , shown] of stories) await expect(page.getByRole('link', { name: shown, exact: true })).toBeVisible();
  await page.getByLabel('Source').selectOption({ label: 'Amp' });
  await expect(page.getByRole('link', { name: 'Hot-Swappable Orbs', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Voice Chat with Agents', exact: true })).toHaveCount(0);
});
