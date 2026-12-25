/**
 * Lightweight hash router for zero-config GitHub Pages compatibility.
 * Supports clean routes like #/, #/browse, #/item/orbital-telemetry-corpus, #/search?q=alpine.
 */

export function parseRoute(hashStr = window.location.hash) {
  const raw = (hashStr || '#/').replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  const normalizedPath = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  const segments = normalizedPath.split('/').filter(Boolean).map(decodeURIComponent);
  const params = new URLSearchParams(queryPart);
  return {
    path: normalizedPath,
    segments,
    params,
  };
}

export function navigate(targetHash) {
  const next = targetHash.startsWith('#') ? targetHash : `#${targetHash}`;
  if (window.location.hash === next) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = next;
  }
}
