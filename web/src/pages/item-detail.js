/**
 * Permanent Content Detail Page (#/item/:id).
 * Loads full per-item JSON on demand so the initial catalog payload stays compact.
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
    <div style="margin-bottom:1.5rem;">
      <div class="skeleton" style="width:180px;height:14px;margin-bottom:1rem;"></div>
      <div class="detail-hero">
        <div class="skeleton" style="aspect-ratio:4/3;width:100%;"></div>
        <div>
          <div class="skeleton" style="width:140px;height:16px;margin-bottom:0.75rem;"></div>
          <div class="skeleton" style="width:75%;height:38px;margin-bottom:1rem;"></div>
          <div class="skeleton" style="width:100%;height:64px;margin-bottom:1rem;"></div>
          <div class="skeleton" style="width:100%;height:84px;"></div>
        </div>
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
      renderNotFoundPage(container, `No archived edition exists with ID “${itemId}”.`);
    } else {
      container.innerHTML = `
        <div class="state-panel">
          <div class="eyebrow">Catalog Load Error</div>
          <h2>Unable to load edition metadata.</h2>
          <p>${escapeHtml(err.message)}. Check your network connection and retry.</p>
          <button type="button" class="btn btn-primary btn-sm" id="retry-item-btn">Retry</button>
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

  document.title = `${item.name} — Kardiv Archive`;

  const primaryCat = categoriesById.get(item.categories[0]);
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
          alt="${escapeHtml(item.name)} cover artwork"
          data-fallback-title="${escapeHtml(item.name)}"
        />
      </div>

      <div>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;margin-bottom:0.6rem;">
          ${item.accessionCode ? `<span class="badge">${escapeHtml(item.accessionCode)}</span>` : ''}
          ${
            item.hasSplitFiles
              ? `<span class="badge badge-split">${icon('layers', 12)} Split-Chunk Release</span>`
              : `<span class="badge badge-verified">${icon('shieldCheck', 12)} SHA-256 Verified</span>`
          }
          <span class="badge">${escapeHtml(item.license)}</span>
        </div>

        <h1 class="page-title">${escapeHtml(item.name)}</h1>
        <p style="margin:0.7rem 0 0;color:var(--ink-secondary);font-size:1rem;max-width:62ch;">
          ${escapeHtml(item.summary)}
        </p>

        <div class="detail-meta-grid">
          <div>
            <div class="meta-cell-label">Publisher</div>
            <div class="meta-cell-value">${escapeHtml(item.publisher)}</div>
          </div>
          <div>
            <div class="meta-cell-label">Version</div>
            <div class="meta-cell-value font-mono">${item.version ? `v${escapeHtml(item.version)}` : 'Unversioned'}</div>
          </div>
          <div>
            <div class="meta-cell-label">Total Size</div>
            <div class="meta-cell-value font-mono">${formatBytes(item.totalSize)} (${item.fileCount} ${item.fileCount === 1 ? 'file' : 'files'})</div>
          </div>
          <div>
            <div class="meta-cell-label">Uploaded / Updated</div>
            <div class="meta-cell-value font-mono">${formatDate(item.uploadedAt)} / ${formatDate(item.updatedAt)}</div>
          </div>
        </div>
      </div>
    </section>

    <div class="detail-layout">
      <div>
        <section aria-labelledby="assets-heading">
          <div class="section-header" style="margin-bottom:1rem;">
            <div>
              <div class="eyebrow">GitHub Release Assets</div>
              <h2 id="assets-heading" class="section-heading">Downloadable Files (${item.files.length})</h2>
            </div>
            ${
              item.files.length > 1
                ? `<button type="button" id="download-all-btn" class="btn btn-secondary btn-sm">
                    ${icon('download', 14)} Download all (${item.files.length})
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
                          ${escapeHtml(file.filename)} · ${formatBytes(file.size)} · ${escapeHtml(file.mimeType)}
                          ${file.delivery === 'split' && file.manifest ? ` · <strong>${file.manifest.chunkCount} chunks</strong>` : ''}
                        </div>
                        ${
                          file.notes
                            ? `<div style="font-size:0.81rem;color:var(--verified);margin-top:0.35rem;">${escapeHtml(file.notes)}</div>`
                            : ''
                        }
                      </div>

                      <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
                        <button
                          type="button"
                          class="btn ${idx === 0 ? 'btn-accent' : 'btn-primary'} btn-sm"
                          data-download-file="${escapeHtml(file.fileId)}"
                        >
                          ${icon('download', 14)}
                          ${file.delivery === 'split' ? 'Download & Reconstruct' : 'Verified Download'}
                        </button>
                      </div>
                    </div>

                    <div class="asset-checksum-bar">
                      <span>SHA-256:</span>
                      <code title="${escapeHtml(file.sha256)}">${shortHash(file.sha256, 16, 12)}</code>
                      <button
                        type="button"
                        class="btn btn-ghost btn-sm"
                        style="height:24px;padding:0 0.45rem;font-size:0.71rem;"
                        data-copy-sha="${escapeHtml(file.sha256)}"
                      >
                        ${icon('copy', 12)} Copy SHA-256
                      </button>
                    </div>

                    ${
                      file.delivery === 'split' && file.manifest
                        ? `<details class="manifest-details">
                            <summary>Inspect Split-File Manifest v${file.manifest.schemaVersion} (${file.manifest.chunkCount} sequential chunks)</summary>
                            <ul class="chunk-spec-list">
                              ${file.manifest.chunks
                                .map(
                                  (c) => `
                                    <li class="chunk-spec-item">
                                      <span>Part ${String(c.index + 1).padStart(2, '0')}</span>
                                      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escapeHtml(c.filename)}">${escapeHtml(c.filename)}</span>
                                      <span>${formatBytes(c.size)} · ${shortHash(c.sha256, 8, 6)}</span>
                                    </li>
                                  `
                                )
                                .join('')}
                            </ul>
                          </details>`
                        : ''
                    }
                  </div>
                `
              )
              .join('')}
          </div>
        </section>

        <div class="tab-bar" role="tablist" aria-label="Edition documentation tabs">
          <button type="button" class="tab-btn" role="tab" aria-selected="true" data-tab="docs">Documentation</button>
          ${
            changelogHtml
              ? `<button type="button" class="tab-btn" role="tab" aria-selected="false" data-tab="changelog">Changelog</button>`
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

      <aside aria-label="Provenance and release metadata">
        <div class="side-card">
          <h3>Provenance & Integrity</h3>
          <dl style="margin:0;display:grid;gap:0.65rem;font-size:0.84rem;">
            <div>
              <dt class="meta-cell-label">Release Tag</dt>
              <dd style="margin:0.15rem 0 0;" class="font-mono">${escapeHtml(item.releaseTag)}</dd>
            </div>
            <div>
              <dt class="meta-cell-label">Source Type</dt>
              <dd style="margin:0.15rem 0 0;">${escapeHtml(item.provenance?.sourceType || 'archived-release')}</dd>
            </div>
            <div>
              <dt class="meta-cell-label">Verified By</dt>
              <dd style="margin:0.15rem 0 0;">${escapeHtml(item.provenance?.verifiedBy || 'kardiv-cli')}</dd>
            </div>
            ${
              item.provenance?.signingKeyFingerprint
                ? `<div>
                    <dt class="meta-cell-label">Signing Key</dt>
                    <dd style="margin:0.15rem 0 0;word-break:break-all;" class="font-mono">${escapeHtml(item.provenance.signingKeyFingerprint)}</dd>
                  </div>`
                : ''
            }
          </dl>
          <p style="margin:0.85rem 0 0;padding-top:0.75rem;border-top:1px solid var(--border);font-size:0.78rem;color:var(--ink-muted);line-height:1.5;">
            ${escapeHtml(
              item.provenance?.integrityNote ||
                'SHA-256 checksums verify file integrity against tampering or corruption in transit; they do not prove a binary is free of vulnerabilities.'
            )}
          </p>
          <div style="margin-top:0.9rem;display:flex;flex-direction:column;gap:0.5rem;">
            <a href="${escapeHtml(item.releaseUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
              ${icon('external', 13)} View GitHub Release
            </a>
            <a href="${reportUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">
              ${icon('flag', 13)} Report Suspicious File
            </a>
          </div>
        </div>

        <div class="side-card">
          <h3>Categories & Tags</h3>
          <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.75rem;">
            ${item.categories
              .map((catId) => {
                const c = categoriesById.get(catId);
                return `<a href="#/categories/${encodeURIComponent(catId)}" class="badge">${escapeHtml(c ? c.name : catId)}</a>`;
              })
              .join('')}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">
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
              <div>
                <div class="eyebrow">Cross-References</div>
                <h2 id="related-heading" class="section-heading">Related Editions</h2>
              </div>
            </div>
            <div class="grid-3">
              ${relatedItems.map((rel) => renderEditionCard(rel, categoriesById)).join('')}
            </div>
          </section>`
        : ''
    }
  `;

  bindImageFallbacks(container);

  // Bind individual file download buttons
  container.querySelectorAll('[data-download-file]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const fid = btn.getAttribute('data-download-file');
      const file = item.files.find((f) => f.fileId === fid);
      if (!file) return;
      onOpenDownloads();
      const res = await downloadManager.startDownload(item, file);
      if (res.reason === 'duplicate') {
        showToast('Download is already in progress.');
      }
    });
  });

  // Bind Download All button (queues direct/small assets responsibly)
  container.querySelector('#download-all-btn')?.addEventListener('click', async () => {
    onOpenDownloads();
    for (const file of item.files) {
      await downloadManager.startDownload(item, file);
    }
    showToast(`Queued ${item.files.length} file(s) in Download Manager.`);
  });

  // Bind SHA-256 copy buttons
  container.querySelectorAll('[data-copy-sha]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sha = btn.getAttribute('data-copy-sha');
      try {
        await navigator.clipboard.writeText(sha);
        showToast('SHA-256 digest copied to clipboard.');
      } catch {
        showToast(`SHA-256: ${sha.slice(0, 20)}…`);
      }
    });
  });

  // Bind documentation tabs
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
