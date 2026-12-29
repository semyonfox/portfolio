// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://semyon.ie',
  // these projects were renamed
  redirects: {
    '/projects/tokentelemetry': '/projects/dagda',
    '/projects/swim-monitor': '/projects/blackfox',
    '/projects/foghlaim': '/projects/gaelbeo',
  },
  integrations: [preact(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
