/**
 * Deterministic Release Naming & Physical Asset Storage Abstraction.
 *
 * Design decision: Dedicated Versioned Releases per Content Item
 *   Tag format:     item/<contentId>/v<version>
 *   Staging tag:    staging/<contentId>/v<version>
 *   Asset filename: <fileId>__<sanitizedOriginalFilename>
 *   Chunk filename: <fileId>__<sanitizedOriginalFilename>.part000
 *   Manifest asset: <fileId>__<sanitizedOriginalFilename>.kardiv-manifest.json
 *
 * Why this convention?
 * 1. Decouples logical content IDs and file IDs from physical GitHub asset filenames.
 * 2. Keeps every version immutable for instant rollbacks without overwriting live assets.
 * 3. Staging draft releases prevent incomplete or failed uploads from ever touching production.
 * 4. GitHub Releases supports up to 1,000 assets per release; dedicating a release per item-version
 *    prevents cross-item collisions and scales cleanly to thousands of entries.
 */

import { isValidContentId, isValidVersion, sanitizeFilename } from './security.js';
import { DEFAULT_CONFIG } from './config.js';

export function buildReleaseTag(contentId, version, options = {}) {
  if (!isValidContentId(contentId)) {
    throw new Error(`Invalid content ID: "${contentId}"`);
  }
  if (!isValidVersion(version)) {
    throw new Error(`Invalid version: "${version}"`);
  }
  const naming = options.releaseNaming || DEFAULT_CONFIG.releaseNaming;
  const prefix = options.staging ? naming.stagingPrefix : naming.tagPrefix;
  const normalizedVersion = version.startsWith('v') ? version : `v${version}`;
  return `${prefix}${naming.tagSeparator}${contentId}${naming.tagSeparator}${normalizedVersion}`;
}

export function buildPhysicalAssetName(fileId, originalFilename) {
  if (!isValidContentId(fileId)) {
    throw new Error(`Invalid fileId: "${fileId}"`);
  }
  const safeOriginal = sanitizeFilename(originalFilename);
  // GitHub Releases rewrites non-ASCII asset filenames on upload; keep physical names strictly ASCII
  const dotIdx = safeOriginal.lastIndexOf('.');
  const rawBase = dotIdx > 0 ? safeOriginal.slice(0, dotIdx) : safeOriginal;
  const rawExt = dotIdx > 0 ? safeOriginal.slice(dotIdx).replace(/[^A-Za-z0-9.]/g, '') : '';
  const asciiBase = rawBase
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  const finalPart = `${asciiBase || 'asset'}${rawExt}`;
  return `${fileId}__${finalPart}`;
}

export function buildChunkFilename(fileId, originalFilename, index, padWidth = 3) {
  if (!Number.isInteger(index) || index < 0) {
    throw new Error(`Invalid chunk index: ${index}`);
  }
  const base = buildPhysicalAssetName(fileId, originalFilename);
  const padded = String(index).padStart(padWidth, '0');
  return `${base}.part${padded}`;
}

export function buildManifestFilename(fileId, originalFilename, options = {}) {
  const naming = options.releaseNaming || DEFAULT_CONFIG.releaseNaming;
  const base = buildPhysicalAssetName(fileId, originalFilename);
  return `${base}${naming.manifestSuffix}`;
}

export function buildGitHubAssetDownloadUrl(owner, repo, releaseTag, assetFilename) {
  const encodedTag = encodeURIComponent(releaseTag);
  const encodedAsset = encodeURIComponent(assetFilename);
  return `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/download/${encodedTag}/${encodedAsset}`;
}

export function buildGitHubReleaseUrl(owner, repo, releaseTag) {
  return `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/tag/${encodeURIComponent(releaseTag)}`;
}
