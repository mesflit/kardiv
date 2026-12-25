/**
 * Browse All Content page with multi-facet filtering, sorting, and grid/ledger view switch.
 */

import { escapeHtml } from '../../../packages/shared/index.js';
import { bindImageFallbacks, renderEditionCard, renderLedgerTable } from '../components/cards.js';
import { icon } from '../lib/icons.js';
import { searchDocuments } from '../lib/search-engine.js';

export function renderBrowsePage(container, { catalog, searchIndex, categoriesById }) {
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
      countEl.textContent = `${matches.length} of ${catalog.itemCount} editions`;
    }

    const mount = container.querySelector('#browse-results');
    if (!mount) return;

    if (matches.length === 0) {
      mount.innerHTML = `
        <div class="state-panel">
          <div class="eyebrow">No Matching Records</div>
          <h2>No editions match the active filters.</h2>
          <p>Broaden your category, license, or delivery filter to view archived releases.</p>
          <button type="button" class="btn btn-secondary" id="reset-browse-filters">Reset all filters</button>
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
      <div class="eyebrow">Full Catalog Index</div>
      <h1 class="page-title" style="margin-top:0.3rem;">Browse Archive</h1>
    </div>

    <div class="filter-bar" role="region" aria-label="Catalog filters">
      <label for="browse-q" class="sr-only">Filter by keyword</label>
      <input id="browse-q" type="search" class="filter-input" placeholder="Filter by title, tag, publisher, filename…" />

      <label for="browse-cat" class="sr-only">Category</label>
      <select id="browse-cat" class="filter-select">
        <option value="">All categories</option>
        ${catalog.categories
          .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${c.itemCount})</option>`)
          .join('')}
      </select>

      <label for="browse-delivery" class="sr-only">Delivery mode</label>
      <select id="browse-delivery" class="filter-select">
        <option value="">All delivery modes</option>
        <option value="direct">Direct single-asset</option>
        <option value="split">Split multi-chunk (&gt;2 GiB capable)</option>
      </select>

      <label for="browse-license" class="sr-only">License</label>
      <select id="browse-license" class="filter-select">
        <option value="">All licenses</option>
        ${licenses.map((l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`).join('')}
      </select>

      <label for="browse-sort" class="sr-only">Sort order</label>
      <select id="browse-sort" class="filter-select">
        <option value="updated">Recently updated</option>
        <option value="added">Recently added</option>
        <option value="name">Title (A–Z)</option>
        <option value="size-desc">Largest first</option>
        <option value="size-asc">Smallest first</option>
      </select>

      <div style="display:flex;gap:0.25rem;margin-left:auto;">
        <button type="button" id="view-grid-btn" class="icon-btn" aria-label="Card grid view" title="Grid view">
          ${icon('grid', 15)}
        </button>
        <button type="button" id="view-table-btn" class="icon-btn" aria-label="Ledger table view" title="Ledger table view">
          ${icon('list', 15)}
        </button>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;">
      <span id="browse-count" class="font-mono" style="font-size:0.78rem;color:var(--ink-muted);"></span>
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
