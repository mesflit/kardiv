/**
 * Minimal-permission GitHub Releases REST API client for Kardiv CLI.
 *
 * Security & Reliability guarantees:
 * - Reads token only from environment (KARDIV_GITHUB_TOKEN or GITHUB_TOKEN), never hardcoded or logged.
 * - Redacts tokens from all error messages.
 * - Supports idempotent release creation (draft staging -> asset upload -> verify -> publish).
 * - Streams asset uploads directly from disk using fs.createReadStream (zero full-file RAM buffering).
 * - Exponential backoff retries for transient 429 / 5xx / network errors.
 */

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { DEFAULT_CONFIG, redactSecrets } from '../../shared/index.js';

const API_BASE = 'https://api.github.com';
const UPLOAD_BASE = 'https://uploads.github.com';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GitHubReleaseClient {
  constructor({ owner, repo, token, config = DEFAULT_CONFIG }) {
    if (!owner || !repo) {
      throw new Error('Repository owner and name must be configured.');
    }
    this.owner = owner;
    this.repo = repo;
    this.token = token || '';
    this.config = config;
  }

  requireToken() {
    if (!this.token) {
      throw new Error(
        'Missing GitHub token. Supply KARDIV_GITHUB_TOKEN (or GITHUB_TOKEN) with minimal `contents: write` scope.'
      );
    }
  }

  headers(extra = {}) {
    const base = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Kardiv-CLI/1.0',
      ...extra,
    };
    if (this.token) {
      base.Authorization = `Bearer ${this.token}`;
    }
    return base;
  }

  async requestJson(method, apiPath, body = null, { allowNotFound = false } = {}) {
    const url = `${API_BASE}${apiPath}`;
    const attempts = this.config.limits.uploadRetryAttempts;
    const baseDelay = this.config.limits.uploadRetryBaseDelayMs;

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      try {
        const res = await fetch(url, {
          method,
          headers: this.headers(body ? { 'Content-Type': 'application/json' } : {}),
          body: body ? JSON.stringify(body) : undefined,
        });

        if (allowNotFound && res.status === 404) {
          return null;
        }

        if (res.status === 429 || res.status >= 500) {
          if (attempt < attempts) {
            const retryAfter = Number.parseInt(res.headers.get('retry-after') || '0', 10);
            const delay = retryAfter > 0 ? retryAfter * 1000 : baseDelay * 2 ** (attempt - 1);
            await sleep(delay);
            continue;
          }
        }

        const text = await res.text();
        if (!res.ok) {
          throw new Error(
            redactSecrets(`GitHub API ${method} ${apiPath} failed (${res.status}): ${text.slice(0, 400)}`)
          );
        }
        return text ? JSON.parse(text) : null;
      } catch (err) {
        if (attempt >= attempts) {
          throw new Error(redactSecrets(err.message));
        }
        await sleep(baseDelay * 2 ** (attempt - 1));
      }
    }
    return null;
  }

  async getReleaseByTag(tag) {
    return this.requestJson(
      'GET',
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/releases/tags/${encodeURIComponent(tag)}`,
      null,
      { allowNotFound: true }
    );
  }

  async listReleases(perPage = 100) {
    return this.requestJson(
      'GET',
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/releases?per_page=${perPage}`
    );
  }

  /**
   * Idempotently gets or creates a DRAFT staging release so partial uploads
   * are never visible publicly until every asset is verified.
   */
  async ensureDraftRelease(tag, name, body) {
    this.requireToken();
    const releases = await this.listReleases(100);
    const existing = releases.find((r) => r.tag_name === tag);
    if (existing) {
      return existing;
    }
    return this.requestJson(
      'POST',
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/releases`,
      {
        tag_name: tag,
        name,
        body,
        draft: true,
        prerelease: false,
      }
    );
  }

  async deleteAsset(assetId) {
    this.requireToken();
    return this.requestJson(
      'DELETE',
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/releases/assets/${assetId}`
    );
  }

  /**
   * Idempotent streaming upload of an asset file to a release.
   * If an asset with the exact same name and byte size already exists, skips re-upload.
   * If a partial/mismatched asset exists, deletes it cleanly before retrying.
   */
  async uploadAssetStreaming(release, assetFilename, localPath, contentType = 'application/octet-stream') {
    this.requireToken();
    const stat = await fsp.stat(localPath);
    const existing = (release.assets || []).find((a) => a.name === assetFilename);

    if (existing) {
      if (existing.size === stat.size && existing.state === 'uploaded') {
        return { asset: existing, skipped: true };
      }
      await this.deleteAsset(existing.id);
    }

    const uploadUrl = `${UPLOAD_BASE}/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/releases/${release.id}/assets?name=${encodeURIComponent(assetFilename)}`;
    const attempts = this.config.limits.uploadRetryAttempts;
    const baseDelay = this.config.limits.uploadRetryBaseDelayMs;

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      try {
        const nodeStream = fs.createReadStream(localPath);
        const res = await fetch(uploadUrl, {
          method: 'POST',
          headers: this.headers({
            'Content-Type': contentType,
            'Content-Length': String(stat.size),
          }),
          body: nodeStream,
          duplex: 'half',
        });

        if (res.status === 429 || res.status >= 500) {
          if (attempt < attempts) {
            await sleep(baseDelay * 2 ** (attempt - 1));
            continue;
          }
        }

        const text = await res.text();
        if (!res.ok) {
          throw new Error(
            redactSecrets(`Asset upload "${assetFilename}" failed (${res.status}): ${text.slice(0, 400)}`)
          );
        }
        return { asset: JSON.parse(text), skipped: false };
      } catch (err) {
        if (attempt >= attempts) {
          throw new Error(redactSecrets(err.message));
        }
        await sleep(baseDelay * 2 ** (attempt - 1));
      }
    }
    throw new Error(`Upload retries exhausted for "${assetFilename}".`);
  }

  async publishRelease(releaseId, { tag_name, name, body } = {}) {
    this.requireToken();
    return this.requestJson(
      'PATCH',
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/releases/${releaseId}`,
      {
        ...(tag_name ? { tag_name } : {}),
        ...(name ? { name } : {}),
        ...(body ? { body } : {}),
        draft: false,
      }
    );
  }

  async deleteRelease(releaseId) {
    this.requireToken();
    return this.requestJson(
      'DELETE',
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/releases/${releaseId}`
    );
  }

  async getReleaseById(releaseId) {
    return this.requestJson(
      'GET',
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/releases/${releaseId}`
    );
  }
}
