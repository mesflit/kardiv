# AGENTS.md — AI Agent Operations Guide for Kardiv

This repository hosts **Kardiv**, a zero-backend, FOSS digital archive and distribution platform powered by **GitHub Releases**, **GitHub Actions**, and **GitHub Pages**.

Any AI coding agent working in this repository MUST follow these rules and workflows.

---

## 1. Non-Negotiable Rules

1. **Never commit binary deliverables into Git.** All downloadable files (APKs, ZIPs, EXEs, ISOs, PDFs, datasets, etc.) MUST be uploaded to **GitHub Releases**, never committed under `catalog/` or `web/public/`. (Small cover images `< 500 KB` under `web/public/covers/` are allowed.)
2. **Never fabricate SHA-256 digests, file sizes, or broken URLs.** Every `sha256` and `size` in `metadata.json` must be computed from the real binary file. Never publish incomplete or placeholder catalog entries.
3. **Never hardcode tokens or secrets.** Public web outputs (`dist/`, `web/public/data/config.json`) must remain strictly read-only. Never log or commit `KARDIV_GITHUB_TOKEN` or `GITHUB_TOKEN`.
4. **Never scrape untrusted mirror sites or execute downloaded binaries.** Only ingest files provided directly by the user or from explicitly allowlisted official HTTPS hosts configured in `kardiv.config.json`.
5. **Always verify before pushing:** Run `npm run validate && npm run build && npm test` and confirm 0 failures before committing or pushing.

---

## 2. Repository Map

| Path | Role |
| --- | --- |
| `kardiv.config.json` | Centralized repo coordinates, chunking limits (`1.8 GiB` default), allowed download/ingest hosts |
| `catalog/taxonomy.json` | Data-driven categories and subcategories |
| `catalog/collections.json` | Optional curated collections referencing real item IDs |
| `catalog/items/<id>/` | Source of truth per item: `metadata.json`, `README.md`, optional `CHANGELOG.md` |
| `packages/shared/` | Shared schemas, manifest validator, security guards, release naming, streaming SHA-256 |
| `packages/cli/bin/kardiv.js` | Administrator CLI (`init`, `validate`, `publish`, `update`, `rollback`, `remove`, `verify`, `list`, `ingest`) |
| `scripts/build-catalog.js` | Validates catalog and builds static JSON indexes, sitemap, and Atom feed |
| `web/` | Static Vite + Vanilla JS + Vanilla CSS frontend (deployed to GitHub Pages) |
| `.github/workflows/` | Pinned CI/CD workflows (always pin actions to full verified 40-char commit SHAs) |

---

## 3. How to Add / Publish a New App or File

### Prerequisites
- You must have the **actual local binary file(s)** (for example uploaded by the user) and a GitHub credential with `contents: write` on the repository (`KARDIV_GITHUB_TOKEN`, `GITHUB_TOKEN`, or authenticated `gh` CLI).
- Choose a clean ASCII lowercase slug for `<id>` (e.g. `localsend`, `yingyongbao`, `alpine-workstation`). For non-ASCII filenames like `应用宝.apk`, keep the original filename in `metadata.json` (`"filename": "应用宝.apk"`) while `buildPhysicalAssetName()` automatically generates an ASCII-safe GitHub Release asset filename (`<fileId>__asset.apk`) so GitHub Releases URLs never break.

### Option A — Automated CLI Publish (Recommended, Supports > 2 GB Split Files)

```bash
# Dry-run first (hashes and splits if > 1.8 GB without uploading)
node packages/cli/bin/kardiv.js publish ./path/to/app.apk \
  --id my-app \
  --name "My App" \
  --version 1.0.0 \
  --category android-resources \
  --license "GPL-3.0-or-later" \
  --dry-run

# Live publish (creates draft release -> streams assets/chunks -> verifies sizes -> publishes -> writes metadata.json)
KARDIV_GITHUB_TOKEN="$GH_TOKEN" node packages/cli/bin/kardiv.js publish ./path/to/app.apk \
  --id my-app \
  --name "My App" \
  --version 1.0.0 \
  --category android-resources \
  --license "GPL-3.0-or-later"
```

After running `publish`:
1. Edit `catalog/items/<id>/metadata.json` to add rich `summary`, `publisher`, `tags`, `subcategories`, `coverImage`, and accurate `provenance`.
2. Write a helpful, clear `catalog/items/<id>/README.md` (overview, installation steps, compatibility; no raw `<script>` tags or `javascript:` URLs).
3. Optionally add `catalog/items/<id>/CHANGELOG.md` and a cover image in `web/public/covers/<id>.jpg` (or `.svg`).

### Option B — Publishing via `gh release` (When Using `gh` Auth Directly)

For files `< 1.8 GB` when `gh` is already authenticated:
1. Compute exact byte size and SHA-256:
   ```bash
   stat -c%s ./file.apk
   sha256sum ./file.apk
   ```
2. Determine release tag and ASCII-safe asset name using Kardiv's convention:
   - Tag: `item/<id>/v<version>`
   - Physical asset name: `<fileId>__<ascii-safe-name>.<ext>` (use `buildPhysicalAssetName` from `packages/shared/index.js`)
3. Create the release and upload the renamed asset:
   ```bash
   gh release create "item/<id>/v<version>" "./tmp/<physical-asset-name>" \
     --title "<Name> v<version>" \
     --notes "Kardiv release for <id> v<version>."
   ```
4. Create `catalog/items/<id>/metadata.json` and `catalog/items/<id>/README.md` with the exact `size`, `sha256`, `releaseTag`, `releaseUrl`, and `downloadUrl` (`https://github.com/<owner>/<repo>/releases/download/<encoded-tag>/<encoded-physical-asset-name>`).

---

## 4. Updating, Rolling Back, and Removing Items

- **Update to a new version (preserves previous versions):**
  ```bash
  KARDIV_GITHUB_TOKEN="$GH_TOKEN" node packages/cli/bin/kardiv.js update <id> --version <new-ver> --file ./new-file.zip
  ```
- **Rollback to a prior version:**
  ```bash
  node packages/cli/bin/kardiv.js rollback <id> --to <old-ver>
  ```
- **Remove an item:**
  ```bash
  node packages/cli/bin/kardiv.js remove <id> [--delete-release]
  ```

---

## 5. Required Validation Before Committing

Always run the full check pipeline before `git commit` and `git push`:

```bash
npm run validate
npm run build
npm run verify:links
npm test
```

Pushing to `main` automatically runs `.github/workflows/build-and-deploy.yml`, which re-validates the catalog, builds the static site, runs all tests, generates a build provenance attestation, and deploys to GitHub Pages.

---

## 6. Available Category IDs (`catalog/taxonomy.json`)

- `applications` — Apps & Software
- `games-mods` — Games & Mods
- `android-resources` — Android (APKs, mobile tools)
- `operating-systems` — Operating Systems (Linux ISOs, recovery media)
- `books-documents` — Books & Guides (EPUB, PDF, manuals)
- `design-typography` — Design & Fonts
- `media-audio` — Audio & Video
- `datasets` — Datasets & Archives
