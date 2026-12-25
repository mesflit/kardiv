/**
 * Plain-language informational pages: About, How It Works (Docs), Privacy, Safety & Security, Licenses, Contact, and 404.
 */

import { escapeHtml } from '../../../packages/shared/index.js';
import { renderSafeMarkdown } from '../lib/markdown-engine.js';

function renderDocShell(container, { title, subtitle, markdown }) {
  container.innerHTML = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="#/">Home</a><span>/</span><span>${escapeHtml(title)}</span>
    </nav>
    <div style="margin-bottom:1.75rem;padding-bottom:1.25rem;border-bottom:1px solid var(--border);">
      <h1 class="page-title">${escapeHtml(title)}</h1>
      ${subtitle ? `<p class="subtitle">${escapeHtml(subtitle)}</p>` : ''}
    </div>
    <article class="prose">${renderSafeMarkdown(markdown)}</article>
  `;
}

export function renderAboutPage(container) {
  renderDocShell(container, {
    title: 'About Kardiv',
    subtitle: 'A free, open-source digital library hosted entirely on GitHub.',
    markdown: `
**Kardiv** makes it easy to organize, share, and download digital files—apps, games, books, operating systems, fonts, datasets, and more—without paying for servers or databases.

### How it stays free and reliable

- **Files live on GitHub Releases:** Every upload is stored permanently as a GitHub Release asset with automatic SHA-256 verification.
- **Large files just work:** Files larger than GitHub's 2 GB single-file limit are split automatically on upload and seamlessly joined back together in the visitor's browser when downloaded.
- **No accounts, no tracking:** Anyone can browse, search, and download files without signing in.
`,
  });
}

export function renderDocsPage(container) {
  renderDocShell(container, {
    title: 'How It Works & Publishing Guide',
    subtitle: 'Publish apps, books, or multi-gigabyte archives in minutes using the Kardiv CLI.',
    markdown: `
### Publishing Your First Item

All publishing runs locally from your computer using your own GitHub token—your token is never included in the website.

\`\`\`bash
# 1. Set a fine-grained GitHub token (contents: write on this repo)
export KARDIV_GITHUB_TOKEN="github_pat_..."

# 2. Publish a single file or large ISO (automatically splits files > 1.8 GB)
node packages/cli/bin/kardiv.js publish ./my-app.zip \\
  --id my-app \\
  --name "My App" \\
  --version 1.0.0 \\
  --category applications

# 3. Validate and push metadata to GitHub
npm run validate
git add catalog/
git commit -m "Add My App v1.0.0"
git push
\`\`\`

As soon as you push, **GitHub Actions** automatically validates your files, rebuilds the search index, runs tests, and deploys the updated site to GitHub Pages.

### Useful CLI Commands

| Command | What it does |
| --- | --- |
| \`kardiv list\` | Lists all published items in your catalog |
| \`kardiv validate\` | Checks metadata, categories, and split-file manifests |
| \`kardiv update <id> --version <v> --file <path>\` | Publishes a new version while keeping older versions intact |
| \`kardiv rollback <id> --to <version>\` | Switches an item back to an earlier version instantly |
| \`kardiv verify --remote\` | Verifies that remote GitHub Release files are present |
| \`kardiv remove <id>\` | Removes an item from the catalog |
`,
  });
}

export function renderPrivacyPage(container) {
  renderDocShell(container, {
    title: 'Privacy',
    subtitle: 'Simple, transparent privacy with zero tracking.',
    markdown: `
Kardiv does not collect personal data, require accounts, or run analytics scripts.

- **No accounts or logins** are needed to browse or download.
- **No third-party trackers or ads** are loaded.
- **Theme preference only:** Your light/dark mode choice is saved locally in your browser (\`localStorage\`).
- **Downloads:** Files are fetched directly from GitHub Releases, which are subject to GitHub's privacy policy.
`,
  });
}

export function renderSecurityPage(container, config) {
  renderDocShell(container, {
    title: 'Safety & File Verification',
    subtitle: 'How Kardiv protects downloads and what to keep in mind before opening files.',
    markdown: `
### Built-in Protections

- **Automatic SHA-256 verification:** Every downloaded file (and every chunk of a large split file) is checked against its recorded SHA-256 hash before saving. Corrupted downloads are rejected automatically.
- **Read-only website:** The public website never holds GitHub write tokens or secrets.
- **Safe documentation rendering:** All item descriptions are strictly sanitized to block scripts, embeds, and unsafe links.

### Integrity vs. Safety

> **Good to know:** A verified SHA-256 checkmark confirms that the file was not corrupted or modified during download. It does *not* prove that an executable program is bug-free or safe to run. Always trust the publisher before running installers or APKs.

### Report a Suspicious File

If you notice a broken download, mismatched checksum, or suspicious upload, please let the maintainers know using the [Report a Problem form](${config.repository.issueReportUrl}).
`,
  });
}

export function renderLicensesPage(container) {
  renderDocShell(container, {
    title: 'Open-Source Licenses',
    subtitle: 'Kardiv is 100% free and open-source software.',
    markdown: `
### Platform License

Kardiv is licensed under the **Apache License 2.0** (\`Apache-2.0\`), giving everyone permissive freedom to use, modify, and self-host the platform with an explicit patent grant.

### Open-Source Libraries Used

| Library | Purpose | License |
| --- | --- | --- |
| \`marked\` | Markdown formatting | MIT |
| \`dompurify\` | Safe HTML sanitization | Apache-2.0 / MPL-2.0 |
| \`highlight.js\` | Code syntax highlighting | BSD-3-Clause |
| \`vite\` | Static site bundler (build only) | MIT |
`,
  });
}

export function renderContactPage(container, config) {
  const repoUrl = `https://github.com/${encodeURIComponent(config.repository.owner)}/${encodeURIComponent(config.repository.name)}`;
  renderDocShell(container, {
    title: 'Report a Problem & Contact',
    subtitle: 'Get help, report a broken file, or suggest new content on GitHub.',
    markdown: `
Because Kardiv runs without a central server, all support and submissions happen openly on GitHub:

- **Report a suspicious or broken file:** [Open a report](${config.repository.issueReportUrl})
- **Report a website bug or idea:** [Open a GitHub issue](${repoUrl}/issues)
- **Security vulnerabilities:** Follow the private disclosure steps in \`SECURITY.md\`.
`,
  });
}

export function renderNotFoundPage(container, detailMessage = 'The page you are looking for does not exist.') {
  container.innerHTML = `
    <div class="state-panel">
      <h2>Page not found</h2>
      <p>${escapeHtml(detailMessage)}</p>
      <div style="display:flex;gap:0.65rem;justify-content:center;flex-wrap:wrap;">
        <a href="#/" class="btn btn-primary btn-sm">Go Home</a>
        <a href="#/categories" class="btn btn-secondary btn-sm">Browse Categories</a>
      </div>
    </div>
  `;
}
