/**
 * Security primitives shared across CLI, build pipeline, ingestion workflow, and browser client.
 */

const SHA256_RE = /^[a-f0-9]{64}$/;
const SAFE_ID_RE = /^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/;
const SAFE_VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/;
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;

export function isValidSha256(value) {
  return typeof value === 'string' && SHA256_RE.test(value.toLowerCase());
}

export function normalizeSha256(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function isValidContentId(id) {
  return typeof id === 'string' && SAFE_ID_RE.test(id) && !id.includes('--');
}

export function isValidVersion(version) {
  return typeof version === 'string' && SAFE_VERSION_RE.test(version) && !version.includes('..');
}

/**
 * Validates that a filename is strictly a single-segment safe basename
 * with no path traversal, control characters, or OS-reserved device names.
 */
export function isSafeFilename(name) {
  if (typeof name !== 'string' || name.length === 0 || name.length > 220) {
    return false;
  }
  if (CONTROL_CHARS_RE.test(name)) return false;
  if (name === '.' || name === '..') return false;
  if (name.includes('/') || name.includes('\\') || name.includes('..')) return false;
  if (name.startsWith('.') || name.endsWith('.') || name.endsWith(' ')) return false;
  if (WINDOWS_RESERVED_RE.test(name)) return false;
  if (/[<>:"|?*]/.test(name)) return false;
  return true;
}

export function sanitizeFilename(name, fallback = 'download.bin') {
  if (typeof name !== 'string') return fallback;
  const cleaned = name
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .trim()
    .slice(0, 180);
  if (!cleaned || !isSafeFilename(cleaned)) return fallback;
  return cleaned;
}

/**
 * Prevents directory traversal when resolving relative paths inside a known root.
 */
export function isPathInsideRoot(rootPosix, candidatePosix) {
  const normRoot = rootPosix.replace(/\/+$/, '');
  const normCandidate = candidatePosix.replace(/\/+$/, '');
  return normCandidate === normRoot || normCandidate.startsWith(`${normRoot}/`);
}

/**
 * Validates whether a download URL uses HTTPS (or same-origin relative path if permitted)
 * and matches the configured download host allowlist.
 */
export function validateDownloadUrl(rawUrl, options = {}) {
  const {
    allowedHosts = [],
    allowSameOrigin = true,
    currentOrigin = null,
  } = options;

  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: 'Download URL is empty.' };
  }

  const trimmed = rawUrl.trim();
  if (CONTROL_CHARS_RE.test(trimmed)) {
    return { valid: false, reason: 'Download URL contains control characters.' };
  }

  // Relative same-origin asset path (e.g. ./demo-assets/... or /demo-assets/...)
  if (allowSameOrigin && (trimmed.startsWith('./') || trimmed.startsWith('/'))) {
    if (trimmed.startsWith('//') || trimmed.includes('..')) {
      return { valid: false, reason: 'Relative download path contains disallowed segments.' };
    }
    return { valid: true, isSameOrigin: true, hostname: 'same-origin' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Download URL is malformed.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Download URL must not embed credentials.' };
  }

  if (allowSameOrigin && currentOrigin && parsed.origin === currentOrigin) {
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, reason: 'Unsupported URL scheme.' };
    }
    return { valid: true, isSameOrigin: true, hostname: parsed.hostname };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: `Disallowed URL scheme "${parsed.protocol}"; HTTPS is required.` };
  }

  const host = parsed.hostname.toLowerCase();
  const isAllowed = allowedHosts.some((allowed) => {
    const target = allowed.toLowerCase();
    return host === target || host.endsWith(`.${target}`);
  });

  if (!isAllowed) {
    return {
      valid: false,
      reason: `Host "${host}" is not in the configured allowed download hosts.`,
    };
  }

  return { valid: true, isSameOrigin: false, hostname: host };
}

/**
 * Checks whether an IPv4 or IPv6 address belongs to loopback, private, link-local,
 * carrier-grade NAT, multicast, or unspecified address ranges (SSRF protection).
 */
export function isPrivateOrReservedIp(ip) {
  if (typeof ip !== 'string' || !ip.trim()) return true;
  const addr = ip.trim().toLowerCase();

  // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1
  if (addr.startsWith('::ffff:')) {
    return isPrivateOrReservedIp(addr.slice(7));
  }

  // IPv4 check
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(addr)) {
    const octets = addr.split('.').map((n) => Number.parseInt(n, 10));
    if (octets.some((o) => Number.isNaN(o) || o < 0 || o > 255)) return true;
    const [a, b] = octets;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 0 && octets[2] === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
    if (a >= 224) return true; // multicast & reserved
    return false;
  }

  // IPv6 check
  if (addr.includes(':')) {
    if (addr === '::' || addr === '::1') return true;
    if (addr.startsWith('fc') || addr.startsWith('fd')) return true; // fc00::/7 ULA
    if (/^fe[89ab]/.test(addr)) return true; // fe80::/10 link-local
    if (addr.startsWith('ff')) return true; // multicast
    if (addr.startsWith('2001:db8:')) return true; // documentation
    return false;
  }

  return true;
}

/**
 * Validates ZIP entry paths and sizes against Zip Slip and decompression bombs.
 */
export function inspectArchiveEntries(entries, limits = {}) {
  const maxRatio = limits.maxZipCompressionRatio ?? 100;
  const maxExpandedBytes = limits.maxZipExpandedBytes ?? 20 * 1024 * 1024 * 1024;
  const errors = [];
  let totalUncompressed = 0;

  for (const entry of entries) {
    const entryName = String(entry.name || '');
    if (
      !entryName ||
      entryName.startsWith('/') ||
      entryName.startsWith('\\') ||
      /^[A-Za-z]:/.test(entryName) ||
      entryName.split(/[\\/]/).includes('..') ||
      CONTROL_CHARS_RE.test(entryName)
    ) {
      errors.push(`Unsafe archive entry path (potential Zip Slip): "${entryName}"`);
    }

    const compressed = Number(entry.compressedSize || 0);
    const uncompressed = Number(entry.uncompressedSize || 0);
    if (uncompressed < 0 || compressed < 0) {
      errors.push(`Negative entry size detected in "${entryName}"`);
      continue;
    }

    totalUncompressed += uncompressed;
    if (uncompressed > 1024 * 1024 && compressed > 0) {
      const ratio = uncompressed / compressed;
      if (ratio > maxRatio) {
        errors.push(
          `Suspicious compression ratio (${ratio.toFixed(1)}x > ${maxRatio}x) in "${entryName}" (potential decompression bomb)`
        );
      }
    }
  }

  if (totalUncompressed > maxExpandedBytes) {
    errors.push(
      `Total uncompressed archive size (${totalUncompressed} bytes) exceeds limit (${maxExpandedBytes} bytes)`
    );
  }

  return { safe: errors.length === 0, errors, totalUncompressed };
}

/**
 * Redacts GitHub tokens and Bearer headers before printing any log or error.
 */
export function redactSecrets(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/\b(gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,})\b/g, '[REDACTED_TOKEN]')
    .replace(/(Authorization:\s*(?:Bearer|token)\s+)[^\s"']+/gi, '$1[REDACTED]');
}
