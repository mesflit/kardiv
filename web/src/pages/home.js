/**
 * Modern, welcoming homepage for Kardiv.
 * Adapts cleanly whether the archive has 0 items (ready to publish) or hundreds of entries.
 */

import { escapeHtml } from '../../../packages/shared/index.js';
import { renderEditionCard, renderLedgerTable } from '../components/cards.js';
import { categoryIcon, icon } from '../lib/icons.js';
import { navigate } from '../lib/router.js';

export function renderHomePage(container, { catalog, categoriesById }) {
  const hasItems = catalog.items.length > 0;
  const featured = catalog.items.filter((i) => i.featured).slice(0, 3);
  const recentlyAdded = [...catalog.items]
    .sort((a, b) => Date.parse(b.uploadedAt) - Date.parse(a.uploadedAt))
    .slice(0, 4);
  const recentlyUpdated = [...catalog.items]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, 6);

  container.innerHTML = `
    <section class="home-hero" aria-label="Search the library">
      <h1 class="display-title">Open digital library &amp; downloads</h1>
      <p class="home-hero-sub">
        Find and download free, open-source apps, books, tools, and large files — verified automatically in your browser, with no account required.
      </p>

      <form id="home-search-form" class="hero-search-form" role="search">
        <label for="home-search-input" class="sr-only">Search files, apps, or books</label>
        <input
          id="home-search-input"
          type="search"
          class="hero-search-input"
          placeholder="Search apps, books, operating systems, tools…"
        />
        <button type="submit" class="btn btn-primary">${icon('search', 16)} Search</button>
      </form>

      <div class="category-pills" aria-label="Quick categories">
        ${catalog.categories
          .map(
            (cat) => `
              <a href="#/categories/${encodeURIComponent(cat.id)}" class="cat-pill">
                ${categoryIcon(cat.id, 15)}
                <span>${escapeHtml(cat.name)}</span>
              </a>
            `
          )
          .join('')}
      </div>
    </section>

    ${
      !hasItems
        ? `
          <section class="section-block" aria-labelledby="empty-archive-heading">
            <div class="onboarding-card">
              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;">
                <div>
                  <span class="badge badge-verified" style="margin-bottom:0.55rem;">${icon('shieldCheck', 13)} Ready to publish</span>
                  <h2 id="empty-archive-heading" class="section-heading" style="font-size:1.4rem;">Your archive is clean and empty</h2>
                  <p class="subtitle" style="margin-top:0.3rem;max-width:58ch;">
                    No sample files are included. Publish your first real app, book, ISO, or archive in three simple steps — Kardiv handles hashing, large-file splitting, and publishing automatically.
                  </p>
                </div>
                <a href="#/docs" class="btn btn-secondary btn-sm">Read Publishing Guide ${icon('arrowRight', 14)}</a>
              </div>

              <div class="steps-grid">
                <div class="step-box">
                  <span class="step-num">1</span>
                  <h3>Pick any file or folder</h3>
                  <p>Works with apps, APKs, PDFs, ZIPs, datasets, or multi-gigabyte ISOs. Files over 1.8 GB split automatically.</p>
                </div>
                <div class="step-box">
                  <span class="step-num">2</span>
                  <h3>Upload with Kardiv CLI</h3>
                  <p>Run one command locally with your GitHub token to upload assets safely to a GitHub Release with SHA-256 checksums.</p>
                </div>
                <div class="step-box">
                  <span class="step-num">3</span>
                  <h3>Push &amp; go live automatically</h3>
                  <p>Push the generated metadata to <code>main</code>. GitHub Actions validates everything and updates this site automatically.</p>
                </div>
              </div>

              <pre class="cmd-snippet"><code># Example: publish your first file to GitHub Releases
export KARDIV_GITHUB_TOKEN="github_pat_..."
node packages/cli/bin/kardiv.js publish ./my-file.zip --id my-first-release --version 1.0.0</code></pre>
            </div>
          </section>
        `
        : `
          ${
            featured.length > 0
              ? `
                <section class="section-block" aria-labelledby="featured-heading">
                  <div class="section-header">
                    <h2 id="featured-heading" class="section-heading">Featured</h2>
                    <a href="#/browse" class="section-link">See all ${icon('arrowRight', 15)}</a>
                  </div>
                  <div class="grid-3">
                    ${featured.map((item) => renderEditionCard(item, categoriesById)).join('')}
                  </div>
                </section>
              `
              : ''
          }

          <section class="section-block" aria-labelledby="recent-added-heading">
            <div class="section-header">
              <h2 id="recent-added-heading" class="section-heading">Recently Added</h2>
              <a href="#/recent" class="section-link">View all ${icon('arrowRight', 15)}</a>
            </div>
            <div class="grid-4">
              ${recentlyAdded.map((item) => renderEditionCard(item, categoriesById)).join('')}
            </div>
          </section>

          ${
            catalog.collections.length > 0
              ? `
                <section class="section-block" aria-labelledby="collections-heading">
                  <div class="section-header">
                    <h2 id="collections-heading" class="section-heading">Curated Collections</h2>
                    <a href="#/collections" class="section-link">All collections ${icon('arrowRight', 15)}</a>
                  </div>
                  <div class="grid-3">
                    ${catalog.collections
                      .map(
                        (col) => `
                          <a href="#/collections/${encodeURIComponent(col.id)}" class="collection-card">
                            <span class="badge" style="width:fit-content;">${col.itemIds.length} items</span>
                            <h3 style="font-size:1.08rem;">${escapeHtml(col.title)}</h3>
                            <p style="margin:0;color:var(--ink-secondary);font-size:0.88rem;">${escapeHtml(col.subtitle)}</p>
                          </a>
                        `
                      )
                      .join('')}
                  </div>
                </section>
              `
              : ''
          }

          <section class="section-block" aria-labelledby="updated-heading">
            <div class="section-header">
              <h2 id="updated-heading" class="section-heading">Latest Updates</h2>
              <a href="#/updated" class="section-link">All updates ${icon('arrowRight', 15)}</a>
            </div>
            ${renderLedgerTable(recentlyUpdated, categoriesById)}
          </section>
        `
    }

    <section class="section-block" aria-labelledby="categories-heading">
      <div class="section-header">
        <h2 id="categories-heading" class="section-heading">Browse by Category</h2>
        <a href="#/categories" class="section-link">All categories ${icon('arrowRight', 15)}</a>
      </div>
      <div class="grid-4">
        ${catalog.categories
          .map(
            (cat) => `
              <a href="#/categories/${encodeURIComponent(cat.id)}" class="category-tile">
                <div class="category-icon-box">${categoryIcon(cat.id, 20)}</div>
                <h3>${escapeHtml(cat.name)}</h3>
                <p>${escapeHtml(cat.shortDescription)}</p>
                <div class="category-count">${cat.itemCount} ${cat.itemCount === 1 ? 'item' : 'items'}</div>
              </a>
            `
          )
          .join('')}
      </div>
    </section>
  `;

  document.getElementById('home-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('home-search-input')?.value.trim() || '';
    navigate(`#/search?q=${encodeURIComponent(q)}`);
  });
}
