# Development Guide

## Project Layout

- `packages/shared/` — Pure ESM schemas, validators, security guards, release naming, formatting, and FIPS 180-4 streaming SHA-256 (shared across CLI, build scripts, and browser).
- `packages/cli/` — Administrator CLI (`kardiv`), streaming chunker, GitHub Releases client, and SSRF-protected URL ingestion module.
- `catalog/` — Source-of-truth `taxonomy.json`, `collections.json`, and `items/<id>/` entries.
- `scripts/` — Static catalog builder (`build-catalog.js`), live fixture generator (`generate-demo-split-fixture.js`), and link/staleness checker (`verify-links.js`).
- `web/` — Vanilla JS + Vanilla CSS + Vite static web application.
- `tests/` — Automated Node test suite using `node:test`.

## Common Commands

```bash
npm ci                    # Install exact locked versions
npm run build:demo-fixture # Generate live testable 4-chunk and direct local assets
npm run build:catalog     # Validate catalog and emit web/public/data/*.json + XML feeds
npm run dev               # Start Vite dev server at http://127.0.0.1:4173
npm run build             # Full production build into dist/
npm test                  # Run all automated tests
npm run validate          # Run CLI catalog validator
npm run verify:links      # Run consistency & stale-metadata checks
```

## Adding a New Category or Theme Token

- **Categories:** Edit `catalog/taxonomy.json`. All navigation menus, filter dropdowns, category cards, and validation rules pick up new categories automatically without modifying UI templates.
- **Design Tokens:** Edit `web/src/styles/tokens.css` (keep WCAG AA contrast across both `:root` light theme and `[data-theme='dark']`).
