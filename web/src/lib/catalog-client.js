/**
 * Read-only static catalog loader with in-memory caching.
 * Never calls the GitHub API on visitor page loads; reads prebuilt JSON indexes from GitHub Pages.
 */

const cache = {
  catalog: null,
  searchIndex: null,
  config: null,
  items: new Map(),
};

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    const err = new Error(`Failed to load ${url} (HTTP ${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export async function loadInitialData() {
  if (cache.catalog && cache.config && cache.searchIndex) {
    return {
      catalog: cache.catalog,
      config: cache.config,
      searchIndex: cache.searchIndex,
    };
  }
  const [catalog, config, searchIndex] = await Promise.all([
    fetchJson('./data/catalog.json'),
    fetchJson('./data/config.json'),
    fetchJson('./data/search-index.json'),
  ]);
  cache.catalog = catalog;
  cache.config = config;
  cache.searchIndex = searchIndex;
  return { catalog, config, searchIndex };
}

export async function loadItemDetail(id) {
  if (cache.items.has(id)) {
    return cache.items.get(id);
  }
  const item = await fetchJson(`./data/items/${encodeURIComponent(id)}.json`);
  cache.items.set(id, item);
  return item;
}

export function getCachedState() {
  return cache;
}
