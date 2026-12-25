/**
 * Homepage — Swiss Archival Editorial catalog overview.
 * Displays real, honest catalog metrics (zero fake download counts or marketing fluff).
 */

import { escapeHtml, formatBytes } from '../../../packages/shared/index.js';
import { renderEditionCard, renderLedgerTable } from '../components/cards.js';
import { icon } from '../lib/icons.js';
import { navigate } from '../lib/router.js';

export function renderHomePage(container, { catalog, categoriesById }) {
  const featured = catalog.items.filter((i) => i.featured).slice(0, 3);
  const recentlyAdded = [...catalog.items]
    .sort((a, b) => Date.parse(b.uploadedAt) - Date.parse(a.uploadedAt))
    .slice(0, 4);
  const recentlyUpdated = [...catalog.items]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, 6);

  const totalFiles = catalog.items.reduce((s, i) => s + i.fileCount, 0);
  const totalBytes = catalog.items.reduce((s, i) => s + i.totalSize, 0);

  container.innerHTML = `
    <section class="archive-masthead" aria-label="Archive introduction">
      <div>
        <div class="eyebrow">Open Archival Distribution · GitHub Releases</div>
        <h1 class="display-title" style="margin-top:0.5rem;">
          Verifiable digital editions,<br />served from open releases.
        </h1>
        <p class="masthead-lead">
          Kardiv indexes software, operating systems, books, datasets, and design assets stored directly on
          GitHub Releases. Every file ships with a SHA-256 digest; multi-gigabyte archives split automatically
          and reassemble transparently in your browser.
        </p>
      </div>

      <div class="masthead-search-panel">
        <div class="eyebrow">Query the Catalog</div>
        <form id="home-search-form" class="masthead-search-form" role="search">
          <label for="home-search-input" class="sr-only">Search digital archive</label>
          <input
            id="home-search-input"
            type="search"
            class="masthead-search-input"
            placeholder="Try “alpine”, “apk”, “cartography”, “split”…"
          />
          <button type="submit" class="btn btn-primary">Search</button>
        </form>
        <div class="masthead-ledger">
          <span><strong>${catalog.itemCount}</strong> editions</span>
          <span><strong>${totalFiles}</strong> verified assets</span>
          <span><strong>${formatBytes(totalBytes)}</strong> indexed</span>
          <span><strong>${catalog.categories.length}</strong> categories</span>
        </div>
      </div>
    </section>

    <section class="section-block" aria-labelledby="featured-heading">
      <div class="section-header">
        <div>
          <div class="eyebrow">Curated Highlights</div>
          <h2 id="featured-heading" class="section-heading">Featured Editions</h2>
        </div>
        <a href="#/browse" class="section-link">Browse all editions ${icon('arrowRight', 14)}</a>
      </div>
      <div class="grid-3">
        ${featured.map((item) => renderEditionCard(item, categoriesById)).join('')}
      </div>
    </section>

    <section class="section-block" aria-labelledby="categories-heading">
      <div class="section-header">
        <div>
          <div class="eyebrow">Data-Driven Taxonomy</div>
          <h2 id="categories-heading" class="section-heading">Explore by Category</h2>
        </div>
        <a href="#/categories" class="section-link">All categories ${icon('arrowRight', 14)}</a>
      </div>
      <div class="grid-4">
        ${catalog.categories
          .map(
            (cat) => `
              <a href="#/categories/${encodeURIComponent(cat.id)}" class="category-tile">
                <div class="category-tile-top">
                  <span>${escapeHtml(cat.code)}</span>
                  <span>${cat.itemCount} ${cat.itemCount === 1 ? 'entry' : 'entries'}</span>
                </div>
                <h3>${escapeHtml(cat.name)}</h3>
                <p>${escapeHtml(cat.shortDescription)}</p>
              </a>
            `
          )
          .join('')}
      </div>
    </section>

    <section class="section-block" aria-labelledby="collections-heading">
      <div class="section-header">
        <div>
          <div class="eyebrow">Editorial Compilations</div>
          <h2 id="collections-heading" class="section-heading">Curated Collections</h2>
        </div>
        <a href="#/collections" class="section-link">All collections ${icon('arrowRight', 14)}</a>
      </div>
      <div class="grid-3">
        ${catalog.collections
          .map(
            (col) => `
              <a href="#/collections/${encodeURIComponent(col.id)}" class="collection-card">
                <div class="eyebrow">${escapeHtml(col.code)} · ${col.itemIds.length} Editions</div>
                <h3 class="font-serif" style="font-size:1.25rem;">${escapeHtml(col.title)}</h3>
                <p style="margin:0;color:var(--ink-secondary);font-size:0.87rem;">${escapeHtml(col.subtitle)}</p>
                <div class="font-mono" style="margin-top:auto;padding-top:0.5rem;font-size:0.73rem;color:var(--ink-muted);">
                  Curated by ${escapeHtml(col.curator)}
                </div>
              </a>
            `
          )
          .join('')}
      </div>
    </section>

    <section class="section-block" aria-labelledby="recent-added-heading">
      <div class="section-header">
        <div>
          <div class="eyebrow">New Accessions</div>
          <h2 id="recent-added-heading" class="section-heading">Recently Added</h2>
        </div>
        <a href="#/recent" class="section-link">View accession log ${icon('arrowRight', 14)}</a>
      </div>
      <div class="grid-4">
        ${recentlyAdded.map((item) => renderEditionCard(item, categoriesById)).join('')}
      </div>
    </section>

    <section class="section-block" aria-labelledby="updated-heading">
      <div class="section-header">
        <div>
          <div class="eyebrow">Release Ledger</div>
          <h2 id="updated-heading" class="section-heading">Recently Updated Editions</h2>
        </div>
        <a href="#/updated" class="section-link">Full update log ${icon('arrowRight', 14)}</a>
      </div>
      ${renderLedgerTable(recentlyUpdated, categoriesById)}
    </section>

    <section class="section-block" aria-label="Archival integrity and verification">
      <div class="side-card" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1.5rem;margin-bottom:0;">
        <div>
          <div class="eyebrow">Zero Backend · Full Provenance</div>
          <h2 class="section-heading" style="margin-top:0.35rem;">Built to verify, not merely link.</h2>
          <p style="color:var(--ink-secondary);font-size:0.89rem;margin:0.65rem 0 0;">
            Try Kardiv's live split-file reconstruction right now on
            <a href="#/item/orbital-telemetry-corpus" style="color:var(--accent);text-decoration:underline;">Orbital Telemetry Corpus</a>
            (4-part verified archive) or single-asset hashing on
            <a href="#/item/unix-systems-primer" style="color:var(--accent);text-decoration:underline;">Unix Systems Primer</a>.
          </p>
        </div>
        <div>
          <div class="eyebrow">Integrity vs. Safety</div>
          <p style="color:var(--ink-secondary);font-size:0.87rem;margin:0.45rem 0 0;">
            Every asset download is checked against its published SHA-256 digest before saving. Cryptographic
            digests prove byte-for-byte integrity from release publication—they do not guarantee that upstream
            software is bug-free or harmless. Review <a href="#/security" style="color:var(--accent);text-decoration:underline;">Security & Provenance</a> before running binaries.
          </p>
        </div>
      </div>
    </section>
  `;

  document.getElementById('home-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('home-search-input')?.value.trim() || '';
    navigate(`#/search?q=${encodeURIComponent(q)}`);
  });
}
