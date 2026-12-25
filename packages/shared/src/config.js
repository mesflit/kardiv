/**
 * Centralized configuration defaults and environment override resolver.
 * Never hardcode platform limits (such as GitHub's 2 GiB asset ceiling) across the codebase;
 * always read limits through this module.
 */

export const DEFAULT_CONFIG = Object.freeze({
  schemaVersion: 1,
  brand: {
    name: 'Kardiv',
    tagline: 'Verifiable digital editions, served from open releases.',
    description:
      'A zero-backend, open-source digital archive and content distribution platform powered by GitHub Releases, GitHub Actions, and static catalogs.',
    license: 'Apache-2.0',
  },
  repository: {
    owner: 'kardiv-archive',
    name: 'kardiv',
    branch: 'main',
    siteBaseUrl: 'https://kardiv-archive.github.io/kardiv',
    issueReportUrl:
      'https://github.com/kardiv-archive/kardiv/issues/new?template=report-suspicious-file.yml',
  },
  limits: {
    githubMaxAssetBytes: 2 * 1024 * 1024 * 1024, // 2 GiB
    defaultChunkSizeBytes: Math.floor(1.8 * 1024 * 1024 * 1024), // 1.8 GiB safety margin
    minChunkSizeBytes: 1024,
    maxChunksPerFile: 500,
    maxFileSizeBytes: 100 * 1024 * 1024 * 1024, // 100 GiB practical ceiling
    maxBrowserBlobFallbackBytes: 512 * 1024 * 1024, // 512 MiB safe in-RAM fallback ceiling
    downloadConcurrency: 3,
    maxDownloadConcurrency: 6,
    uploadRetryAttempts: 4,
    uploadRetryBaseDelayMs: 1500,
    downloadRetryAttempts: 3,
    ingestMaxFileBytes: 5 * 1024 * 1024 * 1024, // 5 GiB
    ingestTimeoutMs: 300000,
    maxZipCompressionRatio: 100,
    maxZipExpandedBytes: 20 * 1024 * 1024 * 1024,
    staleMetadataDays: 365,
  },
  releaseNaming: {
    tagPrefix: 'item',
    tagSeparator: '/',
    stagingPrefix: 'staging',
    manifestSuffix: '.kardiv-manifest.json',
    chunkSuffixPattern: '.part{index}',
  },
  security: {
    allowedDownloadHosts: [
      'github.com',
      'objects.githubusercontent.com',
      'release-assets.githubusercontent.com',
      'raw.githubusercontent.com',
    ],
    allowSameOriginAssets: true,
    allowedIngestHosts: [
      'github.com',
      'releases.ubuntu.com',
      'dl-cdn.alpinelinux.org',
      'archive.org',
      'zenodo.org',
      'f-droid.org',
    ],
  },
});

export function mergeConfig(base, override = {}) {
  return {
    ...base,
    ...override,
    brand: { ...base.brand, ...(override.brand || {}) },
    repository: { ...base.repository, ...(override.repository || {}) },
    limits: { ...base.limits, ...(override.limits || {}) },
    releaseNaming: { ...base.releaseNaming, ...(override.releaseNaming || {}) },
    security: {
      ...base.security,
      ...(override.security || {}),
      allowedDownloadHosts:
        override.security?.allowedDownloadHosts ?? base.security.allowedDownloadHosts,
      allowedIngestHosts:
        override.security?.allowedIngestHosts ?? base.security.allowedIngestHosts,
    },
  };
}

export function applyEnvOverrides(config, env = {}) {
  const next = mergeConfig(DEFAULT_CONFIG, config);
  if (env.KARDIV_REPO_OWNER) next.repository.owner = env.KARDIV_REPO_OWNER.trim();
  if (env.KARDIV_REPO_NAME) next.repository.name = env.KARDIV_REPO_NAME.trim();
  if (env.KARDIV_SITE_BASE_URL) next.repository.siteBaseUrl = env.KARDIV_SITE_BASE_URL.trim();
  if (env.KARDIV_CHUNK_SIZE_BYTES) {
    const parsed = Number.parseInt(env.KARDIV_CHUNK_SIZE_BYTES, 10);
    if (Number.isFinite(parsed) && parsed >= next.limits.minChunkSizeBytes) {
      next.limits.defaultChunkSizeBytes = parsed;
    }
  }
  return next;
}
