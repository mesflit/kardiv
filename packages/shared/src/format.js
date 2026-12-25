/**
 * Human-readable formatting utilities for sizes, transfer speeds, ETA, dates, and hashes.
 */

const UNITS = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];

export function formatBytes(bytes, decimals = 2) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes === 0) return '0 B';
  const k = 1024;
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), UNITS.length - 1);
  const val = bytes / k ** i;
  const fixed = i === 0 ? 0 : val >= 100 ? 0 : val >= 10 ? 1 : decimals;
  return `${val.toFixed(fixed)} ${UNITS[i]}`;
}

export function formatSpeed(bytesPerSecond) {
  if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return '—';
  return `${formatBytes(bytesPerSecond, 1)}/s`;
}

export function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 86400 * 7) return 'Estimating…';
  const s = Math.ceil(seconds);
  if (s < 60) return `${s}s remaining`;
  const m = Math.floor(s / 60);
  const remS = s % 60;
  if (m < 60) return `${m}m ${remS}s remaining`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return `${h}h ${remM}m remaining`;
}

export function formatDate(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function shortHash(sha256, prefixLen = 12, suffixLen = 8) {
  if (typeof sha256 !== 'string' || sha256.length <= prefixLen + suffixLen + 2) {
    return sha256 || '';
  }
  return `${sha256.slice(0, prefixLen)}…${sha256.slice(-suffixLen)}`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
