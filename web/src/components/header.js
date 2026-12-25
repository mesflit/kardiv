/**
 * Persistent site header with navigation, instant search suggestions, theme toggle,
 * and active download tray counter.
 */

import { escapeHtml, formatBytes } from '../../../packages/shared/index.js';
import { icon } from '../lib/icons.js';
import { navigate } from '../lib/router.js';
import { searchDocuments } from '../lib/search-engine.js';

const NAV_ITEMS = [
  { href: '#/browse', label: 'Browse', match: '/browse' },
  { href: '#/categories', label: 'Categories', match: '/categories' },
  { href: '#/collections', label: 'Collections', match: '/collections' },
  { href: '#/tags', label: 'Tags', match: '/tags' },
  { href: '#/recent', label: 'Recent', match: '/recent' },
  { href: '#/docs', label: 'Docs', match: '/docs' },
];

export function renderHeader({ currentPath, theme, activeDownloadCount }) {
  return `
    <header class="site-header">
      <div class="container header-inner">
        <a href="#/" class="brand-link" aria-label="Kardiv Home">
          <img src="./brand/mark.svg" alt="" width="30" height="30" />
          <span class="brand-wordmark">Kardiv</span>
          <span class="brand-edition">ARCHIVE</span>
        </a>

        <nav class="primary-nav" aria-label="Primary navigation">
          ${NAV_ITEMS.map((item) => {
            const isActive =
              currentPath === item.match || currentPath.startsWith(`${item.match}/`);
            return `<a href="${item.href}" class="nav-link"${
              isActive ? ' aria-current="page"' : ''
            }>${item.label}</a>`;
          }).join('')}
        </nav>

        <div class="header-search-wrap">
          <span class="header-search-icon">${icon('search', 15)}</span>
          <label for="header-search-input" class="sr-only">Search catalog</label>
          <input
            id="header-search-input"
            type="search"
            class="header-search-input"
            placeholder="Search editions, tags, files…"
            autocomplete="off"
          />
          <span class="header-search-kbd" aria-hidden="true">/</span>
          <div id="header-search-suggestions" class="search-suggestions" hidden></div>
        </div>

        <div class="header-actions">
          <button
            type="button"
            id="downloads-toggle-btn"
            class="icon-btn"
            aria-label="Open download manager"
            title="Downloads & Verification"
          >
            ${icon('download', 16)}
            <span id="downloads-count-label" class="font-mono">${activeDownloadCount > 0 ? activeDownloadCount : ''}</span>
          </button>

          <button
            type="button"
            id="theme-toggle-btn"
            class="icon-btn"
            aria-label="Switch to ${theme === 'dark' ? 'light' : 'dark'} theme"
            title="Toggle light / dark theme"
          >
            ${theme === 'dark' ? icon('sun', 16) : icon('moon', 16)}
          </button>

          <button
            type="button"
            id="mobile-menu-btn"
            class="icon-btn mobile-menu-btn"
            aria-label="Toggle navigation menu"
            aria-expanded="false"
          >
            ${icon('menu', 18)}
          </button>
        </div>
      </div>

      <div id="mobile-drawer" class="mobile-drawer">
        <form id="mobile-search-form" style="display:flex;gap:0.5rem;">
          <label for="mobile-search-input" class="sr-only">Search archive</label>
          <input
            id="mobile-search-input"
            type="search"
            class="filter-input"
            placeholder="Search editions, tags, filenames…"
          />
          <button type="submit" class="btn btn-primary btn-sm">Search</button>
        </form>
        <div class="mobile-nav-list">
          ${NAV_ITEMS.map(
            (item) => `<a href="${item.href}" class="nav-link">${item.label}</a>`
          ).join('')}
          <a href="#/about" class="nav-link">About</a>
          <a href="#/security" class="nav-link">Security</a>
        </div>
      </div>
    </header>
  `;
}

export function bindHeaderEvents({ searchDocumentsList, onToggleTheme, onToggleDownloads }) {
  const themeBtn = document.getElementById('theme-toggle-btn');
  if (themeBtn) themeBtn.addEventListener('click', onToggleTheme);

  const dlBtn = document.getElementById('downloads-toggle-btn');
  if (dlBtn) dlBtn.addEventListener('click', onToggleDownloads);

  const mobileBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-drawer');
  if (mobileBtn && mobileDrawer) {
    mobileBtn.addEventListener('click', () => {
      const open = mobileDrawer.classList.toggle('open');
      mobileBtn.setAttribute('aria-expanded', String(open));
    });
  }

  const mobileForm = document.getElementById('mobile-search-form');
  if (mobileForm) {
    mobileForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('mobile-search-input')?.value.trim() || '';
      if (mobileDrawer) mobileDrawer.classList.remove('open');
      navigate(`#/search?q=${encodeURIComponent(val)}`);
    });
  }

  const input = document.getElementById('header-search-input');
  const box = document.getElementById('header-search-suggestions');
  if (input && box) {
    const closeBox = () => {
      box.hidden = true;
      box.innerHTML = '';
    };

    input.addEventListener('input', () => {
      const q = input.value.trim();
      if (q.length < 2) {
        closeBox();
        return;
      }
      const hits = searchDocuments(searchDocumentsList, q).slice(0, 5);
      if (hits.length === 0) {
        box.innerHTML = `<div class="suggestion-row"><span class="suggestion-meta">No instant matches for "${escapeHtml(q)}" — press Enter for full search.</span></div>`;
        box.hidden = false;
        return;
      }
      box.innerHTML = hits
        .map(
          ({ doc }) => `
            <a href="#/item/${encodeURIComponent(doc.id)}" class="suggestion-row">
              <span class="suggestion-title">${escapeHtml(doc.name)}</span>
              <span class="suggestion-meta">${escapeHtml(doc.publisher)} · ${doc.version ? `v${escapeHtml(doc.version)} · ` : ''}${formatBytes(doc.totalSize)}</span>
            </a>
          `
        )
        .join('');
      box.hidden = false;
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        closeBox();
        navigate(`#/search?q=${encodeURIComponent(input.value.trim())}`);
      } else if (e.key === 'Escape') {
        closeBox();
        input.blur();
      }
    });

    document.addEventListener('click', (e) => {
      if (!box.contains(e.target) && e.target !== input) closeBox();
    });
  }
}
