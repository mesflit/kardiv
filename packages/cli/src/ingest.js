/**
 * Hardened URL ingestion helper used by the isolated GitHub Actions ingestion workflow
 * and administrator CLI.
 *
 * Security controls:
 * - Strictly HTTPS only.
 * - Host must match explicitly configured allowedIngestHosts.
 * - Resolves DNS and rejects any private, loopback, link-local, metadata, or reserved IPs (anti-SSRF).
 * - Manually follows up to 5 redirects, re-validating HTTPS, allowlist, and DNS on every hop.
 * - Enforces configurable byte cap and timeout.
 * - Never executes downloaded files and never passes untrusted strings to a shell.
 * - Optionally verifies expected SHA-256 checksum during streaming write.
 */

import dns from 'node:dns/promises';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import crypto from 'node:crypto';
import {
  DEFAULT_CONFIG,
  isPrivateOrReservedIp,
  isValidSha256,
  normalizeSha256,
} from '../../shared/index.js';

const MAX_REDIRECTS = 5;

export async function assertSafeIngestUrl(rawUrl, allowedHosts = DEFAULT_CONFIG.security.allowedIngestHosts) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Ingestion URL is malformed.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(`Refusing non-HTTPS ingestion URL: "${parsed.protocol}".`);
  }
  if (parsed.username || parsed.password) {
    throw new Error('Ingestion URL must not contain embedded credentials.');
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error(`Refusing internal hostname "${host}".`);
  }

  const hostAllowed = allowedHosts.some((allowed) => {
    const target = allowed.toLowerCase();
    return host === target || host.endsWith(`.${target}`);
  });
  if (!hostAllowed) {
    throw new Error(`Host "${host}" is not in allowedIngestHosts.`);
  }

  // Resolve all A and AAAA records and verify none point to private/internal networks
  const records = await dns.lookup(host, { all: true, verbatim: true });
  if (!records || records.length === 0) {
    throw new Error(`DNS lookup returned no addresses for "${host}".`);
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error(`SSRF guard blocked "${host}" resolving to non-public address.`);
    }
  }

  return parsed;
}

export async function safeDownloadUrlToFile({
  sourceUrl,
  outputPath,
  expectedSha256 = null,
  config = DEFAULT_CONFIG,
}) {
  const maxBytes = config.limits.ingestMaxFileBytes;
  const timeoutMs = config.limits.ingestTimeoutMs;
  const allowedHosts = config.security.allowedIngestHosts;

  if (expectedSha256 && !isValidSha256(expectedSha256)) {
    throw new Error('Provided expectedSha256 is not a valid 64-character hex SHA-256 digest.');
  }

  let currentUrl = sourceUrl;
  let response = null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      await assertSafeIngestUrl(currentUrl, allowedHosts);

      const res = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'Kardiv-Ingest/1.0' },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) {
          throw new Error(`Redirect (${res.status}) missing Location header.`);
        }
        if (hop === MAX_REDIRECTS) {
          throw new Error(`Exceeded maximum redirect hops (${MAX_REDIRECTS}).`);
        }
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }

      if (!res.ok) {
        throw new Error(`Source server returned HTTP ${res.status}.`);
      }

      response = res;
      break;
    }

    const declaredLength = Number.parseInt(response.headers.get('content-length') || '0', 10);
    if (declaredLength > maxBytes) {
      throw new Error(`Declared Content-Length (${declaredLength}) exceeds ingestMaxFileBytes (${maxBytes}).`);
    }

    const tmpPath = `${outputPath}.kardiv-ingest`;
    const ws = fs.createWriteStream(tmpPath, { mode: 0o600 });
    const hash = crypto.createHash('sha256');
    let downloadedBytes = 0;

    try {
      for await (const chunk of response.body) {
        downloadedBytes += chunk.length;
        if (downloadedBytes > maxBytes) {
          throw new Error(`Downloaded stream exceeded ingestMaxFileBytes (${maxBytes}).`);
        }
        hash.update(chunk);
        if (!ws.write(chunk)) {
          await new Promise((resolve) => ws.once('drain', resolve));
        }
      }
      await new Promise((resolve, reject) => {
        ws.end(() => resolve());
        ws.on('error', reject);
      });
    } catch (err) {
      ws.destroy();
      await fsp.rm(tmpPath, { force: true });
      throw err;
    }

    const actualSha256 = hash.digest('hex');
    if (expectedSha256 && actualSha256 !== normalizeSha256(expectedSha256)) {
      await fsp.rm(tmpPath, { force: true });
      throw new Error(
        `SHA-256 verification failed: expected ${normalizeSha256(expectedSha256)}, got ${actualSha256}.`
      );
    }

    await fsp.rename(tmpPath, outputPath);
    return {
      finalUrl: currentUrl,
      size: downloadedBytes,
      sha256: actualSha256,
      contentType: response.headers.get('content-type') || 'application/octet-stream',
    };
  } finally {
    clearTimeout(timer);
  }
}
