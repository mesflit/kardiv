<p align="center">
  <img src="web/public/brand/wordmark.svg" alt="Kardiv" width="210" />
</p>

<h3 align="center">Verifiable digital editions, served from open releases.</h3>

<p align="center">
  A production-ready, zero-backend, FOSS digital archive and content distribution platform powered entirely by <strong>GitHub Releases</strong>, <strong>GitHub Actions</strong>, and <strong>GitHub Pages</strong>.
</p>

---

## What Makes Kardiv Different

- **Zero Backend, Zero Paid Infrastructure:** No databases, no Firebase/Supabase, no proprietary buckets, no user accounts, and no third-party analytics.
- **GitHub Releases as Immutable Storage:** Dedicated versioned releases (`item/<id>/v<version>`) decouple logical content IDs from physical asset names, preserving previous versions for atomic rollbacks.
- **Automatic Large-File Chunking (> 2 GiB):** Files exceeding the configurable chunk ceiling (default `1.8 GiB`, safely below GitHub's `2 GiB` single-asset limit) are streamed in fixed buffers, split into `.part000` chunks, hashed individually and as a whole, staged in a draft release, verified, and published with a strict v1 JSON manifest.
- **Transparent Browser Reconstruction:** Visitors download multi-gigabyte split archives as seamlessly as ordinary files—parallel chunk downloads, per-chunk SHA-256 verification, incremental O(1)-memory full-file SHA-256 verification, File System Access API streaming to disk, cancel/retry, and honest CLI fallbacks on browsers without disk streaming.
- **Swiss Archival Editorial Interface:** Purpose-built light (*Archival Paper*) and dark (*Darkroom*) themes, weighted typo-tolerant client-side search, DOMPurify-hardened GFM Markdown documentation, and full responsive/keyboard accessibility.
- **Self-Maintaining Automation:** Pinned GitHub Actions (full verified commit SHAs) validate schemas, generate static JSON indexes, sitemap, and Atom feed, attach build provenance attestations, deploy to GitHub Pages, and run weekly integrity/security checks.

## Quick Start

### Prerequisites

- Node.js 20+ (tested on Node 22)
- npm 10+

### Local Development

```bash
# Install locked dependencies
npm ci

# Generate live local split-chunk fixtures, build static catalog, and start dev server
npm run build:demo-fixture
npm run dev
```

### Production Build & Tests

```bash
npm run validate   # Validate all catalog entries, taxonomy refs, and manifests
npm run build      # Generate fixtures, catalog JSON, search index, sitemap, Atom feed, and Vite dist/
npm test           # Run full Node test suite (validation, streaming chunker, SHA-256, search, XSS sanitizer, catalog build)
```

### Administrator CLI (`kardiv`)

```bash
# Initialize repo configuration
node packages/cli/bin/kardiv.js init --owner your-org --repo your-archive

# List catalog entries
node packages/cli/bin/kardiv.js list

# Validate metadata and manifests
node packages/cli/bin/kardiv.js validate

# Dry-run streaming hash + split (without uploading)
node packages/cli/bin/kardiv.js publish ./my-distro.iso --id my-distro --version 1.0.0 --dry-run

# Live publish (supply minimal contents:write PAT via env — never in public web builds)
KARDIV_GITHUB_TOKEN=github_pat_... node packages/cli/bin/kardiv.js publish ./my-distro.iso --id my-distro --version 1.0.0
```

## Documentation

- [Brand Identity & Design Language](docs/BRAND_IDENTITY.md)
- [System Architecture & Storage Design](docs/ARCHITECTURE.md)
- [Split-File Manifest v1 Specification](docs/MANIFEST_SPEC.md)
- [Administrator Publishing Guide](docs/PUBLISHING.md)
- [GitHub Pages Deployment Guide](docs/DEPLOYMENT.md)
- [Development Guide](docs/DEVELOPMENT.md)
- [Security Policy & Threat Model](SECURITY.md)
- [Contributing Guide](CONTRIBUTING.md)

## License

Kardiv is licensed under the **[Apache License 2.0](LICENSE)**. Apache-2.0 was chosen deliberately to provide permissive open-source freedom alongside an explicit patent grant and clear attribution terms for archival institutions and mirrors.
