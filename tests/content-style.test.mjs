import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// published copy is written without em dashes or semicolons, code is exempt
const banned = /[—;]/;
const root = new URL('../src/content/', import.meta.url).pathname;

function blankCode(source) {
  const blank = (match) => match.replace(/[^\n]/g, ' ');
  return source.replace(/```[\s\S]*?```/g, blank).replace(/`[^`\n]*`/g, blank);
}

void test('content prose has no em dashes or semicolons', () => {
  const hits = [];
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!/\.mdx?$/.test(file)) continue;
    const lines = blankCode(readFileSync(join(root, file), 'utf8')).split('\n');
    lines.forEach((line, index) => {
      if (banned.test(line)) hits.push(`src/content/${file}:${index + 1}`);
    });
  }
  assert.deepEqual(hits, []);
});

// templates wrap the prose above, so they need the same rule. semicolons are syntax there
void test('site templates and api docs have no em dashes', () => {
  const src = new URL('../src/', import.meta.url).pathname;
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(astro|tsx?|json)$/.test(file))
    .map((file) => `src/${file}`);
  const hits = [];
  for (const file of [...files, 'api/openapi.json']) {
    const path = new URL(`../${file}`, import.meta.url);
    readFileSync(path, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        if (/—|\\u2014|&mdash;/.test(line)) hits.push(`${file}:${index + 1}`);
      });
  }
  assert.deepEqual(hits, [], 'Use a comma, colon or full stop instead.');
});

void test('body does not open by repeating the frontmatter description', () => {
  const repeats = [];
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!/\.mdx?$/.test(file)) continue;
    const match = readFileSync(join(root, file), 'utf8').match(
      /^---\n([\s\S]*?)\n---\n([\s\S]*)$/,
    );
    const description = match?.[1].match(
      /^description:\s*(['"]?)(.*)\1\s*$/m,
    )?.[2];
    if (!description) continue;
    const firstParagraph = match[2]
      .trim()
      .split(/\n\s*\n/)[0]
      .trim();
    if (firstParagraph === description.trim())
      repeats.push(`src/content/${file}`);
  }
  assert.deepEqual(repeats, []);
});

// the openapi description kept promising stored chats after logging was removed
void test('api docs leave data handling to the privacy page', () => {
  for (const file of ['../api/openapi.json', '../src/data/chatApiDocs.ts']) {
    const claims = readFileSync(new URL(file, import.meta.url), 'utf8').match(
      /[^.'"]*\b(?:stores|stored|logged|logs|retained|raw IP)\b[^.'"]*/gi,
    );
    assert.equal(
      claims,
      null,
      `${file} describes data handling. State it in src/data/privacy.ts and link /privacy instead.`,
    );
  }
});
