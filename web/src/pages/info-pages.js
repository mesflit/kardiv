/**
 * Substantive informational & policy pages:
 * About, Documentation, Privacy, Security, Licenses, Contact/Reporting, and 404.
 */

import { escapeHtml } from '../../../packages/shared/index.js';
import { renderSafeMarkdown } from '../lib/markdown-engine.js';

function renderDocShell(container, { eyebrow, title, markdown }) {
  container.innerHTML = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="#/">Home</a><span>/</span><span>${escapeHtml(title)}</span>
    </nav>
    <div style="margin-bottom:1.75rem;padding-bottom:1.25rem;border-bottom:1px solid var(--border);">
      <div class="eyebrow">${escapeHtml(eyebrow)}</div>
      <h1 class="page-title" style="margin-top:0.3rem;">${escapeHtml(title)}</h1>
    </div>
    <article class="prose">${renderSafeMarkdown(markdown)}</article>
  `;
}

export function renderAboutPage(container) {
  renderDocShell(container, {
    eyebrow: 'Project Philosophy',
    title: 'About Kardiv',
    markdown: `
**Kardiv** is an open-source, backend-free digital archive and content distribution platform powered entirely by **GitHub Releases**, **GitHub Actions**, and **GitHub Pages**.

### Why Kardiv Exists

Traditional digital libraries and file distribution hubs depend on expensive object storage, proprietary CDNs, databases, and account walls. When hosting bills lapse, public archives vanish.

Kardiv takes a durable, verifiable alternative:

- **Git repository as the source of truth** for taxonomy, collections, Markdown documentation, and cryptographic checksums.
- **GitHub Releases as immutable binary storage**, with versioned release tags (\`item/<id>/v<version>\`) so updates never break older editions and rollbacks remain instant.
- **Automatic large-file chunking** (default 1.8 GiB chunks below GitHub's 2 GiB single-asset ceiling) paired with a versioned v1 JSON manifest and transparent browser-side SHA-256 verification and reconstruction.
- **Static, read-only web client** requiring zero user accounts, zero write tokens, and zero external analytics.

### Brand & Naming Note

The name **Kardiv** combines the structural clarity of archival card catalogs with long-term digital preservation. A preliminary web search was performed to avoid obvious collisions with established software distribution platforms; no formal legal trademark clearance is implied.
`,
  });
}

export function renderDocsPage(container) {
  renderDocShell(container, {
    eyebrow: 'Operator & Architecture Guide',
    title: 'Documentation',
    markdown: `
### Architecture Overview

1. **Metadata Layer (\`catalog/\`)**: Data-driven \`taxonomy.json\`, \`collections.json\`, and per-item directories containing \`metadata.json\`, \`README.md\`, and optional \`CHANGELOG.md\`.
2. **Release Storage Layer**: Binary assets live exclusively on GitHub Releases under predictable tags (\`item/<id>/v<version>\`). Large files exceeding the configured chunk limit are streamed through \`kardiv publish\`, split into sequential \`.part000\` chunks, hashed individually and as a whole, staged in a draft release, verified, and promoted atomically.
3. **Static Catalog Pipeline (\`scripts/build-catalog.js\`)**: GitHub Actions validates every schema, manifest, category reference, and Markdown file, then builds \`catalog.json\`, \`search-index.json\`, per-item JSONs, \`sitemap.xml\`, and \`feed.xml\`.
4. **Browser Client**: Loads compact static JSON without hitting the GitHub API on page loads. Supports weighted typo-tolerant search, sanitized GFM Markdown rendering, and streaming File System Access API download reconstruction.

### Administrator CLI Quick Reference

\`\`\`bash
# Initialize repository configuration
kardiv init --owner my-org --repo my-archive

# Validate all catalog entries and split-file manifests
kardiv validate

# Stream, hash, split (if >1.8 GiB), stage draft release, verify, and publish
KARDIV_GITHUB_TOKEN=ghp_... kardiv publish ./distro.iso --id alpine-workstation-iso --version 24.12.2

# Publish an updated version while keeping previous releases intact
kardiv update alpine-workstation-iso --version 24.12.3 --file ./distro-new.iso

# Roll back active catalog pointer to an earlier immutable release
kardiv rollback alpine-workstation-iso --to 24.12.1

# Verify local schemas and live GitHub Release assets
kardiv verify --remote
\`\`\`

### Split-File Manifest Schema (v1)

Every split asset publishes a \`.kardiv-manifest.json\` validated both before publication and by the browser before downloading a single byte. It verifies schema version, file identity, contiguous chunk ordering (\`0..N-1\`), per-chunk SHA-256, full-file SHA-256, total byte length, and allowed download hosts.
`,
  });
}

export function renderPrivacyPage(container) {
  renderDocShell(container, {
    eyebrow: 'Zero Telemetry Commitment',
    title: 'Privacy Policy',
    markdown: `
Kardiv is designed to operate without user accounts, tracking scripts, or backend telemetry.

- **No accounts or login:** Every edition, documentation page, and download is publicly accessible without authentication.
- **No analytics or ad networks:** Kardiv ships zero third-party analytics, beacons, or behavioral trackers.
- **Local browser storage only:** The site stores only your chosen light/dark theme preference (\`kardiv-theme\`) in browser \`localStorage\`.
- **Network requests:** Loading the site fetches static assets from the hosting origin (GitHub Pages) and typography from Google Fonts (if enabled). Downloading release assets connects directly to GitHub Releases (\`github.com\` / \`objects.githubusercontent.com\` / \`release-assets.githubusercontent.com\`), which are subject to GitHub's infrastructure privacy policy.
`,
  });
}

export function renderSecurityPage(container, config) {
  renderDocShell(container, {
    eyebrow: 'Secure-by-Design Architecture',
    title: 'Security & Provenance',
    markdown: `
### Core Security Controls

- **Read-only public surface:** The public web app never holds or receives any GitHub token or write credentials.
- **Strict Content Security Policy (CSP):** Blocks inline scripts, third-party script execution, \`object\`/\`embed\`, and unauthorized network hosts.
- **Hardened Markdown sanitization:** All Markdown descriptions and changelogs are sanitized through DOMPurify with raw HTML disabled, dangerous URL schemes stripped, and external links isolated via \`rel="noopener noreferrer nofollow"\`.
- **Verified downloads:** Both direct and split-chunk downloads compute cryptographic SHA-256 digests in the browser before finalizing the file on disk. Corrupted or mismatched bytes are discarded rather than saved silently.
- **Pinned GitHub Actions:** All CI/CD workflows pin third-party actions to verified full 40-character commit SHAs and declare minimal job-level \`permissions:\`.

### Important Distinction: Integrity vs. Safety

> **A matching SHA-256 checksum proves only that the bytes you downloaded match the bytes published in the release.** It does *not* prove that an executable, APK, or script is free of bugs or malicious behavior. Always inspect provenance metadata, verify upstream maintainer signatures (OpenPGP / APK Signing Scheme), and review source archives before executing binaries.

### Limitations of a Serverless GitHub Architecture

- Distribution availability and bandwidth depend on GitHub Pages and GitHub Releases uptime and platform policies.
- GitHub Releases imposes a 2 GiB per-asset ceiling (addressed by Kardiv's chunking protocol) and repository-level operational limits.
- Browsers without the File System Access API cannot safely reconstruct multi-gigabyte files in RAM; Kardiv transparently detects this and provides verified terminal commands instead.

### Reporting Vulnerabilities or Suspicious Content

- To report a suspicious archive or provenance discrepancy, use the [Suspicious File Report template](${config.repository.issueReportUrl}).
- For platform security vulnerabilities, follow the responsible disclosure instructions in \`SECURITY.md\`.
`,
  });
}

export function renderLicensesPage(container) {
  renderDocShell(container, {
    eyebrow: 'Free & Open Source Software',
    title: 'Licenses',
    markdown: `
### Platform License — Apache License 2.0

Kardiv itself is licensed under the **Apache License, Version 2.0** (\`Apache-2.0\`). Apache-2.0 was chosen deliberately over MIT because it preserves full permissive FOSS freedom for individuals, institutions, and archival mirrors while adding an **explicit patent grant** and clear contributor attribution protections.

### Open-Source Runtime Dependencies

| Library | Purpose | License |
| --- | --- | --- |
| \`marked\` | GitHub Flavored Markdown parsing | MIT |
| \`dompurify\` | DOM-based XSS HTML sanitization | Apache-2.0 / MPL-2.0 |
| \`highlight.js\` | Code block syntax highlighting | BSD-3-Clause |
| \`vite\` (build-time only) | Static asset bundling for GitHub Pages | MIT |

### Archived Content Licensing

Each edition in the Kardiv catalog specifies its own license (e.g., MIT, GPL-3.0-or-later, CC-BY-4.0, CC-BY-SA-4.0, OFL-1.1) in its metadata record and detail page. Users are responsible for complying with the license of each downloaded work.
`,
  });
}

export function renderContactPage(container, config) {
  const repoUrl = `https://github.com/${encodeURIComponent(config.repository.owner)}/${encodeURIComponent(config.repository.name)}`;
  renderDocShell(container, {
    eyebrow: 'Community & Stewardship',
    title: 'Contact & Issue Reporting',
    markdown: `
Because Kardiv runs without a central backend server or ticket database, all operational communication is handled transparently through the project's GitHub repository.

### Reporting Channels

- **Report a suspicious file or checksum mismatch:** Open a structured report via the [Suspicious File Issue Form](${config.repository.issueReportUrl}). Include the edition ID, release tag, and observed SHA-256 digest.
- **Submit a new archival edition:** Review \`CONTRIBUTING.md\` and submit a pull request adding a validated entry under \`catalog/items/<id>/\`.
- **Report a platform bug or accessibility issue:** File an issue on the [Kardiv GitHub Repository](${repoUrl}/issues).
- **Responsible security disclosure:** Consult \`SECURITY.md\` for private reporting guidance.
`,
  });
}

export function renderNotFoundPage(container, detailMessage = 'The requested route does not correspond to a catalog record or page.') {
  container.innerHTML = `
    <div class="state-panel">
      <div class="eyebrow">HTTP 404 · Missing Record</div>
      <h2>Shelf entry not found.</h2>
      <p>${escapeHtml(detailMessage)}</p>
      <div style="display:flex;gap:0.65rem;justify-content:center;flex-wrap:wrap;">
        <a href="#/" class="btn btn-primary btn-sm">Return Home</a>
        <a href="#/browse" class="btn btn-secondary btn-sm">Browse Archive</a>
        <a href="#/search" class="btn btn-ghost btn-sm">Search Catalog</a>
      </div>
    </div>
  `;
}
