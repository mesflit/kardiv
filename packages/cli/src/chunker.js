/**
 * Streaming file inspector, chunker, and reconstructor for Kardiv CLI.
 *
 * Streams files in fixed-size I/O buffers (default 4 MiB) so multi-gigabyte ISOs
 * and archives are hashed and split without ever buffering the entire file in RAM.
 */

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  DEFAULT_CONFIG,
  MANIFEST_SCHEMA_VERSION,
  buildChunkFilename,
  buildGitHubAssetDownloadUrl,
  isSafeFilename,
  sanitizeFilename,
  validateManifest,
} from '../../shared/index.js';

const IO_BUFFER_BYTES = 4 * 1024 * 1024; // 4 MiB streaming read buffer

export async function hashFileStreaming(filePath, onProgress = null) {
  const stat = await fsp.stat(filePath);
  if (!stat.isFile()) {
    throw new Error(`Not a regular file: ${filePath}`);
  }
  const hash = crypto.createHash('sha256');
  let processed = 0;

  await new Promise((resolve, reject) => {
    const stream = fs.createReadStream(filePath, { highWaterMark: IO_BUFFER_BYTES });
    stream.on('data', (buf) => {
      hash.update(buf);
      processed += buf.length;
      if (onProgress) onProgress(processed, stat.size);
    });
    stream.on('error', reject);
    stream.on('end', resolve);
  });

  return {
    size: stat.size,
    sha256: hash.digest('hex'),
  };
}

/**
 * Splits a file on disk into sequential binary chunks using streaming I/O,
 * computing both full-file SHA-256 and per-chunk SHA-256 in a single pass.
 *
 * Returns a validated v1 manifest and the list of temporary chunk files on disk.
 */
export async function prepareFileForPublish(options) {
  const {
    filePath,
    fileId,
    contentId,
    releaseTag,
    owner,
    repo,
    tempDir,
    config = DEFAULT_CONFIG,
    chunkSizeBytes = config.limits.defaultChunkSizeBytes,
    urlBuilder = null,
    onProgress = null,
  } = options;

  const stat = await fsp.stat(filePath);
  if (!stat.isFile()) {
    throw new Error(`Source path is not a regular file: ${filePath}`);
  }
  if (stat.size <= 0) {
    throw new Error(`Cannot publish empty file: ${filePath}`);
  }
  if (stat.size > config.limits.maxFileSizeBytes) {
    throw new Error(
      `File size (${stat.size} bytes) exceeds configured maxFileSizeBytes (${config.limits.maxFileSizeBytes}).`
    );
  }

  const originalFilename = sanitizeFilename(path.basename(filePath));
  if (!isSafeFilename(originalFilename)) {
    throw new Error(`Unsafe filename: ${path.basename(filePath)}`);
  }

  // Decide whether splitting is needed based on configurable chunkSizeBytes & githubMaxAssetBytes
  const effectiveThreshold = Math.min(chunkSizeBytes, config.limits.githubMaxAssetBytes - 1);
  const needsSplit = stat.size > effectiveThreshold;

  if (!needsSplit) {
    const { sha256 } = await hashFileStreaming(filePath, onProgress);
    return {
      delivery: 'direct',
      originalFilename,
      originalSize: stat.size,
      sha256,
      chunks: [],
      manifest: null,
    };
  }

  const chunkCount = Math.ceil(stat.size / effectiveThreshold);
  if (chunkCount > config.limits.maxChunksPerFile) {
    throw new Error(
      `File requires ${chunkCount} chunks, exceeding maxChunksPerFile (${config.limits.maxChunksPerFile}).`
    );
  }

  await fsp.mkdir(tempDir, { recursive: true });
  const padWidth = Math.max(3, String(chunkCount).length);
  const fullHash = crypto.createHash('sha256');
  const fd = await fsp.open(filePath, 'r');
  const buffer = Buffer.allocUnsafe(Math.min(IO_BUFFER_BYTES, effectiveThreshold));

  const chunks = [];
  const chunkFiles = [];
  let totalRead = 0;

  try {
    for (let index = 0; index < chunkCount; index += 1) {
      const targetChunkSize = Math.min(effectiveThreshold, stat.size - totalRead);
      const chunkFilename = buildChunkFilename(fileId, originalFilename, index, padWidth);
      const chunkPath = path.join(tempDir, chunkFilename);
      const chunkHash = crypto.createHash('sha256');
      const outHandle = await fsp.open(chunkPath, 'w');

      let chunkWritten = 0;
      try {
        while (chunkWritten < targetChunkSize) {
          const toRead = Math.min(buffer.length, targetChunkSize - chunkWritten);
          const { bytesRead } = await fd.read(buffer, 0, toRead, totalRead);
          if (bytesRead === 0) break;
          const slice = buffer.subarray(0, bytesRead);
          await outHandle.write(slice);
          chunkHash.update(slice);
          fullHash.update(slice);
          chunkWritten += bytesRead;
          totalRead += bytesRead;
          if (onProgress) onProgress(totalRead, stat.size, index, chunkCount);
        }
      } finally {
        await outHandle.close();
      }

      if (chunkWritten !== targetChunkSize) {
        throw new Error(
          `Unexpected EOF while splitting chunk ${index}: expected ${targetChunkSize} bytes, wrote ${chunkWritten}.`
        );
      }

      const url = urlBuilder
        ? urlBuilder(chunkFilename, index)
        : buildGitHubAssetDownloadUrl(owner, repo, releaseTag, chunkFilename);

      chunks.push({
        index,
        filename: chunkFilename,
        size: chunkWritten,
        sha256: chunkHash.digest('hex'),
        url,
      });
      chunkFiles.push({
        index,
        filename: chunkFilename,
        path: chunkPath,
        size: chunkWritten,
      });
    }
  } catch (err) {
    // Clean up partial chunk files on failure
    await Promise.allSettled(chunkFiles.map((c) => fsp.rm(c.path, { force: true })));
    throw err;
  } finally {
    await fd.close();
  }

  const fullSha256 = fullHash.digest('hex');
  const manifest = {
    schemaVersion: MANIFEST_SCHEMA_VERSION,
    fileId,
    contentId,
    filename: originalFilename,
    originalSize: stat.size,
    sha256: fullSha256,
    chunkSize: effectiveThreshold,
    chunkCount: chunks.length,
    createdAt: new Date().toISOString(),
    releaseTag,
    chunks,
  };

  const validation = validateManifest(manifest, config);
  if (!validation.valid) {
    await Promise.allSettled(chunkFiles.map((c) => fsp.rm(c.path, { force: true })));
    throw new Error(`Generated manifest failed validation: ${validation.errors.join('; ')}`);
  }

  return {
    delivery: 'split',
    originalFilename,
    originalSize: stat.size,
    sha256: fullSha256,
    chunks: chunkFiles,
    manifest,
  };
}

/**
 * Streaming local file reconstructor (used in CLI verification & automated round-trip tests).
 */
export async function reconstructFromChunks(manifest, chunkPathsByIndex, outputPath, config = DEFAULT_CONFIG) {
  const check = validateManifest(manifest, config);
  if (!check.valid) {
    throw new Error(`Refusing to reconstruct invalid manifest: ${check.errors.join('; ')}`);
  }

  const fullHash = crypto.createHash('sha256');
  const tmpOut = `${outputPath}.kardiv-part`;
  const outHandle = await fsp.open(tmpOut, 'w');
  let totalBytes = 0;

  try {
    for (const chunk of manifest.chunks) {
      const chunkPath = chunkPathsByIndex.get(chunk.index);
      if (!chunkPath) {
        throw new Error(`Missing chunk file for index ${chunk.index}`);
      }
      const chunkHash = crypto.createHash('sha256');
      let chunkSize = 0;

      await new Promise((resolve, reject) => {
        const rs = fs.createReadStream(chunkPath, { highWaterMark: IO_BUFFER_BYTES });
        rs.on('data', (buf) => {
          rs.pause();
          chunkHash.update(buf);
          fullHash.update(buf);
          chunkSize += buf.length;
          totalBytes += buf.length;
          outHandle
            .write(buf)
            .then(() => rs.resume())
            .catch(reject);
        });
        rs.on('error', reject);
        rs.on('end', resolve);
      });

      if (chunkSize !== chunk.size) {
        throw new Error(`Chunk ${chunk.index} size mismatch: expected ${chunk.size}, got ${chunkSize}.`);
      }
      const actualChunkSha = chunkHash.digest('hex');
      if (actualChunkSha !== chunk.sha256) {
        throw new Error(`Chunk ${chunk.index} SHA-256 mismatch.`);
      }
    }

    await outHandle.close();

    const finalSha = fullHash.digest('hex');
    if (totalBytes !== manifest.originalSize || finalSha !== manifest.sha256) {
      await fsp.rm(tmpOut, { force: true });
      throw new Error('Reconstructed file failed final SHA-256 or size verification.');
    }

    await fsp.rename(tmpOut, outputPath);
    return { size: totalBytes, sha256: finalSha };
  } catch (err) {
    await outHandle.close().catch(() => {});
    await fsp.rm(tmpOut, { force: true }).catch(() => {});
    throw err;
  }
}
