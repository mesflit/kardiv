# Changelog

All notable changes to **Kardiv** are documented in this file following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-25

### Added
- **Brand Identity:** Original *Kardiv* name, Accession Folio SVG logo suite (`mark.svg`, `favicon.svg`, `mark-mono.svg`, `wordmark.svg`, `social-og.svg`), and Swiss Archival Editorial design system (light *Archival Paper* and dark *Darkroom* themes).
- **Shared Core (`packages/shared`):** Centralized configurable limits (`kardiv.config.json`), strict metadata & Manifest v1 validators, security guards (path traversal, safe filenames, SSRF IP checks, Zip Slip & decompression bomb guards, token redaction), release naming abstraction, and pure-JS incremental FIPS 180-4 SHA-256 stream.
- **Administrator CLI (`kardiv`):** `init`, `validate`, `publish`, `update`, `rollback`, `remove`, `verify`, `list`, and hardened `ingest` commands with streaming chunk splitting, draft staging, idempotent uploads, retries, and post-upload verification.
- **Catalog Pipeline (`scripts/build-catalog.js`):** Data-driven taxonomy & collections validation, optimized `catalog.json`, `search-index.json`, per-item JSONs, `sitemap.xml`, and Atom 1.0 `feed.xml`.
- **Static Web Application (`web/`):** Complete multi-page archive UI, weighted typo-tolerant client-side search, DOMPurify-sanitized GFM Markdown engine with syntax highlighting, and browser Download & Split-File Reconstruction Manager with File System Access API streaming.
- **Automation & Security:** Pinned GitHub Actions workflows for build/attest/deploy, scheduled maintenance verification, CodeQL & npm audit, isolated SSRF-protected URL ingestion, Dependabot, and issue templates.
