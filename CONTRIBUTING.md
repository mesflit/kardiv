# Contributing to Kardiv

Thank you for contributing to Kardiv! All contributions—code, documentation, accessibility improvements, and curated archival entries—are governed by our [Code of Conduct](CODE_OF_CONDUCT.md) and licensed under [Apache-2.0](LICENSE).

## Submitting a New Catalog Edition

1. Never commit large binary files into Git. All downloadable binaries belong on GitHub Releases.
2. Create a folder `catalog/items/<content-id>/` using lowercase alphanumeric slugs with single hyphens.
3. Add:
   - `metadata.json` conforming to Kardiv's strict schema (including valid SPDX license, SHA-256 checksums, and provenance metadata).
   - `README.md` with clear installation instructions, system requirements, or editorial notes (no raw `<script>` tags or `javascript:` URLs).
   - Optional `CHANGELOG.md`.
4. Validate locally before opening a pull request:
   ```bash
   npm run validate
   npm run build
   npm test
   ```

## Code Contributions

1. Keep runtime dependencies minimal, actively maintained, and OSI-approved FOSS.
2. Centralize any platform limits in `kardiv.config.json` and `packages/shared/src/config.js` rather than hardcoding constants.
3. Add or update unit tests in `tests/` for any change to validation, chunking, hashing, search, or Markdown sanitization.
4. Pin any GitHub Action added to `.github/workflows/` to a verified 40-character commit SHA with minimal `permissions:`.
