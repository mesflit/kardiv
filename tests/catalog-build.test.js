import test from 'node:test';
import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildCatalog } from '../scripts/build-catalog.js';

const ROOT = process.cwd();

test('buildCatalog builds cleanly on the repository catalog and emits secret-free outputs', async () => {
  const stats = await buildCatalog(ROOT);
  assert.ok(stats.categoryCount >= 8);

  const catalog = JSON.parse(
    await fsp.readFile(path.join(ROOT, 'web', 'public', 'data', 'catalog.json'), 'utf8')
  );
  assert.equal(catalog.items.length, stats.itemCount);

  const publicConfig = JSON.parse(
    await fsp.readFile(path.join(ROOT, 'web', 'public', 'data', 'config.json'), 'utf8')
  );
  assert.equal('token' in publicConfig, false);
  assert.equal(JSON.stringify(publicConfig).includes('ghp_'), false);

  const sitemap = await fsp.readFile(path.join(ROOT, 'web', 'public', 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /<urlset/);

  const feed = await fsp.readFile(path.join(ROOT, 'web', 'public', 'feed.xml'), 'utf8');
  assert.match(feed, /<feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom">/);
});

test('buildCatalog validates and indexes a populated catalog with per-item JSON, sitemap, and feed', async () => {
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), 'kardiv-cat-'));
  try {
    await fsp.mkdir(path.join(tmp, 'catalog', 'items', 'sample-tool'), { recursive: true });
    await fsp.mkdir(path.join(tmp, 'web', 'public'), { recursive: true });
    await fsp.copyFile(path.join(ROOT, 'kardiv.config.json'), path.join(tmp, 'kardiv.config.json'));
    await fsp.copyFile(
      path.join(ROOT, 'catalog', 'taxonomy.json'),
      path.join(tmp, 'catalog', 'taxonomy.json')
    );
    await fsp.writeFile(
      path.join(tmp, 'catalog', 'collections.json'),
      JSON.stringify({ schemaVersion: 1, collections: [] })
    );
    await fsp.writeFile(
      path.join(tmp, 'catalog', 'items', 'sample-tool', 'metadata.json'),
      JSON.stringify({
        id: 'sample-tool',
        name: 'Sample Utility',
        summary: 'A clean test utility for verifying catalog build indexing.',
        publisher: 'Test Maintainer',
        version: '1.0.0',
        license: 'MIT',
        categories: ['applications'],
        tags: ['utility', 'test'],
        coverImage: './brand/mark.svg',
        uploadedAt: '2026-12-20T10:00:00Z',
        updatedAt: '2026-12-20T10:00:00Z',
        releaseTag: 'item/sample-tool/v1.0.0',
        releaseUrl: 'https://github.com/mesflit/kardiv/releases/tag/item%2Fsample-tool%2Fv1.0.0',
        files: [
          {
            fileId: 'sample-zip',
            label: 'Portable ZIP',
            filename: 'sample-utility-1.0.0.zip',
            size: 4096,
            mimeType: 'application/zip',
            sha256: 'a'.repeat(64),
            delivery: 'direct',
            downloadUrl:
              'https://github.com/mesflit/kardiv/releases/download/item%2Fsample-tool%2Fv1.0.0/sample-zip__sample-utility-1.0.0.zip',
          },
        ],
      })
    );
    await fsp.writeFile(
      path.join(tmp, 'catalog', 'items', 'sample-tool', 'README.md'),
      '## Install\nUnzip and run.\n'
    );

    const stats = await buildCatalog(tmp);
    assert.equal(stats.itemCount, 1);

    const catalog = JSON.parse(
      await fsp.readFile(path.join(tmp, 'web', 'public', 'data', 'catalog.json'), 'utf8')
    );
    assert.equal(catalog.items.length, 1);
    assert.equal('descriptionMarkdown' in catalog.items[0], false);

    const itemDetail = JSON.parse(
      await fsp.readFile(path.join(tmp, 'web', 'public', 'data', 'items', 'sample-tool.json'), 'utf8')
    );
    assert.match(itemDetail.descriptionMarkdown, /Unzip and run/);

    const feed = await fsp.readFile(path.join(tmp, 'web', 'public', 'feed.xml'), 'utf8');
    assert.match(feed, /Sample Utility/);
  } finally {
    await fsp.rm(tmp, { recursive: true, force: true });
  }
});
