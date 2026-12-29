import { defineConfig } from '@playwright/test';
import config from './jarvis.config.ts';

const output = process.env['JARVIS_OUTPUT'] ?? '.jarvis/verify';

export default defineConfig({
  testDir: 'verify',
  testMatch: '*.spec.ts',
  outputDir: `${output}/scenarios`,
  reporter: [['json', { outputFile: `${output}/playwright.json` }]],
  timeout: config.verify.scenarioTimeoutSeconds * 1000,
  globalTimeout: config.verify.totalTimeoutSeconds * 1000,
  expect: { timeout: 4000 },
  forbidOnly: true,
  retries: 0,
  workers: 3,
  fullyParallel: true,
  use: { actionTimeout: 5000, trace: 'on', screenshot: 'on', viewport: { width: 1000, height: 700 } },
});
