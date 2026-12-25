/**
 * Clean, modern content card and list-row renderers.
 */

import { escapeHtml, formatBytes, formatDate } from '../../../packages/shared/index.js';
import { icon } from '../lib/icons.js';
import { highlightText } from '../lib/search-engine.js';

export function renderEditionCard(item, categoriesById, { query = '' } = {}) {
  const primaryCat = categoriesById.get(item.categories[0]);
  const titleHtml = query ? highlightText(item.name, query) : escapeHtml(item.name);
  const summaryHtml = query ? highlightText(item.summary, query) : escapeHtml(item.summary);
  const badgeHtml = item.hasSplitFiles
    ? `<span class="badge badge-split" title="Large file automatically joined on download">${icon('layers', 12)} Large file</span>`
    : `<span class="badge badge-verified" title="Verified download">${icon('shieldCheck', 12)} Verified</span>`;

  return `
    <article class="edition-card">
      <a href="#/item/${encodeURIComponent(item.id)}" class="edition-cover-wrap" aria-label="Open ${escapeHtml(item.name)}">
        <img
          src="${escapeHtml(item.coverImage)}"
          alt="${escapeHtml(item.name)}"
          class="edition-cover"
          loading="lazy"
          data-fallback-title="${escapeHtml(item.name)}"
        />
      </a>
      <div class="edition-body">
        <div class="edition-kicker">
          <span>${escapeHtml(primaryCat ? primaryCat.name : item.categories[0])}</span>
          ${badgeHtml}
        </div>
        <h3 class="edition-title">
          <a href="#/item/${encodeURIComponent(item.id)}">${titleHtml}</a>
        </h3>
        <p class="edition-summary">${summaryHtml}</p>
        <div class="edition-footer">
          <span>${item.version ? `v${escapeHtml(item.version)}` : escapeHtml(item.license)} · ${item.fileCount} ${item.fileCount === 1 ? 'file' : 'files'}</span>
          <span>${formatBytes(item.totalSize)}</span>
        </div>
      </div>
    </article>
  `;
}

export function renderLedgerTable(items, categoriesById) {
  if (!items.length) return '';
  return `
    <div class="ledger-table-wrap">
      <table class="ledger-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Category</th>
            <th>Version</th>
            <th>Size</th>
            <th>Updated</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map((item) => {
              const cat = categoriesById.get(item.categories[0]);
              return `
                <tr>
                  <td>
                    <a href="#/item/${encodeURIComponent(item.id)}" style="font-weight: 600; display: block;">
                      ${escapeHtml(item.name)}
                    </a>
                    <span style="font-size: 0.78rem; color: var(--ink-muted);">
                      ${escapeHtml(item.publisher)} · ${escapeHtml(item.license)}
                    </span>
                  </td>
                  <td>
                    <a href="#/categories/${encodeURIComponent(item.categories[0])}" class="tag-chip">
                      ${escapeHtml(cat ? cat.name : item.categories[0])}
                    </a>
                  </td>
                  <td>${item.version ? `v${escapeHtml(item.version)}` : '—'}</td>
                  <td>${formatBytes(item.totalSize)}</td>
                  <td>${formatDate(item.updatedAt)}</td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

export function bindImageFallbacks(rootEl) {
  rootEl.querySelectorAll('img[data-fallback-title]').forEach((img) => {
    img.addEventListener(
      'error',
      () => {
        const wrap = img.parentElement;
        if (!wrap) return;
        const title = img.getAttribute('data-fallback-title') || 'File';
        img.remove();
        const fallback = document.createElement('div');
        fallback.style.cssText =
          'width:100%;height:100%;display:grid;place-items:center;padding:1.25rem;text-align:center;font-weight:700;color:var(--ink-muted);background:var(--surface-subtle);';
        fallback.textContent = title;
        wrap.prepend(fallback);
      },
      { once: true }
    );
  });
}
