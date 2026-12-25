# Administrator Publishing Guide

All binary publishing happens locally via the `kardiv` CLI or through isolated maintainer workflows. The public website never holds write tokens.

## 1. Token Setup (Minimal Scope)

Create a **Fine-Grained Personal Access Token** scoped strictly to your archive repository with:
- **Contents:** Read and write (required to create GitHub Releases and upload assets).
- No admin, workflow, or org-wide scopes.

Export it only in your local terminal session:

```bash
export KARDIV_GITHUB_TOKEN="github_pat_..."
```

Kardiv never writes tokens to disk, never bundles them into `dist/`, and automatically redacts token patterns from error output.

## 2. Publishing an Edition

```bash
# Dry-run: streams, hashes, and splits (if > 1.8 GiB) without touching GitHub
node packages/cli/bin/kardiv.js publish ./workstation.iso \
  --id alpine-workstation-iso \
  --version 24.12.2 \
  --dry-run

# Live publish: stages draft release -> uploads chunks + manifest -> verifies sizes -> publishes
node packages/cli/bin/kardiv.js publish ./workstation.iso \
  --id alpine-workstation-iso \
  --version 24.12.2
```

If an upload is interrupted by a network failure, re-running the exact same `publish` command resumes idempotently—already-uploaded chunks with matching byte sizes are skipped rather than duplicated.

## 3. Updating & Rolling Back

```bash
# Publish a new version (previous version is preserved in metadata.previousVersions)
node packages/cli/bin/kardiv.js update alpine-workstation-iso \
  --version 24.12.3 \
  --file ./workstation-24.12.3.iso

# Roll back active catalog metadata to a prior immutable release
node packages/cli/bin/kardiv.js rollback alpine-workstation-iso --to 24.12.1
```

## 4. Verifying & Removing

```bash
# Verify schemas, manifests, and remote GitHub Releases presence
node packages/cli/bin/kardiv.js verify --remote

# Remove an item from catalog (add --delete-release to also delete the GitHub Release)
node packages/cli/bin/kardiv.js remove obsolete-item-id
```

After `publish`, `update`, `rollback`, or `remove`, commit and push `catalog/` to `main`. GitHub Actions automatically validates, rebuilds the static JSON catalog and site, runs tests, attests build provenance, and deploys to GitHub Pages.
