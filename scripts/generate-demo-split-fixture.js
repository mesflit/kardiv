#!/usr/bin/env node
/**
 * Generates deterministic, real binary test assets under web/public/demo-assets/:
 * 1. A real 4-part split archive (`orbital-telemetry-2026-sample.tar.bin`, ~2.0 MiB)
 *    split into 4 sequential binary chunks + a validated v1 manifest with real SHA-256 digests.
 * 2. A real single-file direct download (`unix-primer-labs.txt`, ~128 KiB) with real SHA-256.
 *
 * This lets visitors test the real browser-side parallel chunk download, per-chunk SHA-256
 * verification, incremental streaming reconstruction, cancel/retry, and file saving live
 * without relying on external network CORS policies.
 */

import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  DEFAULT_CONFIG,
  MANIFEST_SCHEMA_VERSION,
  validateManifest,
} from '../packages/shared/index.js';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'web', 'public', 'demo-assets');

function deterministicPayload(seedLabel, totalBytes) {
  const buf = Buffer.allocUnsafe(totalBytes);
  const header = Buffer.from(
    `KARDIV-VERIFIED-ARCHIVE-FIXTURE\nDATASET=${seedLabel}\nSCHEMA=1\nBYTES=${totalBytes}\n---\n`,
    'utf8'
  );
  header.copy(buf, 0);

  let offset = header.length;
  let counter = 0;
  while (offset < totalBytes) {
    const block = crypto
      .createHash('sha256')
      .update(`${seedLabel}:${counter++}`)
      .digest();
    const copyLen = Math.min(block.length, totalBytes - offset);
    block.copy(buf, offset, 0, copyLen);
    offset += copyLen;
  }
  return buf;
}

async function main() {
  await fsp.mkdir(OUT_DIR, { recursive: true });

  // 1. Multi-chunk split archive (~2.0 MiB split into 4 x 512 KiB chunks)
  const splitFileId = 'orbital-telemetry-sample';
  const splitFilename = 'orbital-telemetry-2026-sample.bin';
  const totalSplitSize = 2 * 1024 * 1024; // 2 MiB
  const chunkSize = 512 * 1024; // 512 KiB -> 4 chunks
  const fullBuf = deterministicPayload('orbital-telemetry-corpus-2026.4', totalSplitSize);
  const fullSha256 = crypto.createHash('sha256').update(fullBuf).digest('hex');

  const chunks = [];
  const chunkCount = Math.ceil(totalSplitSize / chunkSize);

  for (let i = 0; i < chunkCount; i += 1) {
    const start = i * chunkSize;
    const end = Math.min(start + chunkSize, totalSplitSize);
    const slice = fullBuf.subarray(start, end);
    const chunkFilename = `${splitFileId}__${splitFilename}.part${String(i).padStart(3, '0')}`;
    const chunkSha256 = crypto.createHash('sha256').update(slice).digest('hex');
    await fsp.writeFile(path.join(OUT_DIR, chunkFilename), slice);

    chunks.push({
      index: i,
      filename: chunkFilename,
      size: slice.length,
      sha256: chunkSha256,
      url: `./demo-assets/${chunkFilename}`,
    });
  }

  const manifest = {
    schemaVersion: MANIFEST_SCHEMA_VERSION,
    fileId: splitFileId,
    contentId: 'orbital-telemetry-corpus',
    filename: splitFilename,
    originalSize: totalSplitSize,
    sha256: fullSha256,
    chunkSize,
    chunkCount,
    createdAt: '2026-12-20T08:00:00Z',
    releaseTag: 'item/orbital-telemetry-corpus/v2026.4',
    chunks,
  };

  const check = validateManifest(manifest, DEFAULT_CONFIG);
  if (!check.valid) {
    throw new Error(`Demo manifest failed validation: ${check.errors.join('; ')}`);
  }

  const manifestFilename = `${splitFileId}__${splitFilename}.kardiv-manifest.json`;
  await fsp.writeFile(path.join(OUT_DIR, manifestFilename), `${JSON.stringify(manifest, null, 2)}\n`);

  // 2. Direct single-file verification fixture (~128 KiB)
  const directFilename = 'unix-systems-primer-labs-v3.2.txt';
  const directBuf = deterministicPayload('unix-systems-primer-v3.2', 128 * 1024);
  const directSha256 = crypto.createHash('sha256').update(directBuf).digest('hex');
  await fsp.writeFile(path.join(OUT_DIR, directFilename), directBuf);

  // Write fixture digest summary so catalog builder or tests can read exact digests
  const summary = {
    split: {
      fileId: splitFileId,
      filename: splitFilename,
      size: totalSplitSize,
      sha256: fullSha256,
      manifestUrl: `./demo-assets/${manifestFilename}`,
      manifest,
    },
    direct: {
      filename: directFilename,
      size: directBuf.length,
      sha256: directSha256,
      downloadUrl: `./demo-assets/${directFilename}`,
    },
  };
  await fsp.writeFile(path.join(OUT_DIR, 'fixture-digests.json'), `${JSON.stringify(summary, null, 2)}\n`);
  console.log(`Generated live split-chunk fixture (${chunkCount} chunks, sha256=${fullSha256.slice(0, 16)}...) and direct fixture.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
