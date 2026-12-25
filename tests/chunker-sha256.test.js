import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createSha256Stream, sha256Hex } from '../packages/shared/index.js';
import { prepareFileForPublish, reconstructFromChunks } from '../packages/cli/src/chunker.js';

test('pure-JS incremental SHA-256 matches OpenSSL crypto across edge sizes and chunked feeds', () => {
  const sizes = [0, 1, 55, 56, 63, 64, 65, 128, 4097, 250000];
  for (const size of sizes) {
    const buf = crypto.randomBytes(size);
    const expected = crypto.createHash('sha256').update(buf).digest('hex');

    // One-shot
    assert.equal(sha256Hex(buf), expected, `one-shot mismatch at size ${size}`);

    // Multi-step incremental with awkward step sizes
    const stream = createSha256Stream();
    for (let pos = 0; pos < buf.length; pos += 137) {
      stream.update(buf.subarray(pos, Math.min(pos + 137, buf.length)));
    }
    assert.equal(stream.digestHex(), expected, `incremental mismatch at size ${size}`);
  }
});

test('streaming chunker splits, hashes, reconstructs byte-identically, and rejects tampered chunks', async () => {
  const tmpRoot = await fsp.mkdtemp(path.join(os.tmpdir(), 'kardiv-test-'));
  try {
    const sourcePath = path.join(tmpRoot, 'archive-sample.bin');
    const chunksDir = path.join(tmpRoot, 'chunks');
    const restoredPath = path.join(tmpRoot, 'restored.bin');

    const payload = crypto.randomBytes(310 * 1024); // 310 KiB
    await fsp.writeFile(sourcePath, payload);
    const expectedFullSha = crypto.createHash('sha256').update(payload).digest('hex');

    // Force split at 100 KiB chunks -> 4 chunks (100, 100, 100, 10 KiB)
    const prepared = await prepareFileForPublish({
      filePath: sourcePath,
      fileId: 'test-archive',
      contentId: 'test-item',
      releaseTag: 'item/test-item/v1.0.0',
      owner: 'kardiv-archive',
      repo: 'kardiv',
      tempDir: chunksDir,
      chunkSizeBytes: 100 * 1024,
    });

    assert.equal(prepared.delivery, 'split');
    assert.equal(prepared.chunks.length, 4);
    assert.equal(prepared.sha256, expectedFullSha);
    assert.equal(prepared.manifest.originalSize, payload.length);

    const pathMap = new Map(prepared.chunks.map((c) => [c.index, c.path]));
    const result = await reconstructFromChunks(prepared.manifest, pathMap, restoredPath);
    assert.equal(result.sha256, expectedFullSha);
    assert.equal(result.size, payload.length);

    const restoredBytes = await fsp.readFile(restoredPath);
    assert.equal(Buffer.compare(payload, restoredBytes), 0);

    // Tamper 1 byte in chunk 1 and verify reconstruction refuses to return corrupted file
    const chunk1Path = pathMap.get(1);
    const chunk1 = await fsp.readFile(chunk1Path);
    chunk1[10] ^= 0xff;
    await fsp.writeFile(chunk1Path, chunk1);

    const badOutputPath = path.join(tmpRoot, 'should-not-exist.bin');
    await assert.rejects(
      () => reconstructFromChunks(prepared.manifest, pathMap, badOutputPath),
      /SHA-256 mismatch/
    );
    await assert.rejects(() => fsp.access(badOutputPath));
  } finally {
    await fsp.rm(tmpRoot, { recursive: true, force: true });
  }
});
