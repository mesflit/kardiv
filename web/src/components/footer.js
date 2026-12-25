/**
 * Clean, plain-language site footer.
 */

import { escapeHtml } from '../../../packages/shared/index.js';

export function renderFooter(config) {
  const repoUrl = `https://github.com/${encodeURIComponent(config.repository.owner)}/${encodeURIComponent(config.repository.name)}`;
  return `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <div style="display:flex;align-items:center;gap:0.55rem;margin-bottom:0.75rem;">
              <img src="./brand/mark.svg" alt="" width="28" height="28" />
              <span class="brand-wordmark">Kardiv</span>
            </div>
            <p style="margin:0;color:var(--ink-secondary);font-size:0.88rem;max-width:34ch;">
              Free, open-source digital archive and download platform powered by GitHub Releases. No accounts, no tracking.
            </p>
          </div>

          <div>
            <div class="footer-heading">Browse</div>
            <ul class="footer-list">
              <li><a href="#/browse">Explore All</a></li>
              <li><a href="#/categories">Categories</a></li>
              <li><a href="#/collections">Collections</a></li>
              <li><a href="#/tags">Tags</a></li>
              <li><a href="#/recent">Recently Added</a></li>
              <li><a href="#/updated">Recently Updated</a></li>
            </ul>
          </div>

          <div>
            <div class="footer-heading">Help & Policies</div>
            <ul class="footer-list">
              <li><a href="#/docs">How It Works</a></li>
              <li><a href="#/about">About Kardiv</a></li>
              <li><a href="#/security">Safety & Verification</a></li>
              <li><a href="#/privacy">Privacy</a></li>
              <li><a href="#/licenses">Open-Source Licenses</a></li>
              <li><a href="#/contact">Report a Problem</a></li>
            </ul>
          </div>

          <div>
            <div class="footer-heading">Open Data</div>
            <ul class="footer-list">
              <li><a href="${repoUrl}" target="_blank" rel="noopener noreferrer">GitHub Repository</a></li>
              <li><a href="./data/catalog.json" target="_blank" rel="noopener noreferrer">Catalog JSON</a></li>
              <li><a href="./feed.xml" target="_blank" rel="noopener noreferrer">Atom Feed</a></li>
              <li><a href="./sitemap.xml" target="_blank" rel="noopener noreferrer">Sitemap</a></li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <span>Kardiv · Open Source (${escapeHtml(config.brand.license)})</span>
          <span>Downloads are verified for file integrity (SHA-256) before saving.</span>
        </div>
      </div>
    </footer>
  `;
}
