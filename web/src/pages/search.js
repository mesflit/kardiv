/**
 * Friendly Search Results page with highlighting, typo tolerance, and combined filters.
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
      <h1 class="page-title">
        ${q ? `Results for “${escapeHtml(q)}”` : 'Search'}
      </h1>
      <p class="subtitle">Search across titles, descriptions, tags, publishers, and filenames.</p>
    </div>

    <form id="search-page-form" class="filter-bar" role="search">
      <label for="sp-q" class="sr-only">Search query</label>
      <input
        id="sp-q"
        type="search"
        class="filter-input"
        value="${escapeHtml(q)}"
        placeholder="Type a name, keyword, or filename…"
      />

      <label for="sp-cat" class="sr-only">Category</label>
      <select id="sp-cat" class="filter-select">
        <option value="">All categories</option>
        ${catalog.categories
          .map(
            (c) =>
              `<option value="${escapeHtml(c.id)}"${c.id === cat ? ' selected' : ''}>${escapeHtml(c.name)}</option>`
          )
          .join('')}
      </select>

      <label for="sp-del" class="sr-only">File type</label>
      <select id="sp-del" class="filter-select">
        <option value="">All file sizes</option>
        <option value="direct"${delivery === 'direct' ? ' selected' : ''}>Standard download</option>
        <option value="split"${delivery === 'split' ? ' selected' : ''}>Large multi-part file</option>
      </select>

      <button type="submit" class="btn btn-primary btn-sm">Search</button>
    </form>

    <div style="font-size:0.84rem;color:var(--ink-muted);font-weight:500;margin-bottom:1rem;">
      ${results.length} ${results.length === 1 ? 'result' : 'results'} found
    </div>

    ${
      results.length === 0
        ? `<div class="state-panel">
            <h2>${catalog.items.length === 0 ? 'The archive is empty' : `No results for “${escapeHtml(q || 'your filters')}”`}</h2>
            <p>${
              catalog.items.length === 0
                ? 'Publish your first file using the Kardiv CLI to make it searchable here.'
                : 'Check your spelling, try a shorter keyword, or browse by category.'
            }</p>
            <div style="display:flex;gap:0.65rem;justify-content:center;flex-wrap:wrap;">
              <a href="#/categories" class="btn btn-primary btn-sm">Browse Categories</a>
              <a href="#/" class="btn btn-secondary btn-sm">Back Home</a>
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
