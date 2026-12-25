/**
 * Kardiv Web Application Entrypoint.
 */

import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/prose.css';

import { escapeHtml } from '../../packages/shared/index.js';
import { bindImageFallbacks } from './components/cards.js';
import { renderDownloadDrawer } from './components/download-tray.js';
import { renderFooter } from './components/footer.js';
import { bindHeaderEvents, renderHeader } from './components/header.js';
import { loadInitialData } from './lib/catalog-client.js';
import { DownloadManager } from './lib/downloader.js';
import { parseRoute } from './lib/router.js';
import { renderBrowsePage } from './pages/browse.js';
import { renderHomePage } from './pages/home.js';
import {
  renderAboutPage,
  renderContactPage,
  renderDocsPage,
  renderLicensesPage,
  renderNotFoundPage,
  renderPrivacyPage,
  renderSecurityPage,
} from './pages/info-pages.js';
import { renderItemDetailPage } from './pages/item-detail.js';
import { renderSearchPage } from './pages/search.js';
import {
  renderCategoriesIndex,
  renderCategoryDetail,
  renderCollectionsPage,
  renderRecentPage,
  renderTagsPage,
} from './pages/taxonomy-pages.js';

const THEME_STORAGE_KEY = 'kardiv-theme';

function initTheme() {
  let theme = 'light';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      theme = saved;
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      theme = 'dark';
    }
  } catch {
    theme = 'light';
  }
  document.documentElement.setAttribute('data-theme', theme);
  return theme;
}

function showToast(message) {
  const region = document.getElementById('toast-region');
  if (!region) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

async function bootstrap() {
  const appRoot = document.getElementById('app');
  let currentTheme = initTheme();

  let data;
  try {
    data = await loadInitialData();
  } catch (err) {
    appRoot.innerHTML = `
      <main class="container" style="padding:4rem 1rem;">
        <div class="state-panel">
          <div class="eyebrow">Catalog Unavailable</div>
          <h2>Could not load the Kardiv archival index.</h2>
          <p>${escapeHtml(err.message)}. Ensure the static catalog has been built (<code>npm run build:catalog</code>) or verify your connection.</p>
          <button type="button" class="btn btn-primary btn-sm" id="reload-app-btn">Retry</button>
        </div>
      </main>
    `;
    document.getElementById('reload-app-btn')?.addEventListener('click', () => window.location.reload());
    return;
  }

  const { catalog, config, searchIndex } = data;
  const categoriesById = new Map(catalog.categories.map((c) => [c.id, c]));
  const downloadManager = new DownloadManager(config);
  let drawerOpen = false;

  appRoot.innerHTML = `
    <div class="app-shell">
      <div id="offline-banner" class="offline-banner" hidden>
        You are currently offline. Cached catalog metadata remains browsable, but new asset downloads require a connection.
      </div>
      <div id="header-mount"></div>
      <main id="main-content" class="main-content">
        <div id="page-mount" class="container"></div>
      </main>
      <div id="footer-mount">${renderFooter(config)}</div>
      <aside id="download-drawer-mount" class="download-drawer hidden" aria-label="Download manager"></aside>
      <div id="toast-region" class="toast-region" aria-live="polite"></div>
    </div>
  `;

  const headerMount = document.getElementById('header-mount');
  const pageMount = document.getElementById('page-mount');
  const drawerMount = document.getElementById('download-drawer-mount');
  const offlineBanner = document.getElementById('offline-banner');

  const syncOffline = () => {
    if (offlineBanner) offlineBanner.hidden = navigator.onLine !== false;
  };
  window.addEventListener('online', syncOffline);
  window.addEventListener('offline', syncOffline);
  syncOffline();

  const updateDrawer = () => {
    renderDownloadDrawer(drawerMount, downloadManager.getJobs(), drawerOpen, downloadManager);
  };

  drawerMount.addEventListener('kardiv:close-drawer', () => {
    drawerOpen = false;
    updateDrawer();
  });

  downloadManager.subscribe(() => updateDrawer());

  const openDownloads = () => {
    drawerOpen = true;
    updateDrawer();
  };

  const toggleDownloads = () => {
    drawerOpen = !drawerOpen;
    updateDrawer();
  };

  const toggleTheme = () => {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', currentTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, currentTheme);
    } catch {
      // ignore storage errors
    }
    renderTopNav(parseRoute().path);
  };

  function renderTopNav(currentPath) {
    const activeDownloads = downloadManager
      .getJobs()
      .filter((j) => ['preparing', 'downloading', 'verifying', 'reconstructing'].includes(j.status)).length;
    headerMount.innerHTML = renderHeader({
      currentPath,
      theme: currentTheme,
      activeDownloadCount: activeDownloads,
    });
    bindHeaderEvents({
      searchDocumentsList: searchIndex.documents,
      onToggleTheme: toggleTheme,
      onToggleDownloads: toggleDownloads,
    });
  }

  // Global `/` shortcut to focus search
  window.addEventListener('keydown', (e) => {
    if (
      e.key === '/' &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '')
    ) {
      const searchInput = document.getElementById('header-search-input');
      if (searchInput) {
        e.preventDefault();
        searchInput.focus();
      }
    }
  });

  async function renderCurrentRoute() {
    const route = parseRoute();
    const { path, segments, params } = route;
    renderTopNav(path);
    window.scrollTo({ top: 0, behavior: 'instant' });

    const [first, second] = segments;

    if (!first) {
      document.title = 'Kardiv — Open Archival Distribution';
      renderHomePage(pageMount, { catalog, categoriesById });
      bindImageFallbacks(pageMount);
      return;
    }

    switch (first) {
      case 'browse':
        document.title = 'Browse Archive — Kardiv';
        renderBrowsePage(pageMount, { catalog, searchIndex, categoriesById });
        break;
      case 'categories':
        if (second) {
          document.title = `${categoriesById.get(second)?.name || second} — Kardiv`;
          renderCategoryDetail(pageMount, {
            catalog,
            categoriesById,
            categoryId: second,
            subcategoryId: params.get('sub') || '',
          });
        } else {
          document.title = 'Categories — Kardiv';
          renderCategoriesIndex(pageMount, { catalog });
        }
        break;
      case 'tags':
        document.title = second ? `#${second} — Kardiv` : 'Tags — Kardiv';
        renderTagsPage(pageMount, { catalog, categoriesById, activeTag: second || '' });
        break;
      case 'collections':
        document.title = 'Curated Collections — Kardiv';
        renderCollectionsPage(pageMount, { catalog, categoriesById, collectionId: second || '' });
        break;
      case 'search':
        document.title = params.get('q') ? `Search: ${params.get('q')} — Kardiv` : 'Search — Kardiv';
        renderSearchPage(pageMount, { catalog, searchIndex, categoriesById, params });
        break;
      case 'recent':
        document.title = 'Recently Added — Kardiv';
        renderRecentPage(pageMount, { catalog, categoriesById, mode: 'added' });
        break;
      case 'updated':
        document.title = 'Recently Updated — Kardiv';
        renderRecentPage(pageMount, { catalog, categoriesById, mode: 'updated' });
        break;
      case 'item':
        if (!second) {
          renderNotFoundPage(pageMount);
        } else {
          await renderItemDetailPage(pageMount, {
            itemId: second,
            catalog,
            config,
            categoriesById,
            downloadManager,
            onOpenDownloads: openDownloads,
            showToast,
          });
        }
        break;
      case 'about':
        document.title = 'About — Kardiv';
        renderAboutPage(pageMount);
        break;
      case 'docs':
        document.title = 'Documentation — Kardiv';
        renderDocsPage(pageMount);
        break;
      case 'privacy':
        document.title = 'Privacy Policy — Kardiv';
        renderPrivacyPage(pageMount);
        break;
      case 'security':
        document.title = 'Security & Provenance — Kardiv';
        renderSecurityPage(pageMount, config);
        break;
      case 'licenses':
        document.title = 'Licenses — Kardiv';
        renderLicensesPage(pageMount);
        break;
      case 'contact':
        document.title = 'Contact & Reporting — Kardiv';
        renderContactPage(pageMount, config);
        break;
      default:
        document.title = '404 Not Found — Kardiv';
        renderNotFoundPage(pageMount);
    }
  }

  window.addEventListener('hashchange', () => {
    renderCurrentRoute();
  });

  await renderCurrentRoute();
  updateDrawer();
}

bootstrap();
