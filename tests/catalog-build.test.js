import test from 'node:test';
import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { buildCatalog } from '../scripts/build-catalog.js';

const ROOT = process.cwd();

test('buildCatalog validates all entries and emits catalog, search index, per-item JSONs, sitemap, and Atom feed', async () => {
  const stats = await buildCatalog(ROOT);
  assert.ok(stats.itemCount >= 8);
  assert.ok(stats.categoryCount >= 8);
  assert.ok(stats.collectionCount >= 3);

  const catalog = JSON.parse(
    await fsp.readFile(path.join(ROOT, 'web', 'public', 'data', 'catalog.json'), 'utf8')
  );
  assert.equal(catalog.items.length, stats.itemCount);
  // Ensure heavyweight markdown bodies are omitted from the top-level catalog.json
  for (const item of catalog.items) {
    assert.equal('descriptionMarkdown' in item, false);
  }

  const publicConfig = JSON.parse(
    await fsp.readFile(path.join(ROOT, 'web', 'public', 'data', 'config.json'), 'utf8')
  );
  assert.equal('token' in publicConfig, false);
  assert.equal(JSON.stringify(publicConfig).includes('ghp_'), false);

  const sitemap = await fsp.readFile(path.join(ROOT, 'web', 'public', 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /<urlset/);
  assert.match(sitemap, /orbital-telemetry-corpus/);

  const feed = await fsp.readFile(path.join(ROOT, 'web', 'public', 'feed.xml'), 'utf8');
  assert.match(feed, /<feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom">/);
  assert.match(feed, /Alpine Workstation/);
});
