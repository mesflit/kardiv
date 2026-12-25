/**
 * Editorial footer with structured archive navigation, policies, and feeds.
 */

import { escapeHtml } from '../../../packages/shared/index.js';

export function renderFooter(config) {
  const repoUrl = `https://github.com/${encodeURIComponent(config.repository.owner)}/${encodeURIComponent(config.repository.name)}`;
  return `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <div style="display:flex;align-items:center;gap:0.6rem;margin-bottom:0.75rem;">
              <img src="./brand/mark.svg" alt="" width="28" height="28" />
              <span class="brand-wordmark">Kardiv</span>
            </div>
            <p style="margin:0;color:var(--ink-secondary);font-size:0.87rem;max-width:34ch;">
              ${escapeHtml(config.brand.description)}
            </p>
            <p class="font-mono" style="margin-top:0.85rem;font-size:0.73rem;color:var(--ink-muted);">
              Read-only static client · Zero user tracking · SHA-256 verified delivery
            </p>
          </div>

          <div>
            <div class="footer-heading">Archive</div>
            <ul class="footer-list">
              <li><a href="#/browse">Browse All Editions</a></li>
              <li><a href="#/categories">Categories</a></li>
              <li><a href="#/collections">Curated Collections</a></li>
              <li><a href="#/tags">Tag Index</a></li>
              <li><a href="#/recent">Recently Added</a></li>
              <li><a href="#/updated">Recently Updated</a></li>
            </ul>
          </div>

          <div>
            <div class="footer-heading">Documentation</div>
            <ul class="footer-list">
              <li><a href="#/about">About Kardiv</a></li>
              <li><a href="#/docs">Architecture & CLI</a></li>
              <li><a href="#/security">Security & Provenance</a></li>
              <li><a href="#/privacy">Privacy Policy</a></li>
              <li><a href="#/licenses">Open-Source Licenses</a></li>
              <li><a href="#/contact">Report Issue / Contact</a></li>
            </ul>
          </div>

          <div>
            <div class="footer-heading">Open Feeds & Source</div>
            <ul class="footer-list">
              <li><a href="./feed.xml" target="_blank" rel="noopener noreferrer">Atom Feed (XML)</a></li>
              <li><a href="./sitemap.xml" target="_blank" rel="noopener noreferrer">Sitemap (XML)</a></li>
              <li><a href="./data/catalog.json" target="_blank" rel="noopener noreferrer">Catalog Index (JSON)</a></li>
              <li><a href="${repoUrl}" target="_blank" rel="noopener noreferrer">GitHub Repository</a></li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <span>Kardiv Open Archival Platform · Licensed under ${escapeHtml(config.brand.license)}</span>
          <span>SHA-256 verifies byte integrity, not software safety.</span>
        </div>
      </div>
    </footer>
  `;
}
