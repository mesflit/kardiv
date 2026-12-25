/**
 * Full Search Results page with typo tolerance, weighted ranking, combined filters, and highlighting.
 */

import { escapeHtml } from '../../../packages/shared/index.js';
import { bindImageFallbacks, renderEditionCard } from '../components/cards.js';
import { navigate } from '../lib/router.js';
import { searchDocuments } from '../lib/search-engine.js';

export function renderSearchPage(container, { catalog, searchIndex, categoriesById, params }) {
  const q = (params.get('q') || '').trim();
  const cat = params.get('cat') || '';
  const delivery = params.get('delivery') || '';
  const itemsById = new Map(catalog.items.map((i) => [i.id, i]));

  const results = searchDocuments(searchIndex.documents, q, {
    category: cat,
    delivery,
    sort: 'relevance',
  })
    .map(({ doc }) => itemsById.get(doc.id))
    .filter(Boolean);

  container.innerHTML = `
    <div style="margin-bottom:1.5rem;">
      <div class="eyebrow">Client-Side Search Index</div>
      <h1 class="page-title" style="margin-top:0.3rem;">
        ${q ? `Search results for “${escapeHtml(q)}”` : 'Search the Archive'}
      </h1>
    </div>

    <form id="search-page-form" class="filter-bar" role="search">
      <label for="sp-q" class="sr-only">Search query</label>
      <input
        id="sp-q"
        type="search"
        class="filter-input"
        value="${escapeHtml(q)}"
        placeholder="Search titles, descriptions, tags, publishers, versions, filenames…"
      />

      <label for="sp-cat" class="sr-only">Category filter</label>
      <select id="sp-cat" class="filter-select">
        <option value="">All categories</option>
        ${catalog.categories
          .map(
            (c) =>
              `<option value="${escapeHtml(c.id)}"${c.id === cat ? ' selected' : ''}>${escapeHtml(c.name)}</option>`
          )
          .join('')}
      </select>

      <label for="sp-del" class="sr-only">Delivery filter</label>
      <select id="sp-del" class="filter-select">
        <option value="">Any delivery</option>
        <option value="direct"${delivery === 'direct' ? ' selected' : ''}>Direct single asset</option>
        <option value="split"${delivery === 'split' ? ' selected' : ''}>Split multi-chunk</option>
      </select>

      <button type="submit" class="btn btn-primary btn-sm">Apply</button>
    </form>

    <div class="font-mono" style="font-size:0.78rem;color:var(--ink-muted);margin-bottom:1rem;">
      ${results.length} ${results.length === 1 ? 'matching edition' : 'matching editions'}
      ${q ? ` · includes case-insensitive & typo-tolerant matching` : ''}
    </div>

    ${
      results.length === 0
        ? `<div class="state-panel">
            <div class="eyebrow">Empty Results</div>
            <h2>No archived editions matched “${escapeHtml(q || 'your filters')}”.</h2>
            <p>Check spelling, try broader terms (like <code>linux</code>, <code>apk</code>, <code>pdf</code>, or <code>split-archive</code>), or browse by category.</p>
            <div style="display:flex;gap:0.65rem;justify-content:center;flex-wrap:wrap;">
              <a href="#/browse" class="btn btn-primary btn-sm">Browse all editions</a>
              <a href="#/categories" class="btn btn-secondary btn-sm">Explore categories</a>
            </div>
          </div>`
        : `<div class="grid-3">${results
            .map((item) => renderEditionCard(item, categoriesById, { query: q }))
            .join('')}</div>`
    }
  `;

  bindImageFallbacks(container);

  container.querySelector('#search-page-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nextQ = container.querySelector('#sp-q').value.trim();
    const nextCat = container.querySelector('#sp-cat').value;
    const nextDel = container.querySelector('#sp-del').value;
    const sp = new URLSearchParams();
    if (nextQ) sp.set('q', nextQ);
    if (nextCat) sp.set('cat', nextCat);
    if (nextDel) sp.set('delivery', nextDel);
    navigate(`#/search?${sp.toString()}`);
  });
}
