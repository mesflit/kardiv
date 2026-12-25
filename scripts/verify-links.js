#!/usr/bin/env node
/**
 * Scheduled maintenance & archive health verification script.
 * Checks:
 * 1. Catalog consistency (all item metadata, taxonomy, collection references, manifests).
 * 2. Stale metadata detection (items untouched past configured staleMetadataDays).
 * 3. Optional live HTTP HEAD checks against remote release assets (--check-remote).
 */

import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_CONFIG,
  applyEnvOverrides,
  mergeConfig,
  validateContentItem,
  validateDownloadUrl,
} from '../packages/shared/index.js';

const ROOT = process.cwd();
const checkRemote = process.argv.includes('--check-remote');

async function headCheck(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow' });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, status: err.message };
  }
}

async function main() {
  const rawCfg = JSON.parse(await fsp.readFile(path.join(ROOT, 'kardiv.config.json'), 'utf8'));
  const config = applyEnvOverrides(mergeConfig(DEFAULT_CONFIG, rawCfg), process.env);
  const taxonomy = JSON.parse(await fsp.readFile(path.join(ROOT, 'catalog', 'taxonomy.json'), 'utf8'));
  const itemsRoot = path.join(ROOT, 'catalog', 'items');
  const folders = (await fsp.readdir(itemsRoot, { withFileTypes: true })).filter((d) =>
    d.isDirectory()
  );

  let errors = 0;
  let staleWarnings = 0;
  const staleCutoffMs = Date.now() - config.limits.staleMetadataDays * 86400 * 1000;

  for (const folder of folders) {
    const meta = JSON.parse(
      await fsp.readFile(path.join(itemsRoot, folder.name, 'metadata.json'), 'utf8')
    );

    const res = validateContentItem(meta, taxonomy, config);
    if (!res.valid) {
      console.error(`[ERROR] ${meta.id}: ${res.errors.join('; ')}`);
      errors += 1;
    }

    if (Date.parse(meta.updatedAt) < staleCutoffMs) {
      console.warn(
        `[STALE] ${meta.id}: last updated ${meta.updatedAt} (older than ${config.limits.staleMetadataDays} days)`
      );
      staleWarnings += 1;
    }

    if (checkRemote) {
      for (const file of meta.files) {
        const urls =
          file.delivery === 'split' && file.manifest
            ? file.manifest.chunks.map((c) => c.url)
            : [file.downloadUrl];
        for (const u of urls) {
          if (u.startsWith('./') || u.startsWith('/')) continue;
          const allowed = validateDownloadUrl(u, {
            allowedHosts: config.security.allowedDownloadHosts,
            allowSameOrigin: false,
          });
          if (!allowed.valid) {
            console.error(`[ERROR] ${meta.id}/${file.fileId}: disallowed URL ${u}`);
            errors += 1;
            continue;
          }
          const check = await headCheck(u);
          if (!check.ok) {
            console.error(`[BROKEN] ${meta.id}/${file.fileId}: ${u} -> ${check.status}`);
            errors += 1;
          }
        }
      }
    }
  }

  console.log(
    `Archive health scan complete: ${folders.length} items checked, ${errors} error(s), ${staleWarnings} stale warning(s).`
  );
  if (errors > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
