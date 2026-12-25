/**
 * Explore / Browse All Content page with intuitive filters, sorting, and grid/list views.
 */

import { escapeHtml } from '../../../packages/shared/index.js';
import { bindImageFallbacks, renderEditionCard, renderLedgerTable } from '../components/cards.js';
import { icon } from '../lib/icons.js';
import { searchDocuments } from '../lib/search-engine.js';

export function renderBrowsePage(container, { catalog, searchIndex, categoriesById }) {
  if (catalog.items.length === 0) {
    container.innerHTML = `
      <div style="margin-bottom:1.5rem;">
        <h1 class="page-title">Explore</h1>
        <p class="subtitle">Browse every published app, book, dataset, and file in the library.</p>
      </div>
      <div class="state-panel">
        <h2>No items published yet</h2>
        <p>This library is currently empty. Publish your first file using the Kardiv CLI and it will automatically appear here.</p>
        <div style="display:flex;gap:0.65rem;justify-content:center;flex-wrap:wrap;">
          <a href="#/docs" class="btn btn-primary btn-sm">How to Publish</a>
          <a href="#/categories" class="btn btn-secondary btn-sm">View Categories</a>
        </div>
      </div>
    `;
    return;
  }

  const state = {
    query: '',
    category: '',
    delivery: '',
    license: '',
    sort: 'updated',
    view: 'grid',
  };

  const licenses = Array.from(new Set(catalog.items.map((i) => i.license))).sort();
  const itemsById = new Map(catalog.items.map((i) => [i.id, i]));

  function renderResults() {
    const matches = searchDocuments(searchIndex.documents, state.query, {
      category: state.category,
      delivery: state.delivery,
      sort: state.sort,
    })
      .map(({ doc }) => itemsById.get(doc.id))
      .filter((item) => item && (!state.license || item.license === state.license));

    const countEl = container.querySelector('#browse-count');
    if (countEl) {
      countEl.textContent = `Showing ${matches.length} of ${catalog.itemCount} items`;
    }

    const mount = container.querySelector('#browse-results');
    if (!mount) return;

    if (matches.length === 0) {
      mount.innerHTML = `
        <div class="state-panel">
          <h2>No matching items</h2>
          <p>Try clearing a filter or searching with different words.</p>
          <button type="button" class="btn btn-secondary btn-sm" id="reset-browse-filters">Reset filters</button>
        </div>
      `;
      mount.querySelector('#reset-browse-filters')?.addEventListener('click', () => {
        state.query = '';
        state.category = '';
        state.delivery = '';
        state.license = '';
        state.sort = 'updated';
        syncControls();
        renderResults();
      });
      return;
    }

    if (state.view === 'table') {
      mount.innerHTML = renderLedgerTable(matches, categoriesById);
    } else {
      mount.innerHTML = `<div class="grid-3">${matches
        .map((item) => renderEditionCard(item, categoriesById, { query: state.query }))
        .join('')}</div>`;
      bindImageFallbacks(mount);
    }
  }

  function syncControls() {
    container.querySelector('#browse-q').value = state.query;
    container.querySelector('#browse-cat').value = state.category;
    container.querySelector('#browse-delivery').value = state.delivery;
    container.querySelector('#browse-license').value = state.license;
    container.querySelector('#browse-sort').value = state.sort;
  }

  container.innerHTML = `
    <div style="margin-bottom:1.5rem;">
      <h1 class="page-title">Explore</h1>
      <p class="subtitle">Filter by category, file type, or license to find what you need.</p>
    </div>

    <div class="filter-bar" role="region" aria-label="Catalog filters">
      <label for="browse-q" class="sr-only">Filter by keyword</label>
      <input id="browse-q" type="search" class="filter-input" placeholder="Filter by name, tag, or filename…" />

      <label for="browse-cat" class="sr-only">Category</label>
      <select id="browse-cat" class="filter-select">
        <option value="">All categories</option>
        ${catalog.categories
          .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${c.itemCount})</option>`)
          .join('')}
      </select>

      <label for="browse-delivery" class="sr-only">File type</label>
      <select id="browse-delivery" class="filter-select">
        <option value="">All file sizes</option>
        <option value="direct">Standard download</option>
        <option value="split">Large multi-part file</option>
      </select>

      <label for="browse-license" class="sr-only">License</label>
      <select id="browse-license" class="filter-select">
        <option value="">All licenses</option>
        ${licenses.map((l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`).join('')}
      </select>

      <label for="browse-sort" class="sr-only">Sort order</label>
      <select id="browse-sort" class="filter-select">
        <option value="updated">Recently updated</option>
        <option value="added">Newest added</option>
        <option value="name">Name (A–Z)</option>
        <option value="size-desc">Largest first</option>
        <option value="size-asc">Smallest first</option>
      </select>

      <div style="display:flex;gap:0.25rem;margin-left:auto;">
        <button type="button" id="view-grid-btn" class="icon-btn" aria-label="Grid view" title="Grid view">
          ${icon('grid', 15)}
        </button>
        <button type="button" id="view-table-btn" class="icon-btn" aria-label="List view" title="List view">
          ${icon('list', 15)}
        </button>
      </div>
    </div>

    <div style="margin-bottom:1rem;">
      <span id="browse-count" style="font-size:0.84rem;color:var(--ink-muted);font-weight:500;"></span>
    </div>

    <div id="browse-results"></div>
  `;

  container.querySelector('#browse-q').addEventListener('input', (e) => {
    state.query = e.target.value;
    renderResults();
  });
  container.querySelector('#browse-cat').addEventListener('change', (e) => {
    state.category = e.target.value;
    renderResults();
  });
  container.querySelector('#browse-delivery').addEventListener('change', (e) => {
    state.delivery = e.target.value;
    renderResults();
  });
  container.querySelector('#browse-license').addEventListener('change', (e) => {
    state.license = e.target.value;
    renderResults();
  });
  container.querySelector('#browse-sort').addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderResults();
  });
  container.querySelector('#view-grid-btn').addEventListener('click', () => {
    state.view = 'grid';
    renderResults();
  });
  container.querySelector('#view-table-btn').addEventListener('click', () => {
    state.view = 'table';
    renderResults();
  });

  renderResults();
}
