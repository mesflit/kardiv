/**
 * Categories, Individual Category, Tags, Collections, Recently Added, and Recently Updated pages.
 */

import { escapeHtml, formatDate } from '../../../packages/shared/index.js';
import { bindImageFallbacks, renderEditionCard, renderLedgerTable } from '../components/cards.js';
import { renderNotFoundPage } from './info-pages.js';

export function renderCategoriesIndex(container, { catalog }) {
  container.innerHTML = `
    <div style="margin-bottom:1.75rem;">
      <div class="eyebrow">Archive Taxonomy</div>
      <h1 class="page-title" style="margin-top:0.3rem;">Categories</h1>
      <p style="color:var(--ink-secondary);max-width:60ch;margin-top:0.5rem;">
        Categories are generated from <code>catalog/taxonomy.json</code>. Entries may belong to multiple
        categories and subcategories when appropriate.
      </p>
    </div>

    <div class="grid-3">
      ${catalog.categories
        .map(
          (cat) => `
            <div class="category-tile">
              <div class="category-tile-top">
                <span>${escapeHtml(cat.code)}</span>
                <span>${cat.itemCount} ${cat.itemCount === 1 ? 'edition' : 'editions'}</span>
              </div>
              <h3><a href="#/categories/${encodeURIComponent(cat.id)}">${escapeHtml(cat.name)}</a></h3>
              <p>${escapeHtml(cat.shortDescription)}</p>
              ${
                (cat.subcategories || []).length > 0
                  ? `<div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-top:0.6rem;">
                      ${cat.subcategories
                        .map(
                          (sub) =>
                            `<a href="#/categories/${encodeURIComponent(cat.id)}?sub=${encodeURIComponent(sub.id)}" class="tag-chip">${escapeHtml(sub.name)}</a>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
            </div>
          `
        )
        .join('')}
    </div>
  `;
}

export function renderCategoryDetail(container, { catalog, categoriesById, categoryId, subcategoryId }) {
  const category = categoriesById.get(categoryId);
  if (!category) {
    renderNotFoundPage(container, `Category "${categoryId}" does not exist in the taxonomy.`);
    return;
  }

  const items = catalog.items.filter((item) => {
    if (!item.categories.includes(category.id)) return false;
    if (subcategoryId && !(item.subcategories || []).includes(subcategoryId)) return false;
    return true;
  });

  container.innerHTML = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="#/">Home</a><span>/</span>
      <a href="#/categories">Categories</a><span>/</span>
      <span>${escapeHtml(category.name)}</span>
    </nav>

    <div style="margin-bottom:1.5rem;">
      <div class="eyebrow">${escapeHtml(category.code)} · ${items.length} ${items.length === 1 ? 'edition' : 'editions'}</div>
      <h1 class="page-title" style="margin-top:0.3rem;">${escapeHtml(category.name)}</h1>
      <p style="color:var(--ink-secondary);max-width:60ch;margin-top:0.45rem;">${escapeHtml(category.shortDescription)}</p>

      ${
        (category.subcategories || []).length > 0
          ? `<div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-top:1rem;">
              <a href="#/categories/${encodeURIComponent(category.id)}" class="tag-chip" style="${!subcategoryId ? 'border-color:var(--accent);color:var(--accent);' : ''}">All in ${escapeHtml(category.name)}</a>
              ${category.subcategories
                .map(
                  (sub) =>
                    `<a href="#/categories/${encodeURIComponent(category.id)}?sub=${encodeURIComponent(sub.id)}" class="tag-chip" style="${subcategoryId === sub.id ? 'border-color:var(--accent);color:var(--accent);' : ''}">${escapeHtml(sub.name)}</a>`
                )
                .join('')}
            </div>`
          : ''
      }
    </div>

    ${
      items.length === 0
        ? `<div class="state-panel">
            <div class="eyebrow">Empty Subcategory</div>
            <h2>No published editions in this slice yet.</h2>
            <p>Select another subcategory or return to the full category listing.</p>
            <a href="#/categories/${encodeURIComponent(category.id)}" class="btn btn-secondary">View all ${escapeHtml(category.name)}</a>
          </div>`
        : `<div class="grid-3">${items
            .map((item) => renderEditionCard(item, categoriesById))
            .join('')}</div>`
    }
  `;
  bindImageFallbacks(container);
}

export function renderTagsPage(container, { catalog, categoriesById, activeTag }) {
  if (!activeTag) {
    container.innerHTML = `
      <div style="margin-bottom:1.75rem;">
        <div class="eyebrow">Metadata Descriptors</div>
        <h1 class="page-title" style="margin-top:0.3rem;">Tag Index</h1>
        <p style="color:var(--ink-secondary);max-width:58ch;margin-top:0.45rem;">
          ${catalog.tags.length} indexed tags across ${catalog.itemCount} published editions.
        </p>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:0.55rem;">
        ${catalog.tags
          .map(
            (t) =>
              `<a href="#/tags/${encodeURIComponent(t.id)}" class="tag-chip">#${escapeHtml(t.id)} <span style="color:var(--ink-muted);">(${t.count})</span></a>`
          )
          .join('')}
      </div>
    `;
    return;
  }

  const items = catalog.items.filter((i) => i.tags.includes(activeTag));
  container.innerHTML = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="#/">Home</a><span>/</span>
      <a href="#/tags">Tags</a><span>/</span>
      <span>#${escapeHtml(activeTag)}</span>
    </nav>
    <div style="margin-bottom:1.5rem;">
      <div class="eyebrow">Tag Filter · ${items.length} ${items.length === 1 ? 'edition' : 'editions'}</div>
      <h1 class="page-title" style="margin-top:0.3rem;">#${escapeHtml(activeTag)}</h1>
    </div>
    ${
      items.length === 0
        ? `<div class="state-panel">
            <h2>No editions carry #${escapeHtml(activeTag)}</h2>
            <p>Browse the complete tag directory to discover related releases.</p>
            <a href="#/tags" class="btn btn-secondary">All tags</a>
          </div>`
        : `<div class="grid-3">${items.map((item) => renderEditionCard(item, categoriesById)).join('')}</div>`
    }
  `;
  bindImageFallbacks(container);
}

export function renderCollectionsPage(container, { catalog, categoriesById, collectionId }) {
  const itemsById = new Map(catalog.items.map((i) => [i.id, i]));

  if (!collectionId) {
    container.innerHTML = `
      <div style="margin-bottom:1.75rem;">
        <div class="eyebrow">Editorial Compilations</div>
        <h1 class="page-title" style="margin-top:0.3rem;">Curated Collections</h1>
        <p style="color:var(--ink-secondary);max-width:60ch;margin-top:0.45rem;">
          Thematic sets assembled by Kardiv curators for offline fieldwork, reproducible computing, and open publishing.
        </p>
      </div>
      <div class="grid-3">
        ${catalog.collections
          .map(
            (col) => `
              <a href="#/collections/${encodeURIComponent(col.id)}" class="collection-card">
                <div class="eyebrow">${escapeHtml(col.code)} · ${col.itemIds.length} Editions</div>
                <h2 class="font-serif" style="font-size:1.3rem;">${escapeHtml(col.title)}</h2>
                <p style="margin:0;color:var(--ink-secondary);font-size:0.88rem;">${escapeHtml(col.subtitle)}</p>
                <div class="font-mono" style="margin-top:auto;padding-top:0.65rem;font-size:0.73rem;color:var(--ink-muted);">
                  ${escapeHtml(col.curator)} · Updated ${formatDate(col.updatedAt)}
                </div>
              </a>
            `
          )
          .join('')}
      </div>
    `;
    return;
  }

  const col = catalog.collections.find((c) => c.id === collectionId);
  if (!col) {
    renderNotFoundPage(container, `Collection "${collectionId}" could not be found.`);
    return;
  }

  const colItems = col.itemIds.map((id) => itemsById.get(id)).filter(Boolean);
  container.innerHTML = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="#/">Home</a><span>/</span>
      <a href="#/collections">Collections</a><span>/</span>
      <span>${escapeHtml(col.title)}</span>
    </nav>
    <div style="margin-bottom:1.75rem;">
      <div class="eyebrow">${escapeHtml(col.code)} · Curated by ${escapeHtml(col.curator)} · Updated ${formatDate(col.updatedAt)}</div>
      <h1 class="page-title" style="margin-top:0.35rem;">${escapeHtml(col.title)}</h1>
      <p style="color:var(--ink-secondary);max-width:62ch;margin-top:0.5rem;">${escapeHtml(col.subtitle)}</p>
    </div>
    <div class="grid-3">
      ${colItems.map((item) => renderEditionCard(item, categoriesById)).join('')}
    </div>
  `;
  bindImageFallbacks(container);
}

export function renderRecentPage(container, { catalog, categoriesById, mode }) {
  const isUpdated = mode === 'updated';
  const sorted = [...catalog.items].sort((a, b) =>
    isUpdated
      ? Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
      : Date.parse(b.uploadedAt) - Date.parse(a.uploadedAt)
  );

  container.innerHTML = `
    <div style="margin-bottom:1.5rem;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:1rem;">
      <div>
        <div class="eyebrow">${isUpdated ? 'Release Activity' : 'Accession Chronology'}</div>
        <h1 class="page-title" style="margin-top:0.3rem;">${isUpdated ? 'Recently Updated' : 'Recently Added'}</h1>
      </div>
      <div style="display:flex;gap:0.45rem;">
        <a href="#/recent" class="btn ${!isUpdated ? 'btn-primary' : 'btn-ghost'} btn-sm">Recently Added</a>
        <a href="#/updated" class="btn ${isUpdated ? 'btn-primary' : 'btn-ghost'} btn-sm">Recently Updated</a>
      </div>
    </div>
    ${renderLedgerTable(sorted, categoriesById)}
  `;
}
