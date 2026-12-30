import { expect, test } from '../rules/scenario.ts';

test('Kiro and AWS stories are listed under Tools', async ({ page, app, feeds }) => {
  feeds.publish('kiro', { title: 'CLI: Themes and tabs' });
  feeds.publish('kiro-blog', { title: 'Introducing the validation agent' });
  feeds.publish('aws-ml', { title: 'Guardrails for agents in Amazon Bedrock' });
  feeds.publish('aws-devops', { title: 'A review pipeline for AI coding agents' });
  feeds.publish('aws-devops', { title: 'CloudFormation now supports stack aliases' });
  await app.restart();
  await page.goto('/news');
  await expect(page.getByText('16 stories from 16 sources')).toBeVisible();
  await page.getByRole('button', { name: 'Tools', exact: true }).click();
  for (const title of ['Kiro CLI: Themes and tabs', 'Introducing the validation agent', 'Guardrails for agents in Amazon Bedrock', 'A review pipeline for AI coding agents']) {
    await expect(page.getByRole('link', { name: title, exact: true })).toBeVisible();
  }
  await expect(page.getByText('CloudFormation now supports stack aliases')).toHaveCount(0);
  await page.getByLabel('Source').selectOption({ label: 'Kiro' });
  await expect(page.getByRole('link', { name: 'Kiro CLI: Themes and tabs', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Introducing the validation agent', exact: true })).toHaveCount(0);
});
