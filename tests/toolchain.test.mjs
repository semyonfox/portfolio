import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const pinned = (name) =>
  read('pnpm-workspace.yaml').match(
    new RegExp(`^catalog:\\n(?:  .*\\n)*?  ${name}: (.+)$`, 'm'),
  )?.[1];

void test('the docker build image runs the pinned vite-plus version', () => {
  const image = read('Dockerfile').match(
    /^FROM ghcr\.io\/voidzero-dev\/vite-plus:([^@\s]+)/m,
  )?.[1];
  assert.equal(
    image,
    pinned('vite-plus'),
    'Dockerfile and pnpm-workspace.yaml pin different vite-plus versions. Bump the image tag and the catalog entries in the same PR.',
  );
});

// the vite override forces the catalog version onto vite-plus, which hides a mismatch from pnpm
void test('the vite catalog entry is the core vite-plus was built against', () => {
  const { dependencies } = JSON.parse(
    read('node_modules/vite-plus/package.json'),
  );
  assert.equal(
    pinned('vite'),
    dependencies.vite,
    'Set the vite catalog entry in pnpm-workspace.yaml to the version vite-plus depends on, then run vp install.',
  );
});
