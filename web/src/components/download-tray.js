/**
 * Persistent Download & Verification Manager Drawer.
 * Renders real-time progress, speed, ETA, per-chunk SHA-256 states, cancel/retry,
 * and honest CLI fallback commands for oversized files on unsupported browsers.
 */

import {
  escapeHtml,
  formatBytes,
  formatEta,
  formatSpeed,
  shortHash,
} from '../../../packages/shared/index.js';
import { icon } from '../lib/icons.js';

export function renderDownloadDrawer(container, jobs, isOpen, manager) {
  if (!container) return;
  container.className = `download-drawer${isOpen ? '' : ' hidden'}`;

  const activeCount = jobs.filter((j) =>
    ['preparing', 'downloading', 'verifying', 'reconstructing'].includes(j.status)
  ).length;

  const badgeEl = document.getElementById('downloads-count-label');
  if (badgeEl) {
    badgeEl.textContent = activeCount > 0 ? String(activeCount) : jobs.length > 0 ? String(jobs.length) : '';
  }

  container.innerHTML = `
    <div class="download-drawer-header">
      <div style="display:flex;align-items:center;gap:0.5rem;">
        ${icon('shieldCheck', 16)}
        <strong style="font-size:0.88rem;">Download & Integrity Manager</strong>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" id="close-dl-drawer-btn" aria-label="Close download tray">
        ${icon('close', 14)}
      </button>
    </div>

    <div class="download-drawer-body">
      ${
        jobs.length === 0
          ? `<div style="padding:1.5rem 0.5rem;text-align:center;color:var(--ink-muted);font-size:0.86rem;">
              No active downloads. Select any file or split archive in the catalog to verify and save it.
            </div>`
          : jobs
              .map((job) => {
                const pct =
                  job.totalBytes > 0
                    ? Math.min(100, Math.round((job.loadedBytes / job.totalBytes) * 100))
                    : 0;
                const fillCls =
                  job.status === 'completed'
                    ? ' verified'
                    : job.status === 'error' || job.status === 'unsupported-size'
                      ? ' error'
                      : '';
                const isRunning = ['preparing', 'downloading', 'verifying', 'reconstructing'].includes(
                  job.status
                );

                return `
                  <div class="dl-job" data-job-key="${escapeHtml(job.key)}">
                    <div class="dl-job-top">
                      <div>
                        <div class="dl-job-name">${escapeHtml(job.filename)}</div>
                        <div class="font-mono" style="font-size:0.71rem;color:var(--ink-muted);">
                          ${escapeHtml(job.statusMessage)}
                        </div>
                      </div>
                      <div style="display:flex;gap:0.35rem;flex-shrink:0;">
                        ${
                          isRunning
                            ? `<button type="button" class="btn btn-ghost btn-sm" data-dl-cancel="${escapeHtml(job.key)}">Cancel</button>`
                            : ''
                        }
                        ${
                          job.status === 'error' || job.status === 'cancelled'
                            ? `<button type="button" class="btn btn-secondary btn-sm" data-dl-retry="${escapeHtml(job.key)}">${icon('refresh', 13)} Retry</button>`
                            : ''
                        }
                        ${
                          !isRunning
                            ? `<button type="button" class="btn btn-ghost btn-sm" data-dl-dismiss="${escapeHtml(job.key)}" aria-label="Dismiss">${icon('close', 13)}</button>`
                            : ''
                        }
                      </div>
                    </div>

                    <div class="dl-progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
                      <div class="dl-progress-fill${fillCls}" style="width:${pct}%"></div>
                    </div>

                    <div class="dl-metrics">
                      <span>${formatBytes(job.loadedBytes)} / ${formatBytes(job.totalBytes)} (${pct}%)</span>
                      <span>
                        ${
                          isRunning
                            ? `${formatSpeed(job.speedBytesPerSec)} · ${formatEta(job.etaSeconds)}`
                            : job.status === 'completed'
                              ? `SHA-256 ${shortHash(job.verifiedSha256, 10, 6)}`
                              : job.status.toUpperCase()
                        }
                      </span>
                    </div>

                    ${
                      job.chunks.length > 0
                        ? `<div class="dl-chunk-strip" aria-label="Chunk verification status">
                            ${job.chunks
                              .map(
                                (c) =>
                                  `<span class="dl-chunk-pill ${c.status}" title="Part ${c.index + 1}: ${c.status}">P${c.index + 1}${c.status === 'verified' ? ' ✓' : ''}</span>`
                              )
                              .join('')}
                          </div>`
                        : ''
                    }

                    ${
                      job.error
                        ? `<div class="dl-error-box">${escapeHtml(job.error)}</div>`
                        : ''
                    }

                    ${
                      job.fallbackCommand
                        ? `<div class="dl-fallback-box">
                            <strong>CLI / Terminal Download & Verification:</strong>
                            <pre>${escapeHtml(job.fallbackCommand)}</pre>
                          </div>`
                        : ''
                    }
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;

  container.querySelector('#close-dl-drawer-btn')?.addEventListener('click', () => {
    container.dispatchEvent(new CustomEvent('kardiv:close-drawer'));
  });
  container.querySelectorAll('[data-dl-cancel]').forEach((btn) => {
    btn.addEventListener('click', () => manager.cancel(btn.getAttribute('data-dl-cancel')));
  });
  container.querySelectorAll('[data-dl-retry]').forEach((btn) => {
    btn.addEventListener('click', () => manager.retry(btn.getAttribute('data-dl-retry')));
  });
  container.querySelectorAll('[data-dl-dismiss]').forEach((btn) => {
    btn.addEventListener('click', () => manager.dismiss(btn.getAttribute('data-dl-dismiss')));
  });
}
