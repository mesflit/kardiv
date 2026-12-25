#!/usr/bin/env node
/**
 * Kardiv Administrator CLI
 *
 * Commands:
 *   kardiv init [--owner <owner>] [--repo <repo>]
 *   kardiv validate [path-to-metadata.json]
 *   kardiv publish <file...> --id <id> --version <ver> [--dry-run] [--chunk-size <bytes>]
 *   kardiv update <id> --version <ver> [--file <path>] [--dry-run]
 *   kardiv rollback <id> --to <version>
 *   kardiv remove <id> [--delete-release]
 *   kardiv verify [id] [--remote]
 *   kardiv list [--category <id>] [--json]
 *   kardiv ingest --url <https-url> --out <path> [--sha256 <hex>]
 */

import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {
  DEFAULT_CONFIG,
  buildGitHubAssetDownloadUrl,
  buildManifestFilename,
  buildPhysicalAssetName,
  buildReleaseTag,
  formatBytes,
  isValidContentId,
  isValidVersion,
  redactSecrets,
  sanitizeFilename,
  validateContentItem,
  validateManifest,
} from '../../shared/index.js';
import {
  getGitHubToken,
  listCatalogItemDirs,
  loadProjectConfig,
  loadTaxonomy,
  parseFlags,
} from '../src/context.js';
import { prepareFileForPublish } from '../src/chunker.js';
import { GitHubReleaseClient } from '../src/github-api.js';
import { safeDownloadUrlToFile } from '../src/ingest.js';

function printHelp() {
  console.log(`
Kardiv CLI v1.0.0 — Open Archival Publishing & Verification Tool

Usage:
  kardiv <command> [arguments] [options]

Commands:
  init        Scaffold kardiv.config.json and catalog directories
  validate    Validate all catalog entries (or a single metadata JSON file)
  publish     Hash, split if needed, stage to draft GitHub Release, verify, and publish
  update      Publish a new version for an existing catalog entry (preserving previous versions)
  rollback    Point an item's active metadata back to a previously published version
  remove      Unpublish/archive an item from the catalog (and optionally remove its GitHub Release)
  verify      Verify catalog metadata, manifests, and optionally live GitHub Release assets
  list        List catalog entries with sizes, versions, and delivery modes
  ingest      Securely download a file from an allowlisted HTTPS source (SSRF-protected)

Environment:
  KARDIV_GITHUB_TOKEN   Minimal-scope GitHub PAT (contents: write) — never logged or stored in web builds
  KARDIV_REPO_OWNER     Override repository owner from kardiv.config.json
  KARDIV_REPO_NAME      Override repository name from kardiv.config.json
`.trim());
}

async function cmdInit(flags, cwd) {
  const owner = typeof flags.owner === 'string' ? flags.owner : DEFAULT_CONFIG.repository.owner;
  const repo = typeof flags.repo === 'string' ? flags.repo : DEFAULT_CONFIG.repository.name;
  const cfgPath = path.join(cwd, 'kardiv.config.json');

  await fsp.mkdir(path.join(cwd, 'catalog', 'items'), { recursive: true });
  const nextConfig = {
    ...DEFAULT_CONFIG,
    repository: {
      ...DEFAULT_CONFIG.repository,
      owner,
      name: repo,
      siteBaseUrl: `https://${owner}.github.io/${repo}`,
      issueReportUrl: `https://github.com/${owner}/${repo}/issues/new?template=report-suspicious-file.yml`,
    },
  };

  try {
    await fsp.access(cfgPath);
    if (!flags.force) {
      console.log(`kardiv.config.json already exists. Pass --force to overwrite.`);
      return 0;
    }
  } catch {
    // file does not exist
  }

  await fsp.writeFile(cfgPath, `${JSON.stringify(nextConfig, null, 2)}\n`, 'utf8');
  console.log(`Initialized Kardiv configuration at ${cfgPath} for ${owner}/${repo}.`);
  return 0;
}

async function cmdValidate(positional, cwd) {
  const { config } = await loadProjectConfig(cwd);
  let taxonomy = null;
  try {
    taxonomy = await loadTaxonomy(cwd);
  } catch {
    taxonomy = null;
  }

  if (positional.length > 0) {
    const targetPath = path.resolve(cwd, positional[0]);
    const raw = JSON.parse(await fsp.readFile(targetPath, 'utf8'));
    const result = validateContentItem(raw, taxonomy, config);
    if (!result.valid) {
      console.error(`Validation failed for ${positional[0]}:`);
      for (const err of result.errors) console.error(`  - ${err}`);
      return 1;
    }
    console.log(`OK: ${positional[0]} is valid.`);
    return 0;
  }

  const dirs = await listCatalogItemDirs(cwd);
  if (dirs.length === 0) {
    console.log('Validated 0 catalog item(s). Archive is empty and ready for publishing.');
    return 0;
  }

  const seenIds = new Set();
  let failures = 0;

  for (const { id, dir } of dirs) {
    const metaPath = path.join(dir, 'metadata.json');
    try {
      const item = JSON.parse(await fsp.readFile(metaPath, 'utf8'));
      if (item.id !== id) {
        console.error(`[FAIL] ${id}: directory name does not match item.id "${item.id}"`);
        failures += 1;
        continue;
      }
      if (seenIds.has(item.id)) {
        console.error(`[FAIL] ${id}: duplicate item ID detected.`);
        failures += 1;
        continue;
      }
      seenIds.add(item.id);

      const res = validateContentItem(item, taxonomy, config);
      if (!res.valid) {
        console.error(`[FAIL] ${id}:`);
        for (const err of res.errors) console.error(`  - ${err}`);
        failures += 1;
      } else {
        console.log(`[PASS] ${id} (${item.files.length} files, v${item.version || 'unversioned'})`);
      }
    } catch (err) {
      console.error(`[FAIL] ${id}: ${err.message}`);
      failures += 1;
    }
  }

  if (failures > 0) {
    console.error(`\nValidation failed: ${failures} item(s) have errors.`);
    return 1;
  }
  console.log(`\nValidated ${dirs.length} catalog item(s) with 0 errors.`);
  return 0;
}

async function cmdList(flags, cwd) {
  const dirs = await listCatalogItemDirs(cwd);
  const rows = [];
  for (const { dir } of dirs) {
    const item = JSON.parse(await fsp.readFile(path.join(dir, 'metadata.json'), 'utf8'));
    if (flags.category && !item.categories.includes(flags.category)) continue;
    const totalSize = item.files.reduce((sum, f) => sum + (f.size || 0), 0);
    const hasSplit = item.files.some((f) => f.delivery === 'split');
    rows.push({
      id: item.id,
      name: item.name,
      version: item.version || '—',
      files: item.files.length,
      size: formatBytes(totalSize),
      delivery: hasSplit ? 'split+direct' : 'direct',
      updatedAt: item.updatedAt,
    });
  }

  if (flags.json) {
    console.log(JSON.stringify(rows, null, 2));
    return 0;
  }

  console.log(`ID`.padEnd(32) + `VER`.padEnd(10) + `FILES`.padEnd(7) + `SIZE`.padEnd(12) + `MODE`);
  console.log('-'.repeat(76));
  for (const r of rows) {
    console.log(
      r.id.padEnd(32) +
        String(r.version).padEnd(10) +
        String(r.files).padEnd(7) +
        r.size.padEnd(12) +
        r.delivery
    );
  }
  return 0;
}

async function cmdPublish(positional, flags, cwd, isUpdate = false) {
  const { config } = await loadProjectConfig(cwd);
  const contentId = isUpdate ? positional[0] : flags.id;
  const filePaths = isUpdate ? (flags.file ? [flags.file] : positional.slice(1)) : positional;
  const version = String(flags.version || '1.0.0');
  const dryRun = Boolean(flags['dry-run']);
  const chunkSizeBytes = flags['chunk-size']
    ? Number.parseInt(flags['chunk-size'], 10)
    : config.limits.defaultChunkSizeBytes;

  if (!isValidContentId(contentId)) {
    console.error('Provide a valid --id (lowercase letters, digits, single hyphens).');
    return 1;
  }
  if (!isValidVersion(version)) {
    console.error(`Invalid --version "${version}".`);
    return 1;
  }
  if (filePaths.length === 0) {
    console.error('Provide at least one local file path to publish.');
    return 1;
  }

  const releaseTag = buildReleaseTag(contentId, version, { releaseNaming: config.releaseNaming });
  const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), `kardiv-${contentId}-`));
  const preparedFiles = [];

  try {
    console.log(`Preparing ${filePaths.length} file(s) for ${contentId} (${releaseTag})...`);
    for (let i = 0; i < filePaths.length; i += 1) {
      const absPath = path.resolve(cwd, filePaths[i]);
      const baseSlug = sanitizeFilename(path.basename(absPath, path.extname(absPath)))
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
      const fileId = `${baseSlug || 'asset'}-${i + 1}`;

      const prepared = await prepareFileForPublish({
        filePath: absPath,
        fileId,
        contentId,
        releaseTag,
        owner: config.repository.owner,
        repo: config.repository.name,
        tempDir,
        config,
        chunkSizeBytes,
        onProgress: (done, total, idx, totalChunks) => {
          const pct = Math.min(100, Math.round((done / total) * 100));
          const chunkNote = totalChunks ? ` [chunk ${idx + 1}/${totalChunks}]` : '';
          process.stdout.write(`\r  Hashing/splitting ${path.basename(absPath)}: ${pct}%${chunkNote}   `);
        },
      });
      process.stdout.write('\n');
      preparedFiles.push({ absPath, fileId, prepared });
      console.log(
        `  Ready: ${prepared.originalFilename} (${formatBytes(prepared.originalSize)}, ${prepared.delivery}, sha256=${prepared.sha256.slice(0, 16)}...)`
      );
    }

    if (dryRun) {
      console.log('\n[DRY RUN] Skipping GitHub Release upload and catalog write.');
      return 0;
    }

    const token = getGitHubToken();
    const gh = new GitHubReleaseClient({
      owner: config.repository.owner,
      repo: config.repository.name,
      token,
      config,
    });

    console.log(`\nStaging draft GitHub Release: ${releaseTag}...`);
    const draft = await gh.ensureDraftRelease(
      releaseTag,
      `${contentId} v${version}`,
      `Automated Kardiv archival release for \`${contentId}\` (v${version}).`
    );

    const uploadedFileMetadata = [];

    for (const { absPath, fileId, prepared } of preparedFiles) {
      if (prepared.delivery === 'direct') {
        const assetName = buildPhysicalAssetName(fileId, prepared.originalFilename);
        const { skipped } = await gh.uploadAssetStreaming(draft, assetName, absPath);
        console.log(`  ${skipped ? 'Verified existing' : 'Uploaded'} asset: ${assetName}`);
        uploadedFileMetadata.push({
          fileId,
          label: prepared.originalFilename,
          filename: prepared.originalFilename,
          size: prepared.originalSize,
          mimeType: 'application/octet-stream',
          sha256: prepared.sha256,
          delivery: 'direct',
          downloadUrl: buildGitHubAssetDownloadUrl(
            config.repository.owner,
            config.repository.name,
            releaseTag,
            assetName
          ),
        });
      } else {
        for (const chunkFile of prepared.chunks) {
          const { skipped } = await gh.uploadAssetStreaming(draft, chunkFile.filename, chunkFile.path);
          console.log(
            `  ${skipped ? 'Verified existing' : 'Uploaded'} chunk ${chunkFile.index + 1}/${prepared.chunks.length}: ${chunkFile.filename}`
          );
        }

        const manifestFilename = buildManifestFilename(fileId, prepared.originalFilename, {
          releaseNaming: config.releaseNaming,
        });
        const manifestPath = path.join(tempDir, manifestFilename);
        await fsp.writeFile(manifestPath, `${JSON.stringify(prepared.manifest, null, 2)}\n`, 'utf8');
        await gh.uploadAssetStreaming(draft, manifestFilename, manifestPath, 'application/json');
        console.log(`  Uploaded validated manifest: ${manifestFilename}`);

        uploadedFileMetadata.push({
          fileId,
          label: `${prepared.originalFilename} (Split Archive · ${prepared.chunks.length} parts)`,
          filename: prepared.originalFilename,
          size: prepared.originalSize,
          mimeType: 'application/octet-stream',
          sha256: prepared.sha256,
          delivery: 'split',
          manifestUrl: buildGitHubAssetDownloadUrl(
            config.repository.owner,
            config.repository.name,
            releaseTag,
            manifestFilename
          ),
          manifest: prepared.manifest,
        });
      }
    }

    // Verify all assets exist with expected byte counts before promoting draft to live release
    const refreshed = await gh.getReleaseById(draft.id);
    const assetMap = new Map((refreshed.assets || []).map((a) => [a.name, a]));
    for (const { fileId, prepared } of preparedFiles) {
      if (prepared.delivery === 'direct') {
        const assetName = buildPhysicalAssetName(fileId, prepared.originalFilename);
        const found = assetMap.get(assetName);
        if (!found || found.size !== prepared.originalSize) {
          throw new Error(`Verification failed for uploaded asset "${assetName}". Release kept as draft.`);
        }
      } else {
        for (const c of prepared.chunks) {
          const found = assetMap.get(c.filename);
          if (!found || found.size !== c.size) {
            throw new Error(`Verification failed for chunk "${c.filename}". Release kept as draft.`);
          }
        }
      }
    }

    await gh.publishRelease(draft.id);
    console.log(`\nPublished GitHub Release ${releaseTag} after full asset verification.`);

    // Update or create catalog item metadata safely
    const itemDir = path.join(cwd, 'catalog', 'items', contentId);
    await fsp.mkdir(itemDir, { recursive: true });
    const metaPath = path.join(itemDir, 'metadata.json');
    const now = new Date().toISOString();

    let existingMeta = null;
    try {
      existingMeta = JSON.parse(await fsp.readFile(metaPath, 'utf8'));
    } catch {
      existingMeta = null;
    }

    const previousVersions = existingMeta?.previousVersions || [];
    if (existingMeta && existingMeta.version && existingMeta.version !== version) {
      previousVersions.unshift({
        version: existingMeta.version,
        releaseTag: existingMeta.releaseTag,
        updatedAt: existingMeta.updatedAt,
        files: existingMeta.files,
      });
    }

    const nextMeta = {
      id: contentId,
      name: existingMeta?.name || flags.name || contentId,
      summary:
        existingMeta?.summary ||
        flags.summary ||
        `Published digital edition for ${contentId} distributed via GitHub Releases.`,
      publisher: existingMeta?.publisher || flags.publisher || config.repository.owner,
      version,
      license: existingMeta?.license || flags.license || 'Apache-2.0',
      categories: existingMeta?.categories || [flags.category || 'archives'],
      subcategories: existingMeta?.subcategories || [],
      tags: existingMeta?.tags || ['release', 'verified'],
      coverImage: existingMeta?.coverImage || './brand/mark.svg',
      uploadedAt: existingMeta?.uploadedAt || now,
      updatedAt: now,
      releaseTag,
      releaseUrl: `https://github.com/${config.repository.owner}/${config.repository.name}/releases/tag/${encodeURIComponent(releaseTag)}`,
      featured: existingMeta?.featured ?? false,
      provenance: existingMeta?.provenance || {
        sourceType: 'maintainer-release',
        sourceUrl: `https://github.com/${config.repository.owner}/${config.repository.name}`,
        verifiedBy: 'kardiv-cli',
      },
      files: uploadedFileMetadata,
      previousVersions,
    };

    await fsp.writeFile(metaPath, `${JSON.stringify(nextMeta, null, 2)}\n`, 'utf8');
    console.log(`Updated catalog metadata at ${metaPath}.`);
    console.log('Commit and push catalog changes to trigger GitHub Actions catalog rebuild & deployment.');
    return 0;
  } finally {
    await fsp.rm(tempDir, { recursive: true, force: true });
  }
}

async function cmdRollback(positional, flags, cwd) {
  const contentId = positional[0];
  const targetVersion = flags.to;
  if (!contentId || !targetVersion) {
    console.error('Usage: kardiv rollback <id> --to <version>');
    return 1;
  }
  const metaPath = path.join(cwd, 'catalog', 'items', contentId, 'metadata.json');
  const item = JSON.parse(await fsp.readFile(metaPath, 'utf8'));
  const prevIdx = (item.previousVersions || []).findIndex((v) => v.version === targetVersion);
  if (prevIdx === -1) {
    console.error(`Version "${targetVersion}" not found in previousVersions for "${contentId}".`);
    return 1;
  }

  const target = item.previousVersions[prevIdx];
  const currentSnapshot = {
    version: item.version,
    releaseTag: item.releaseTag,
    updatedAt: item.updatedAt,
    files: item.files,
  };

  item.previousVersions.splice(prevIdx, 1);
  item.previousVersions.unshift(currentSnapshot);
  item.version = target.version;
  item.releaseTag = target.releaseTag;
  item.files = target.files;
  item.updatedAt = new Date().toISOString();

  await fsp.writeFile(metaPath, `${JSON.stringify(item, null, 2)}\n`, 'utf8');
  console.log(`Rolled back "${contentId}" to v${targetVersion} (${target.releaseTag}).`);
  return 0;
}

async function cmdRemove(positional, flags, cwd) {
  const contentId = positional[0];
  if (!contentId) {
    console.error('Usage: kardiv remove <id> [--delete-release]');
    return 1;
  }
  const itemDir = path.join(cwd, 'catalog', 'items', contentId);
  const metaPath = path.join(itemDir, 'metadata.json');
  const item = JSON.parse(await fsp.readFile(metaPath, 'utf8'));

  if (flags['delete-release']) {
    const { config } = await loadProjectConfig(cwd);
    const gh = new GitHubReleaseClient({
      owner: config.repository.owner,
      repo: config.repository.name,
      token: getGitHubToken(),
      config,
    });
    const rel = await gh.getReleaseByTag(item.releaseTag);
    if (rel) {
      await gh.deleteRelease(rel.id);
      console.log(`Deleted GitHub Release ${item.releaseTag}.`);
    }
  }

  await fsp.rm(itemDir, { recursive: true, force: true });
  console.log(`Removed catalog entry "${contentId}".`);
  return 0;
}

async function cmdVerify(positional, flags, cwd) {
  const { config } = await loadProjectConfig(cwd);
  const taxonomy = await loadTaxonomy(cwd).catch(() => null);
  const dirs = positional[0]
    ? [{ id: positional[0], dir: path.join(cwd, 'catalog', 'items', positional[0]) }]
    : await listCatalogItemDirs(cwd);

  const gh = flags.remote
    ? new GitHubReleaseClient({
        owner: config.repository.owner,
        repo: config.repository.name,
        token: getGitHubToken(),
        config,
      })
    : null;

  let failures = 0;
  for (const { id, dir } of dirs) {
    const item = JSON.parse(await fsp.readFile(path.join(dir, 'metadata.json'), 'utf8'));
    const check = validateContentItem(item, taxonomy, config);
    if (!check.valid) {
      console.error(`[FAIL] ${id}: ${check.errors.join('; ')}`);
      failures += 1;
      continue;
    }

    for (const file of item.files) {
      if (file.delivery === 'split' && file.manifest) {
        const mCheck = validateManifest(file.manifest, config);
        if (!mCheck.valid) {
          console.error(`[FAIL] ${id}/${file.fileId}: ${mCheck.errors.join('; ')}`);
          failures += 1;
        }
      }
    }

    if (gh) {
      const release = await gh.getReleaseByTag(item.releaseTag);
      if (!release) {
        console.error(`[FAIL] ${id}: remote GitHub Release "${item.releaseTag}" not found.`);
        failures += 1;
        continue;
      }
      console.log(`[PASS] ${id}: schema valid & remote release ${item.releaseTag} present (${release.assets.length} assets).`);
    } else {
      console.log(`[PASS] ${id}: schema & manifest valid.`);
    }
  }

  return failures > 0 ? 1 : 0;
}

async function cmdIngest(flags, cwd) {
  const { config } = await loadProjectConfig(cwd);
  if (!flags.url || !flags.out) {
    console.error('Usage: kardiv ingest --url <https-url> --out <output-file> [--sha256 <hex>]');
    return 1;
  }
  const outPath = path.resolve(cwd, flags.out);
  const res = await safeDownloadUrlToFile({
    sourceUrl: flags.url,
    outputPath: outPath,
    expectedSha256: flags.sha256 || null,
    config,
  });
  console.log(
    `Ingested ${formatBytes(res.size)} from ${res.finalUrl}\n  Saved: ${outPath}\n  SHA-256: ${res.sha256}`
  );
  return 0;
}

async function main() {
  const [, , command, ...rest] = process.argv;
  const { positional, flags } = parseFlags(rest);
  const cwd = process.cwd();

  if (!command || command === '--help' || command === '-h' || command === 'help') {
    printHelp();
    process.exit(0);
  }

  try {
    let code = 0;
    switch (command) {
      case 'init':
        code = await cmdInit(flags, cwd);
        break;
      case 'validate':
        code = await cmdValidate(positional, cwd);
        break;
      case 'publish':
        code = await cmdPublish(positional, flags, cwd, false);
        break;
      case 'update':
        code = await cmdPublish(positional, flags, cwd, true);
        break;
      case 'rollback':
        code = await cmdRollback(positional, flags, cwd);
        break;
      case 'remove':
        code = await cmdRemove(positional, flags, cwd);
        break;
      case 'verify':
        code = await cmdVerify(positional, flags, cwd);
        break;
      case 'list':
        code = await cmdList(flags, cwd);
        break;
      case 'ingest':
        code = await cmdIngest(flags, cwd);
        break;
      default:
        console.error(`Unknown command: "${command}". Run \`kardiv --help\` for usage.`);
        code = 1;
    }
    process.exit(code);
  } catch (err) {
    console.error(`Error: ${redactSecrets(err.message)}`);
    process.exit(1);
  }
}

main();
