/**
 * Friendly, modern Item Detail Page (#/item/:id).
 * Puts the primary Download button front-and-center for everyday users while keeping
 * SHA-256 verification, split manifests, and provenance cleanly accessible in expandable details.
 */

import {
  escapeHtml,
  formatBytes,
  formatDate,
  shortHash,
} from '../../../packages/shared/index.js';
import { bindImageFallbacks, renderEditionCard } from '../components/cards.js';
import { loadItemDetail } from '../lib/catalog-client.js';
import { icon } from '../lib/icons.js';
import { renderSafeMarkdown } from '../lib/markdown-engine.js';
import { renderNotFoundPage } from './info-pages.js';

function renderDetailSkeleton() {
  return `
    <div class="detail-hero">
      <div class="skeleton" style="aspect-ratio:16/10;width:100%;"></div>
      <div>
        <div class="skeleton" style="width:120px;height:22px;margin-bottom:0.75rem;"></div>
        <div class="skeleton" style="width:70%;height:34px;margin-bottom:0.85rem;"></div>
        <div class="skeleton" style="width:100%;height:56px;margin-bottom:1.25rem;"></div>
        <div class="skeleton" style="width:180px;height:44px;"></div>
      </div>
    </div>
  `;
}

export async function renderItemDetailPage(
  container,
  { itemId, catalog, config, categoriesById, downloadManager, onOpenDownloads, showToast }
) {
  container.innerHTML = renderDetailSkeleton();

  let item;
  try {
    item = await loadItemDetail(itemId);
  } catch (err) {
    if (err.status === 404) {
      renderNotFoundPage(container, `Item “${itemId}” does not exist in this archive.`);
    } else {
      container.innerHTML = `
        <div class="state-panel">
          <h2>Could not load this item</h2>
          <p>${escapeHtml(err.message)}. Please check your connection and try again.</p>
          <button type="button" class="btn btn-primary btn-sm" id="retry-item-btn">Try again</button>
        </div>
      `;
      container.querySelector('#retry-item-btn')?.addEventListener('click', () => {
        renderItemDetailPage(container, {
          itemId,
          catalog,
          config,
          categoriesById,
          downloadManager,
          onOpenDownloads,
          showToast,
        });
      });
    }
    return;
  }

  document.title = `${item.name} — Kardiv`;

  const primaryCat = categoriesById.get(item.categories[0]);
  const primaryFile = item.files[0];
  const itemsById = new Map(catalog.items.map((i) => [i.id, i]));
  const relatedItems = (item.relatedIds || []).map((id) => itemsById.get(id)).filter(Boolean);
  const docsHtml = renderSafeMarkdown(item.descriptionMarkdown || '');
  const changelogHtml = item.changelogMarkdown ? renderSafeMarkdown(item.changelogMarkdown) : '';
  const hasScreenshots = Array.isArray(item.screenshots) && item.screenshots.length > 0;

  const reportUrl = `${config.repository.issueReportUrl}&title=${encodeURIComponent(
    `[Suspicious Content] ${item.id} (${item.releaseTag})`
  )}`;

  container.innerHTML = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="#/">Home</a><span>/</span>
      ${
        primaryCat
          ? `<a href="#/categories/${encodeURIComponent(primaryCat.id)}">${escapeHtml(primaryCat.name)}</a><span>/</span>`
          : ''
      }
      <span>${escapeHtml(item.name)}</span>
    </nav>

    <section class="detail-hero">
      <div class="detail-cover-frame">
        <img
          src="${escapeHtml(item.coverImage)}"
          alt="${escapeHtml(item.name)}"
          data-fallback-title="${escapeHtml(item.name)}"
        />
      </div>

      <div>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.45rem;margin-bottom:0.65rem;">
          ${
            primaryCat
              ? `<a href="#/categories/${encodeURIComponent(primaryCat.id)}" class="badge">${escapeHtml(primaryCat.name)}</a>`
              : ''
          }
          <span class="badge badge-verified">${icon('shieldCheck', 12)} Verified download</span>
          <span class="badge">${escapeHtml(item.license)}</span>
        </div>

        <h1 class="page-title">${escapeHtml(item.name)}</h1>
        <p class="subtitle">${escapeHtml(item.summary)}</p>

        <div class="detail-cta-row">
          ${
            primaryFile
              ? `<button type="button" class="btn btn-primary" data-download-file="${escapeHtml(primaryFile.fileId)}">
                  ${icon('download', 17)} Download (${formatBytes(primaryFile.size)})
                </button>`
              : ''
          }
          ${
            item.files.length > 1
              ? `<a href="#files-section" class="btn btn-secondary">All ${item.files.length} files</a>`
              : ''
          }
        </div>

        <div class="detail-quick-facts">
          <span><strong>By</strong> ${escapeHtml(item.publisher)}</span>
          ${item.version ? `<span><strong>Version</strong> ${escapeHtml(item.version)}</span>` : ''}
          <span><strong>Updated</strong> ${formatDate(item.updatedAt)}</span>
          <span><strong>Total</strong> ${formatBytes(item.totalSize)}</span>
        </div>
      </div>
    </section>

    <div class="detail-layout">
      <div>
        <section id="files-section" aria-labelledby="assets-heading">
          <div class="section-header" style="margin-bottom:0.9rem;">
            <h2 id="assets-heading" class="section-heading">Files (${item.files.length})</h2>
            ${
              item.files.length > 1
                ? `<button type="button" id="download-all-btn" class="btn btn-secondary btn-sm">
                    ${icon('download', 14)} Download all
                  </button>`
                : ''
            }
          </div>

          <div class="asset-list">
            ${item.files
              .map(
                (file, idx) => `
                  <div class="asset-card">
                    <div class="asset-row-top">
                      <div>
                        <div class="asset-title">${escapeHtml(file.label)}</div>
                        <div class="asset-filename">
                          ${escapeHtml(file.filename)} · ${formatBytes(file.size)}
                          ${
                            file.delivery === 'split' && file.manifest
                              ? ` · Automatically joined from ${file.manifest.chunkCount} parts`
                              : ''
                          }
                        </div>
                      </div>

                      <button
                        type="button"
                        class="btn ${idx === 0 ? 'btn-primary' : 'btn-secondary'} btn-sm"
                        data-download-file="${escapeHtml(file.fileId)}"
                      >
                        ${icon('download', 14)} Download
                      </button>
                    </div>

                    <details class="tech-details">
                      <summary>File verification &amp; technical details</summary>
                      <div style="margin-top:0.65rem;display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;font-size:0.8rem;color:var(--ink-secondary);">
                        <span>SHA-256:</span>
                        <code class="font-mono" title="${escapeHtml(file.sha256)}">${shortHash(file.sha256, 16, 12)}</code>
                        <button
                          type="button"
                          class="btn btn-ghost btn-sm"
                          style="height:28px;padding:0 0.6rem;font-size:0.76rem;"
                          data-copy-sha="${escapeHtml(file.sha256)}"
                        >
                          ${icon('copy', 12)} Copy
                        </button>
                      </div>
                      ${
                        file.delivery === 'split' && file.manifest
                          ? `<ul class="chunk-spec-list">
                              ${file.manifest.chunks
                                .map(
                                  (c) => `
                                    <li class="chunk-spec-item">
                                      <span>Part ${c.index + 1} · ${escapeHtml(c.filename)}</span>
                                      <span>${formatBytes(c.size)}</span>
                                    </li>
                                  `
                                )
                                .join('')}
                            </ul>`
                          : ''
                      }
                    </details>
                  </div>
                `
              )
              .join('')}
          </div>
        </section>

        <div class="tab-bar" role="tablist" aria-label="Details">
          <button type="button" class="tab-btn" role="tab" aria-selected="true" data-tab="docs">Overview</button>
          ${
            changelogHtml
              ? `<button type="button" class="tab-btn" role="tab" aria-selected="false" data-tab="changelog">What’s New</button>`
              : ''
          }
          ${
            hasScreenshots
              ? `<button type="button" class="tab-btn" role="tab" aria-selected="false" data-tab="screenshots">Screenshots (${item.screenshots.length})</button>`
              : ''
          }
        </div>

        <div id="tab-panel-docs" class="prose" role="tabpanel">${docsHtml}</div>

        ${
          changelogHtml
            ? `<div id="tab-panel-changelog" class="prose" role="tabpanel" hidden>${changelogHtml}</div>`
            : ''
        }

        ${
          hasScreenshots
            ? `<div id="tab-panel-screenshots" role="tabpanel" hidden>
                <div class="screenshots-grid">
                  ${item.screenshots
                    .map(
                      (s) => `
                        <figure class="screenshot-thumb" style="margin:0;">
                          <img src="${escapeHtml(s.url)}" alt="${escapeHtml(s.caption)}" loading="lazy" />
                          <figcaption class="screenshot-caption">${escapeHtml(s.caption)}</figcaption>
                        </figure>
                      `
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }
      </div>

      <aside aria-label="Release info">
        <div class="side-card">
          <h3>Release &amp; Safety</h3>
          <p style="margin:0 0 0.85rem;font-size:0.84rem;color:var(--ink-secondary);line-height:1.55;">
            Files are checked automatically with SHA-256 before saving to confirm they were not corrupted in transit. Checksums verify integrity, not software safety.
          </p>
          <div style="display:flex;flex-direction:column;gap:0.5rem;">
            <a href="${escapeHtml(item.releaseUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
              ${icon('external', 14)} View on GitHub Releases
            </a>
            <a href="${reportUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">
              ${icon('flag', 14)} Report a Problem
            </a>
          </div>
        </div>

        <div class="side-card">
          <h3>Tags</h3>
          <div style="display:flex;flex-wrap:wrap;gap:0.4rem;">
            ${item.tags
              .map(
                (t) => `<a href="#/tags/${encodeURIComponent(t)}" class="tag-chip">#${escapeHtml(t)}</a>`
              )
              .join('')}
          </div>
        </div>
      </aside>
    </div>

    ${
      relatedItems.length > 0
        ? `<section class="section-block" aria-labelledby="related-heading">
            <div class="section-header">
              <h2 id="related-heading" class="section-heading">Related</h2>
            </div>
            <div class="grid-3">
              ${relatedItems.map((rel) => renderEditionCard(rel, categoriesById)).join('')}
            </div>
          </section>`
        : ''
    }
  `;

  bindImageFallbacks(container);

  container.querySelectorAll('[data-download-file]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const fid = btn.getAttribute('data-download-file');
      const file = item.files.find((f) => f.fileId === fid);
      if (!file) return;
      onOpenDownloads();
      const res = await downloadManager.startDownload(item, file);
      if (res.reason === 'duplicate') {
        showToast('Already downloading this file.');
      }
    });
  });

  container.querySelector('#download-all-btn')?.addEventListener('click', async () => {
    onOpenDownloads();
    for (const file of item.files) {
      await downloadManager.startDownload(item, file);
    }
    showToast(`Started ${item.files.length} download(s).`);
  });

  container.querySelectorAll('[data-copy-sha]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sha = btn.getAttribute('data-copy-sha');
      try {
        await navigator.clipboard.writeText(sha);
        showToast('SHA-256 copied.');
      } catch {
        showToast(`SHA-256: ${sha.slice(0, 20)}…`);
      }
    });
  });

  const tabs = container.querySelectorAll('[data-tab]');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-tab');
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      ['docs', 'changelog', 'screenshots'].forEach((name) => {
        const panel = container.querySelector(`#tab-panel-${name}`);
        if (panel) panel.hidden = name !== target;
      });
    });
  });
}
