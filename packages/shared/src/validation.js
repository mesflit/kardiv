/**
 * Strict schema validation for Kardiv split-file manifests, content metadata,
 * taxonomy definitions, and curated collections.
 */

import { DEFAULT_CONFIG } from './config.js';
import {
  isSafeFilename,
  isValidContentId,
  isValidSha256,
  isValidVersion,
  validateDownloadUrl,
} from './security.js';

export const MANIFEST_SCHEMA_VERSION = 1;

function isIsoDateString(value) {
  if (typeof value !== 'string') return false;
  const ts = Date.parse(value);
  return Number.isFinite(ts) && /^\d{4}-\d{2}-\d{2}/.test(value);
}

/**
 * Validates a v1 split-file manifest strictly before publishing or before a browser downloads it.
 */
export function validateManifest(manifest, config = DEFAULT_CONFIG, runtime = {}) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return { valid: false, errors: ['Manifest must be a JSON object.'] };
  }

  if (manifest.schemaVersion !== MANIFEST_SCHEMA_VERSION) {
    errors.push(`Unsupported manifest schemaVersion: expected ${MANIFEST_SCHEMA_VERSION}, got ${manifest.schemaVersion}.`);
  }

  if (!isValidContentId(manifest.fileId)) {
    errors.push(`Invalid manifest fileId: "${manifest.fileId}".`);
  }

  if (manifest.contentId !== undefined && !isValidContentId(manifest.contentId)) {
    errors.push(`Invalid manifest contentId: "${manifest.contentId}".`);
  }

  if (!isSafeFilename(manifest.filename)) {
    errors.push(`Unsafe or invalid manifest filename: "${manifest.filename}".`);
  }

  if (!Number.isSafeInteger(manifest.originalSize) || manifest.originalSize <= 0) {
    errors.push('Manifest originalSize must be a positive integer.');
  } else if (manifest.originalSize > config.limits.maxFileSizeBytes) {
    errors.push(`Manifest originalSize exceeds configured maximum (${config.limits.maxFileSizeBytes} bytes).`);
  }

  if (!isValidSha256(manifest.sha256)) {
    errors.push('Manifest sha256 must be a valid 64-character lowercase hexadecimal SHA-256 digest.');
  }

  if (!Number.isInteger(manifest.chunkCount) || manifest.chunkCount < 1) {
    errors.push('Manifest chunkCount must be an integer >= 1.');
  } else if (manifest.chunkCount > config.limits.maxChunksPerFile) {
    errors.push(`Manifest chunkCount (${manifest.chunkCount}) exceeds maxChunksPerFile (${config.limits.maxChunksPerFile}).`);
  }

  if (!Array.isArray(manifest.chunks)) {
    errors.push('Manifest chunks must be an array.');
    return { valid: false, errors };
  }

  if (manifest.chunks.length !== manifest.chunkCount) {
    errors.push(`Manifest chunkCount (${manifest.chunkCount}) does not match chunks.length (${manifest.chunks.length}).`);
  }

  const seenIndices = new Set();
  const seenFilenames = new Set();
  const seenUrls = new Set();
  let sumSizes = 0;

  for (let i = 0; i < manifest.chunks.length; i += 1) {
    const chunk = manifest.chunks[i];
    if (!chunk || typeof chunk !== 'object') {
      errors.push(`Chunk at position ${i} must be an object.`);
      continue;
    }

    if (chunk.index !== i) {
      errors.push(`Chunk ordering mismatch at position ${i}: expected index ${i}, got ${chunk.index}.`);
    }
    if (seenIndices.has(chunk.index)) {
      errors.push(`Duplicate chunk index: ${chunk.index}.`);
    }
    seenIndices.add(chunk.index);

    if (!isSafeFilename(chunk.filename)) {
      errors.push(`Unsafe chunk filename at index ${i}: "${chunk.filename}".`);
    } else if (seenFilenames.has(chunk.filename)) {
      errors.push(`Duplicate chunk filename: "${chunk.filename}".`);
    }
    seenFilenames.add(chunk.filename);

    if (!Number.isSafeInteger(chunk.size) || chunk.size <= 0) {
      errors.push(`Chunk ${i} size must be a positive integer.`);
    } else {
      if (chunk.size >= config.limits.githubMaxAssetBytes) {
        errors.push(`Chunk ${i} size (${chunk.size}) meets or exceeds GitHub single-asset limit (${config.limits.githubMaxAssetBytes}).`);
      }
      sumSizes += chunk.size;
    }

    if (!isValidSha256(chunk.sha256)) {
      errors.push(`Chunk ${i} sha256 is invalid.`);
    }

    const urlCheck = validateDownloadUrl(chunk.url, {
      allowedHosts: config.security.allowedDownloadHosts,
      allowSameOrigin: config.security.allowSameOriginAssets,
      currentOrigin: runtime.currentOrigin || null,
    });
    if (!urlCheck.valid) {
      errors.push(`Chunk ${i} URL rejected: ${urlCheck.reason}`);
    } else if (seenUrls.has(chunk.url)) {
      errors.push(`Duplicate chunk URL at index ${i}.`);
    }
    seenUrls.add(chunk.url);
  }

  if (Number.isSafeInteger(manifest.originalSize) && sumSizes !== manifest.originalSize) {
    errors.push(`Sum of chunk sizes (${sumSizes}) does not match originalSize (${manifest.originalSize}).`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a single file entry inside a content item.
 */
export function validateFileEntry(file, config = DEFAULT_CONFIG, runtime = {}) {
  const errors = [];
  if (!file || typeof file !== 'object') {
    return { valid: false, errors: ['File entry must be an object.'] };
  }

  if (!isValidContentId(file.fileId)) {
    errors.push(`Invalid fileId "${file.fileId}".`);
  }
  if (typeof file.label !== 'string' || file.label.trim().length < 2) {
    errors.push(`File "${file.fileId}" requires a human-readable label.`);
  }
  if (!isSafeFilename(file.filename)) {
    errors.push(`File "${file.fileId}" has unsafe filename "${file.filename}".`);
  }
  if (!Number.isSafeInteger(file.size) || file.size <= 0) {
    errors.push(`File "${file.fileId}" size must be a positive integer.`);
  }
  if (typeof file.mimeType !== 'string' || !/^[\w.+-]+\/[\w.+-]+$/.test(file.mimeType)) {
    errors.push(`File "${file.fileId}" has invalid MIME type "${file.mimeType}".`);
  }
  if (!isValidSha256(file.sha256)) {
    errors.push(`File "${file.fileId}" requires a valid 64-char SHA-256 hex digest.`);
  }
  if (!['direct', 'split'].includes(file.delivery)) {
    errors.push(`File "${file.fileId}" delivery must be "direct" or "split".`);
  }

  if (file.delivery === 'direct') {
    const urlCheck = validateDownloadUrl(file.downloadUrl, {
      allowedHosts: config.security.allowedDownloadHosts,
      allowSameOrigin: config.security.allowSameOriginAssets,
      currentOrigin: runtime.currentOrigin || null,
    });
    if (!urlCheck.valid) {
      errors.push(`File "${file.fileId}" downloadUrl invalid: ${urlCheck.reason}`);
    }
  } else if (file.delivery === 'split') {
    if (file.manifestUrl) {
      const mUrlCheck = validateDownloadUrl(file.manifestUrl, {
        allowedHosts: config.security.allowedDownloadHosts,
        allowSameOrigin: config.security.allowSameOriginAssets,
        currentOrigin: runtime.currentOrigin || null,
      });
      if (!mUrlCheck.valid) {
        errors.push(`File "${file.fileId}" manifestUrl invalid: ${mUrlCheck.reason}`);
      }
    }
    if (!file.manifest && !file.manifestUrl) {
      errors.push(`Split file "${file.fileId}" must provide a manifest or manifestUrl.`);
    }
    if (file.manifest) {
      const manifestCheck = validateManifest(file.manifest, config, runtime);
      if (!manifestCheck.valid) {
        errors.push(...manifestCheck.errors.map((e) => `File "${file.fileId}" manifest: ${e}`));
      } else {
        if (file.manifest.fileId !== file.fileId) {
          errors.push(`File "${file.fileId}" manifest.fileId mismatch.`);
        }
        if (file.manifest.originalSize !== file.size) {
          errors.push(`File "${file.fileId}" size does not match manifest.originalSize.`);
        }
        if (file.manifest.sha256 !== file.sha256) {
          errors.push(`File "${file.fileId}" sha256 does not match manifest.sha256.`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a complete catalog content entry against schema and taxonomy.
 */
export function validateContentItem(item, taxonomy = null, config = DEFAULT_CONFIG) {
  const errors = [];
  if (!item || typeof item !== 'object') {
    return { valid: false, errors: ['Content item must be an object.'] };
  }

  if (!isValidContentId(item.id)) {
    errors.push(`Invalid content ID "${item.id}" (lowercase alphanumeric and single hyphens, 3-80 chars).`);
  }
  if (typeof item.name !== 'string' || item.name.trim().length < 2 || item.name.length > 140) {
    errors.push('Item name must be between 2 and 140 characters.');
  }
  if (typeof item.summary !== 'string' || item.summary.trim().length < 10 || item.summary.length > 360) {
    errors.push('Item summary must be between 10 and 360 characters.');
  }
  if (typeof item.publisher !== 'string' || item.publisher.trim().length < 2) {
    errors.push('Item publisher is required.');
  }
  if (item.version !== undefined && item.version !== null && !isValidVersion(item.version)) {
    errors.push(`Invalid version "${item.version}".`);
  }
  if (typeof item.license !== 'string' || item.license.trim().length < 2) {
    errors.push('Item license identifier (e.g. MIT, Apache-2.0, CC-BY-4.0) is required.');
  }
  if (!isIsoDateString(item.uploadedAt)) {
    errors.push('uploadedAt must be a valid ISO-8601 date string.');
  }
  if (!isIsoDateString(item.updatedAt)) {
    errors.push('updatedAt must be a valid ISO-8601 date string.');
  }
  if (typeof item.releaseTag !== 'string' || item.releaseTag.trim().length < 3) {
    errors.push('releaseTag is required.');
  }

  if (!Array.isArray(item.categories) || item.categories.length === 0) {
    errors.push('Item must belong to at least one category.');
  } else if (taxonomy) {
    const validCategoryIds = new Set(taxonomy.categories.map((c) => c.id));
    for (const catId of item.categories) {
      if (!validCategoryIds.has(catId)) {
        errors.push(`Unknown category reference "${catId}".`);
      }
    }
  }

  if (item.subcategories && Array.isArray(item.subcategories) && taxonomy) {
    const validSubIds = new Set(
      taxonomy.categories.flatMap((c) => (c.subcategories || []).map((s) => s.id))
    );
    for (const subId of item.subcategories) {
      if (!validSubIds.has(subId)) {
        errors.push(`Unknown subcategory reference "${subId}".`);
      }
    }
  }

  if (!Array.isArray(item.tags) || item.tags.length === 0) {
    errors.push('Item must include at least one tag.');
  } else {
    for (const tag of item.tags) {
      if (typeof tag !== 'string' || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(tag)) {
        errors.push(`Invalid tag "${tag}" (use lowercase slug format).`);
      }
    }
  }

  if (typeof item.coverImage !== 'string' || !item.coverImage.trim()) {
    errors.push('Item coverImage path is required.');
  }

  if (!Array.isArray(item.files) || item.files.length === 0) {
    errors.push('Item must contain at least one downloadable file entry.');
  } else {
    const seenFileIds = new Set();
    for (const file of item.files) {
      if (seenFileIds.has(file.fileId)) {
        errors.push(`Duplicate fileId "${file.fileId}" inside item "${item.id}".`);
      }
      seenFileIds.add(file.fileId);
      const fileResult = validateFileEntry(file, config);
      if (!fileResult.valid) {
        errors.push(...fileResult.errors);
      }
    }
  }

  if (item.provenance && typeof item.provenance !== 'object') {
    errors.push('provenance must be an object when specified.');
  }

  return { valid: errors.length === 0, errors };
}
