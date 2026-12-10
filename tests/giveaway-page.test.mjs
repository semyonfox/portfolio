import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const pagePath = 'src/pages/free-claude-credits.astro';
const page = readFileSync(pagePath, 'utf8');
const pageTemplate = page.split('<script>')[0].replace(/^---[\s\S]*?---/, '');

void test('giveaway page is unlisted and does not carry the spare key', () => {
  assert.match(page, /robots="noindex, nofollow"/);
  assert.equal(page.includes('import.meta.env'), false);
  assert.equal(page.includes('sk-ant'), false);
  assert.equal(page.includes('ANTHROPIC_GIVEAWAY_KEY'), false);
  assert.equal(page.includes('TURNSTILE_SECRET'), false);
  assert.equal(/\bAI\b/.test(page), false);
  assert.equal(pageTemplate.includes('—'), false);
  assert.equal(pageTemplate.includes(';'), false);
  assert.equal(existsSync('src/pages/free-claude-credits.md.ts'), false);
});

void test('navigation and crawler files skip the giveaway page', () => {
  const layout = readFileSync('src/layouts/Layout.astro', 'utf8');
  const navStart = layout.indexOf('const navLinks');
  const navEnd = layout.indexOf('];', navStart);
  const nav = layout.slice(navStart, navEnd);
  assert.equal(nav.includes('free-claude-credits'), false);
  assert.match(layout, /free-claude-credits/);

  const robots = readFileSync('public/robots.txt', 'utf8');
  assert.match(robots, /^Disallow: \/free-claude-credits$/m);
  assert.match(robots, /^Disallow: \/api\/giveaway$/m);

  const config = readFileSync('astro.config.mjs', 'utf8');
  assert.match(config, /free-claude-credits/);

  const nginx = readFileSync('nginx.conf', 'utf8');
  assert.match(nginx, /location = \/free-claude-credits\//);
  assert.match(nginx, /X-Robots-Tag "noindex, nofollow"/);
});

void test('example env files name the settings and do not hold a real key', () => {
  for (const file of ['.env.example', 'api/.env.example']) {
    const text = readFileSync(file, 'utf8');
    assert.match(
      text,
      /^ANTHROPIC_GIVEAWAY_KEY=your-spare-key-not-a-real-one$/m,
    );
    assert.match(text, /^TURNSTILE_SITE_KEY=your-turnstile-site-key$/m);
    assert.match(text, /^TURNSTILE_SECRET_KEY=your-turnstile-secret-key$/m);
    assert.equal(text.includes('sk-ant'), false);
  }
});

void test('giveaway route is registered and left out of the public API catalog', () => {
  const api = readFileSync('api/src/main.rs', 'utf8');
  assert.match(api, /\.route\(\s*"\/api\/giveaway"/);
  const openapi = readFileSync('api/openapi.json', 'utf8');
  assert.equal(openapi.includes('/api/giveaway'), false);
  const catalog = readFileSync('public/.well-known/api-catalog', 'utf8');
  assert.equal(catalog.includes('/api/giveaway'), false);
});
