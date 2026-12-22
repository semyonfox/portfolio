import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readdirSync } from 'node:fs';

const root = new URL('../src/pages/', import.meta.url);

// the home page tells agents that any page is also available as markdown
void test('every page has a markdown version', () => {
  const missing = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.astro'))
    .map((file) =>
      file
        .replace(/(^|\/)index\.astro$/, '$1index.md.ts')
        .replace(/\.astro$/, '.md.ts'),
    )
    .filter((file) => !existsSync(new URL(encodeURI(file), root)))
    .map((file) => `src/pages/${file}`);
  assert.deepEqual(missing, [], 'Add these with markdownResponse().');
});
