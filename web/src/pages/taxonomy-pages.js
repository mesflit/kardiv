/**
 * Friendly Categories, Tags, Collections, Recently Added, and Recently Updated pages.
 */

import { escapeHtml, formatDate } from '../../../packages/shared/index.js';
import { bindImageFallbacks, renderEditionCard, renderLedgerTable } from '../components/cards.js';
import { categoryIcon } from '../lib/icons.js';
import { renderNotFoundPage } from './info-pages.js';

export function renderCategoriesIndex(container, { catalog }) {
  container.innerHTML = `
    <div style="margin-bottom:1.75rem;">
      <h1 class="page-title">Categories</h1>
      <p class="subtitle">Browse content organized by type. Categories can be customized in <code>catalog/taxonomy.json</code>.</p>
    </div>

    <div class="grid-3">
      ${catalog.categories
        .map(
          (cat) => `
            <div class="category-tile">
              <div class="category-icon-box">${categoryIcon(cat.id, 20)}</div>
              <h3><a href="#/categories/${encodeURIComponent(cat.id)}">${escapeHtml(cat.name)}</a></h3>
              <p>${escapeHtml(cat.shortDescription)}</p>
              ${
                (cat.subcategories || []).length > 0
                  ? `<div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-top:0.5rem;">
                      ${cat.subcategories
                        .map(
                          (sub) =>
                            `<a href="#/categories/${encodeURIComponent(cat.id)}?sub=${encodeURIComponent(sub.id)}" class="tag-chip">${escapeHtml(sub.name)}</a>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
              <div class="category-count">${cat.itemCount} ${cat.itemCount === 1 ? 'item' : 'items'}</div>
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
    renderNotFoundPage(container, `Category “${categoryId}” was not found.`);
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
      <h1 class="page-title">${escapeHtml(category.name)}</h1>
      <p class="subtitle">${escapeHtml(category.shortDescription)}</p>

      ${
        (category.subcategories || []).length > 0
          ? `<div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-top:1rem;">
              <a href="#/categories/${encodeURIComponent(category.id)}" class="cat-pill${!subcategoryId ? ' active' : ''}">All</a>
              ${category.subcategories
                .map(
                  (sub) =>
                    `<a href="#/categories/${encodeURIComponent(category.id)}?sub=${encodeURIComponent(sub.id)}" class="cat-pill${subcategoryId === sub.id ? ' active' : ''}">${escapeHtml(sub.name)}</a>`
                )
                .join('')}
            </div>`
          : ''
      }
    </div>

    ${
      items.length === 0
        ? `<div class="state-panel">
            <h2>No items in ${escapeHtml(category.name)} yet</h2>
            <p>When you publish an entry in this category, it will appear here automatically.</p>
            <div style="display:flex;gap:0.65rem;justify-content:center;flex-wrap:wrap;">
              <a href="#/docs" class="btn btn-primary btn-sm">How to Publish</a>
              <a href="#/categories" class="btn btn-secondary btn-sm">All Categories</a>
            </div>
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
        <h1 class="page-title">Tags</h1>
        <p class="subtitle">Browse topics and keywords across the archive.</p>
      </div>
      ${
        catalog.tags.length === 0
          ? `<div class="state-panel">
              <h2>No tags yet</h2>
              <p>Tags appear here automatically as soon as items are added to the catalog.</p>
              <a href="#/docs" class="btn btn-primary btn-sm">Publishing Guide</a>
            </div>`
          : `<div style="display:flex;flex-wrap:wrap;gap:0.55rem;">
              ${catalog.tags
                .map(
                  (t) =>
                    `<a href="#/tags/${encodeURIComponent(t.id)}" class="tag-chip">#${escapeHtml(t.id)} <span style="color:var(--ink-muted);">(${t.count})</span></a>`
                )
                .join('')}
            </div>`
      }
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
      <h1 class="page-title">#${escapeHtml(activeTag)}</h1>
      <p class="subtitle">${items.length} ${items.length === 1 ? 'item' : 'items'} with this tag</p>
    </div>
    ${
      items.length === 0
        ? `<div class="state-panel">
            <h2>No items tagged #${escapeHtml(activeTag)}</h2>
            <p>Explore other categories or tags in the library.</p>
            <a href="#/tags" class="btn btn-secondary btn-sm">All Tags</a>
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
        <h1 class="page-title">Collections</h1>
        <p class="subtitle">Hand-picked bundles grouping related apps, books, and files together.</p>
      </div>
      ${
        catalog.collections.length === 0
          ? `<div class="state-panel">
              <h2>No collections yet</h2>
              <p>Once you publish items, you can group them into curated collections in <code>catalog/collections.json</code>.</p>
              <a href="#/docs" class="btn btn-primary btn-sm">Learn How</a>
            </div>`
          : `<div class="grid-3">
              ${catalog.collections
                .map(
                  (col) => `
                    <a href="#/collections/${encodeURIComponent(col.id)}" class="collection-card">
                      <span class="badge" style="width:fit-content;">${col.itemIds.length} items</span>
                      <h2 style="font-size:1.15rem;">${escapeHtml(col.title)}</h2>
                      <p style="margin:0;color:var(--ink-secondary);font-size:0.88rem;">${escapeHtml(col.subtitle)}</p>
                      <div style="margin-top:auto;padding-top:0.5rem;font-size:0.78rem;color:var(--ink-muted);">
                        ${escapeHtml(col.curator)} · Updated ${formatDate(col.updatedAt)}
                      </div>
                    </a>
                  `
                )
                .join('')}
            </div>`
      }
    `;
    return;
  }

  const col = catalog.collections.find((c) => c.id === collectionId);
  if (!col) {
    renderNotFoundPage(container, `Collection “${collectionId}” was not found.`);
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
      <h1 class="page-title">${escapeHtml(col.title)}</h1>
      <p class="subtitle">${escapeHtml(col.subtitle)}</p>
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
    <div style="margin-bottom:1.5rem;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:1rem;">
      <div>
        <h1 class="page-title">${isUpdated ? 'Recently Updated' : 'Recently Added'}</h1>
        <p class="subtitle">${isUpdated ? 'Latest releases and file updates.' : 'Newest additions to the archive.'}</p>
      </div>
      <div style="display:flex;gap:0.45rem;">
        <a href="#/recent" class="btn ${!isUpdated ? 'btn-primary' : 'btn-ghost'} btn-sm">Recently Added</a>
        <a href="#/updated" class="btn ${isUpdated ? 'btn-primary' : 'btn-ghost'} btn-sm">Recently Updated</a>
      </div>
    </div>
    ${
      sorted.length === 0
        ? `<div class="state-panel">
            <h2>Nothing here yet</h2>
            <p>Newly published files and updates will show up in this feed automatically.</p>
            <a href="#/docs" class="btn btn-primary btn-sm">How to Publish</a>
          </div>`
        : renderLedgerTable(sorted, categoriesById)
    }
  `;
}
