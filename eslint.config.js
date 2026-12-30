import tseslint from 'typescript-eslint';
import jarvis from './rules/plugin.js';

const inBrowser = 'does not exist in the browser. Fix: do this work in server/ and call it with useQuery or useAction.';
const onServer = 'does not exist on the server. Fix: do this work in client/.';
const ban = (names, why) => ['error', ...names.map((name) => ({ name, message: `"${name}" ${why}` }))];

export default tseslint.config(
  {
    files: ['src/**/*.{ts,tsx}', 'verify/**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    plugins: { jarvis },
    // Comments can't change these rules; jarvis/no-suppressions also reports any that try.
    linterOptions: { noInlineConfig: true },
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/ban-ts-comment': 'off', // jarvis/no-suppressions covers it with a clearer fix
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/no-non-null-assertion': 'error',
      'jarvis/no-suppressions': 'error',
    },
  },
  {
    files: ['src/features/**/*.{ts,tsx}'],
    rules: { 'jarvis/no-effect': 'error', 'jarvis/no-raw-timers': 'error' },
  },
  {
    files: ['src/features/**/*.{ts,tsx}', 'src/framework/**/*.{ts,tsx}'],
    rules: { 'jarvis/no-hidden-imports': 'error' },
  },
  {
    files: ['src/**/client/**/*.{ts,tsx}'],
    rules: { 'jarvis/label-beside-select': 'error', 'no-restricted-globals': ban(['process', 'Buffer', '__dirname'], inBrowser) },
  },
  {
    files: ['src/**/server/**/*.{ts,tsx}'],
    rules: { 'no-restricted-globals': ban(['window', 'document', 'localStorage', 'sessionStorage'], onServer) },
  },
  {
    files: ['src/**/*.test.{ts,tsx}', 'verify/**/*.{ts,tsx}'],
    rules: { 'jarvis/no-skipped-tests': 'error' },
  },
  {
    files: ['verify/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\.\\./rules/scenario\\.ts$)',
              message:
                "Scenarios use the app only through the browser. Fix: import only { expect, test } from '../rules/scenario.ts', and act through page.",
            },
          ],
        },
      ],
    },
  },
);
