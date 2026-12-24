import { readFile, writeFile } from 'node:fs/promises';
import { defineConfig } from 'astro/config';
import { redirectLines } from './src/lib/links.js';

const json = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));

// Puts the admin's short links ahead of the fixed redirects in public/_redirects (the first match wins).
const shortLinks = {
  name: 'short-links',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const file = new URL('_redirects', dir);
      const lines = redirectLines(await json('./src/data/links.json'), await json('./src/data/site.json'));
      await writeFile(file, `# Short links from src/data/links.json (edit in /admin/links/)\n${lines.join('\n')}\n\n${await readFile(file, 'utf8')}`);
    },
  },
};

export default defineConfig({ site: 'https://www.aubreymasjid.org', trailingSlash: 'always', build: { format: 'directory' }, integrations: [shortLinks] });
