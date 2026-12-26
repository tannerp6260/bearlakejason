import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { writeLegacyPages } from '../scripts/legacy-pages.mjs';
import { navigation } from '../src/data/navigation.ts';

test('old project URLs forward to the matching public pages with query and anchor', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'legacy-site-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const paths = navigation.map(item => item.href);
  await writeLegacyPages(dir, paths);
  for (const path of paths) {
    const html = await readFile(join(dir, path, 'index.html'), 'utf8');
    const target = 'https://bearlakejason.com' + path;
    assert.ok(html.includes(`location.replace("${target}" + location.search + location.hash)`));
    assert.ok(html.includes(`content="0;url=${target}"`));
    assert.match(html, /content="noindex"/);
    assert.doesNotMatch(html, /<form|googletagmanager|formspree/i);
  }
  await assert.rejects(writeLegacyPages(dir, ['//other.test/']));
});
