import { defineConfig } from 'vite-plus';

export default defineConfig({
  lint: {
    jsPlugins: [
      { name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' },
      { name: 'portfolio', specifier: './tools/lint/plugin.mjs' },
    ],
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
      'portfolio/query-dom-on-page-load': 'error',
    },
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: [
      'public/games/after-midnight/Build/**',
      'public/games/network-rush/**',
    ],
  },
  fmt: {
    semi: true,
    singleQuote: true,
    tabWidth: 2,
    trailingComma: 'all',
    printWidth: 80,
    sortPackageJson: false,
    ignorePatterns: [
      // oxfmt only learned astro files in vite-plus 1.11, and no page has been
      // formatted with it yet
      '**/*.astro',
      'public/games/network-rush/**',
      'public/games/after-midnight/**',
    ],
  },
});
