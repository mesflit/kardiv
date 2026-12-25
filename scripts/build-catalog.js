#!/usr/bin/env node
/**
 * Kardiv Static Catalog Builder (runs locally and inside GitHub Actions).
 *
 * Responsibilities:
 * 1. Validates taxonomy.json, collections.json, and every item under catalog/items/.
 * 2. Rejects duplicate IDs, invalid taxonomy/tag refs, unsafe filenames, or malformed manifests.
 * 3. Validates Markdown files exist and contain no disallowed raw script tags.
 * 4. Emits optimized static artifacts under web/public/data/:
 *    - catalog.json          (lightweight listing payload — excludes full Markdown bodies)
 *    - search-index.json     (compact client-side search index)
 *    - items/<id>.json       (full per-item document loaded on demand)
 *    - config.json           (safe public config subset, zero credentials)
 * 5. Emits web/public/sitemap.xml and web/public/feed.xml (Atom 1.0).
 */

import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_CONFIG,
  applyEnvOverrides,
  mergeConfig,
  validateContentItem,
  validateManifest,
} from '../packages/shared/index.js';

const ROOT = process.cwd();
const CATALOG_DIR = path.join(ROOT, 'catalog');
const ITEMS_DIR = path.join(CATALOG_DIR, 'items');
const PUBLIC_DIR = path.join(ROOT, 'web', 'public');
const DATA_OUT_DIR = path.join(PUBLIC_DIR, 'data');

function xmlEscape(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function validateMarkdownSafety(md, label) {
  const warnings = [];
  if (/<script\b/i.test(md)) {
    throw new Error(`${label} contains a raw <script> tag, which is forbidden.`);
  }
  if (/javascript:/i.test(md)) {
    throw new Error(`${label} contains a disallowed javascript: URL scheme.`);
  }
  return warnings;
}

export async function buildCatalog(cwd = ROOT) {
  const rawCfg = JSON.parse(await fsp.readFile(path.join(cwd, 'kardiv.config.json'), 'utf8'));
  const config = applyEnvOverrides(mergeConfig(DEFAULT_CONFIG, rawCfg), process.env);

  const taxonomy = JSON.parse(await fsp.readFile(path.join(cwd, 'catalog', 'taxonomy.json'), 'utf8'));
  const collectionsDoc = JSON.parse(
    await fsp.readFile(path.join(cwd, 'catalog', 'collections.json'), 'utf8')
  );

  // Optional live fixture digests to hydrate demo split/direct entries with exact cryptographic digests
  let fixtureDigests = null;
  try {
    fixtureDigests = JSON.parse(
      await fsp.readFile(path.join(cwd, 'web', 'public', 'demo-assets', 'fixture-digests.json'), 'utf8')
    );
  } catch {
    fixtureDigests = null;
  }

  const itemFolders = (await fsp.readdir(path.join(cwd, 'catalog', 'items'), { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  const seenIds = new Set();
  const fullItems = [];

  for (const folder of itemFolders) {
    const dir = path.join(cwd, 'catalog', 'items', folder.name);
    const meta = JSON.parse(await fsp.readFile(path.join(dir, 'metadata.json'), 'utf8'));

    if (meta.id !== folder.name) {
      throw new Error(`Directory "${folder.name}" does not match metadata.id "${meta.id}".`);
    }
    if (seenIds.has(meta.id)) {
      throw new Error(`Duplicate content ID "${meta.id}".`);
    }
    seenIds.add(meta.id);

    // Hydrate local live fixture hashes if item references the generated fixture
    if (fixtureDigests) {
      for (const file of meta.files) {
        if (file.useDemoFixture === 'split') {
          file.filename = fixtureDigests.split.filename;
          file.size = fixtureDigests.split.size;
          file.sha256 = fixtureDigests.split.sha256;
          file.manifestUrl = fixtureDigests.split.manifestUrl;
          file.manifest = fixtureDigests.split.manifest;
        } else if (file.useDemoFixture === 'direct') {
          file.filename = fixtureDigests.direct.filename;
          file.size = fixtureDigests.direct.size;
          file.sha256 = fixtureDigests.direct.sha256;
          file.downloadUrl = fixtureDigests.direct.downloadUrl;
        }
      }
    }

    const validation = validateContentItem(meta, taxonomy, config);
    if (!validation.valid) {
      throw new Error(`Invalid metadata for "${meta.id}":\n  - ${validation.errors.join('\n  - ')}`);
    }

    for (const file of meta.files) {
      if (file.delivery === 'split' && file.manifest) {
        const mCheck = validateManifest(file.manifest, config);
        if (!mCheck.valid) {
          throw new Error(`Invalid manifest in "${meta.id}/${file.fileId}": ${mCheck.errors.join('; ')}`);
        }
      }
    }

    const readmePath = path.join(dir, 'README.md');
    const descriptionMarkdown = await fsp.readFile(readmePath, 'utf8');
    validateMarkdownSafety(descriptionMarkdown, `${meta.id}/README.md`);

    let changelogMarkdown = '';
    try {
      changelogMarkdown = await fsp.readFile(path.join(dir, 'CHANGELOG.md'), 'utf8');
      validateMarkdownSafety(changelogMarkdown, `${meta.id}/CHANGELOG.md`);
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }

    const totalSize = meta.files.reduce((sum, f) => sum + f.size, 0);
    const hasSplitFiles = meta.files.some((f) => f.delivery === 'split');

    fullItems.push({
      ...meta,
      totalSize,
      fileCount: meta.files.length,
      hasSplitFiles,
      descriptionMarkdown,
      changelogMarkdown,
    });
  }

  // Validate collections refer only to real items
  for (const col of collectionsDoc.collections) {
    for (const refId of col.itemIds) {
      if (!seenIds.has(refId)) {
        throw new Error(`Collection "${col.id}" references unknown item "${refId}".`);
      }
    }
  }

  // Validate relatedIds if present
  for (const item of fullItems) {
    for (const relId of item.relatedIds || []) {
      if (!seenIds.has(relId)) {
        throw new Error(`Item "${item.id}" references unknown related item "${relId}".`);
      }
    }
  }

  // Sort items newest updated first by default
  fullItems.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

  // Build tag frequency index
  const tagCounts = new Map();
  for (const item of fullItems) {
    for (const tag of item.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }
  const tags = Array.from(tagCounts.entries())
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));

  // Build category counts
  const categoriesWithCounts = taxonomy.categories.map((cat) => ({
    ...cat,
    itemCount: fullItems.filter((item) => item.categories.includes(cat.id)).length,
  }));

  // Lightweight catalog cards (omits long markdown & full chunk lists)
  const catalogSummaries = fullItems.map((item) => ({
    id: item.id,
    accessionCode: item.accessionCode || null,
    name: item.name,
    summary: item.summary,
    publisher: item.publisher,
    version: item.version || null,
    license: item.license,
    contentType: item.contentType || 'archive',
    categories: item.categories,
    subcategories: item.subcategories || [],
    tags: item.tags,
    coverImage: item.coverImage,
    uploadedAt: item.uploadedAt,
    updatedAt: item.updatedAt,
    releaseTag: item.releaseTag,
    featured: Boolean(item.featured),
    totalSize: item.totalSize,
    fileCount: item.fileCount,
    hasSplitFiles: item.hasSplitFiles,
    primaryDelivery: item.hasSplitFiles ? 'split' : 'direct',
    filenames: item.files.map((f) => f.filename),
  }));

  // Compact client-side search index
  const searchIndex = fullItems.map((item) => ({
    id: item.id,
    name: item.name,
    summary: item.summary,
    publisher: item.publisher,
    version: item.version || '',
    categories: item.categories,
    tags: item.tags,
    filenames: item.files.map((f) => f.filename),
    updatedAt: item.updatedAt,
    uploadedAt: item.uploadedAt,
    totalSize: item.totalSize,
    hasSplitFiles: item.hasSplitFiles,
  }));

  const dataOutDir = path.join(cwd, 'web', 'public', 'data');
  const itemsOutDir = path.join(dataOutDir, 'items');
  await fsp.mkdir(itemsOutDir, { recursive: true });

  const generatedAt = new Date().toISOString();

  await fsp.writeFile(
    path.join(dataOutDir, 'catalog.json'),
    JSON.stringify(
      {
        schemaVersion: 1,
        generatedAt,
        itemCount: catalogSummaries.length,
        categories: categoriesWithCounts,
        collections: collectionsDoc.collections,
        tags,
        items: catalogSummaries,
      },
      null,
      2
    )
  );

  await fsp.writeFile(
    path.join(dataOutDir, 'search-index.json'),
    JSON.stringify({
      schemaVersion: 1,
      generatedAt,
      documents: searchIndex,
    })
  );

  // Public read-only configuration subset (never exposes tokens or private workflow internals)
  await fsp.writeFile(
    path.join(dataOutDir, 'config.json'),
    JSON.stringify(
      {
        brand: config.brand,
        repository: config.repository,
        limits: {
          githubMaxAssetBytes: config.limits.githubMaxAssetBytes,
          defaultChunkSizeBytes: config.limits.defaultChunkSizeBytes,
          maxChunksPerFile: config.limits.maxChunksPerFile,
          maxFileSizeBytes: config.limits.maxFileSizeBytes,
          maxBrowserBlobFallbackBytes: config.limits.maxBrowserBlobFallbackBytes,
          downloadConcurrency: config.limits.downloadConcurrency,
          downloadRetryAttempts: config.limits.downloadRetryAttempts,
        },
        security: {
          allowedDownloadHosts: config.security.allowedDownloadHosts,
          allowSameOriginAssets: config.security.allowSameOriginAssets,
        },
      },
      null,
      2
    )
  );

  for (const item of fullItems) {
    await fsp.writeFile(path.join(itemsOutDir, `${item.id}.json`), JSON.stringify(item, null, 2));
  }

  // Generate sitemap.xml
  const baseUrl = config.repository.siteBaseUrl.replace(/\/+$/, '');
  const staticRoutes = [
    '/',
    '/#/browse',
    '/#/categories',
    '/#/tags',
    '/#/collections',
    '/#/recent',
    '/#/updated',
    '/#/about',
    '/#/docs',
    '/#/privacy',
    '/#/security',
    '/#/licenses',
    '/#/contact',
  ];
  const itemRoutes = fullItems.map((it) => ({
    loc: `${baseUrl}/#/item/${encodeURIComponent(it.id)}`,
    lastmod: it.updatedAt.slice(0, 10),
  }));

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${staticRoutes
  .map(
    (r) => `  <url>
    <loc>${xmlEscape(`${baseUrl}${r}`)}</loc>
    <lastmod>${generatedAt.slice(0, 10)}</lastmod>
  </url>`
  )
  .join('\n')}
${itemRoutes
  .map(
    (r) => `  <url>
    <loc>${xmlEscape(r.loc)}</loc>
    <lastmod>${r.lastmod}</lastmod>
  </url>`
  )
  .join('\n')}
</urlset>
`;
  await fsp.writeFile(path.join(cwd, 'web', 'public', 'sitemap.xml'), sitemapXml, 'utf8');

  // Generate Atom 1.0 feed.xml
  const feedXml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${xmlEscape(config.brand.name)} — Digital Archive</title>
  <subtitle>${xmlEscape(config.brand.tagline)}</subtitle>
  <link href="${xmlEscape(`${baseUrl}/feed.xml`)}" rel="self" />
  <link href="${xmlEscape(baseUrl)}" />
  <id>${xmlEscape(`${baseUrl}/feed.xml`)}</id>
  <updated>${generatedAt}</updated>
${fullItems
  .map(
    (item) => `  <entry>
    <title>${xmlEscape(item.name)}${item.version ? ` (${xmlEscape(item.version)})` : ''}</title>
    <link href="${xmlEscape(`${baseUrl}/#/item/${encodeURIComponent(item.id)}`)}" />
    <id>urn:kardiv:item:${xmlEscape(item.id)}:${xmlEscape(item.version || 'unversioned')}</id>
    <updated>${xmlEscape(item.updatedAt)}</updated>
    <published>${xmlEscape(item.uploadedAt)}</published>
    <author><name>${xmlEscape(item.publisher)}</name></author>
    <summary>${xmlEscape(item.summary)}</summary>
  </entry>`
  )
  .join('\n')}
</feed>
`;
  await fsp.writeFile(path.join(cwd, 'web', 'public', 'feed.xml'), feedXml, 'utf8');

  return {
    itemCount: fullItems.length,
    categoryCount: categoriesWithCounts.length,
    collectionCount: collectionsDoc.collections.length,
    tagCount: tags.length,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  buildCatalog(ROOT)
    .then((stats) => {
      console.log(
        `Built Kardiv static catalog: ${stats.itemCount} items, ${stats.categoryCount} categories, ${stats.collectionCount} collections, ${stats.tagCount} tags.`
      );
    })
    .catch((err) => {
      console.error(`Catalog build failed:\n${err.message}`);
      process.exit(1);
    });
}
