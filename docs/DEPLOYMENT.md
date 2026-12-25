# Deployment Guide (GitHub Pages & Releases)

Kardiv requires **zero external hosting**. Everything runs inside a single GitHub repository.

## Step 1: Configure Repository Coordinates

Edit `kardiv.config.json` (or run `node packages/cli/bin/kardiv.js init --owner <org> --repo <repo> --force`) and update:

- `repository.owner`: your GitHub user or organization
- `repository.name`: your repository name
- `repository.siteBaseUrl`: your GitHub Pages URL (or custom domain)
- `repository.issueReportUrl`: link to your repository's suspicious file report template

## Step 2: Enable GitHub Pages via GitHub Actions

1. Open your repository on GitHub → **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Ensure Actions are enabled under **Settings → Actions → General**.

## Step 3: Push to `main`

Pushing to `main` triggers `.github/workflows/build-and-deploy.yml`:

1. Installs locked dependencies (`npm ci`)
2. Runs `npm run validate`
3. Runs `npm run build` (generates `catalog.json`, `search-index.json`, per-item JSONs, `sitemap.xml`, `feed.xml`, and Vite `dist/`)
4. Runs `npm test`
5. Generates a signed GitHub build provenance attestation for `dist/data/catalog.json`
6. Deploys `dist/` to GitHub Pages

## Step 4: Branch Protection & Security Hardening

Recommended repository settings:
- Require pull requests and passing `build_and_test` + `dependency_audit` checks before merging into `main`.
- Enable Dependabot alerts and security updates (already configured in `.github/dependabot.yml`).
- Restrict `ingest-url.yml` manual dispatches to repository maintainers.
