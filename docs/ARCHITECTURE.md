# System Architecture

Kardiv is a **zero-backend** digital archive and distribution platform built strictly on open GitHub primitives:

```
┌───────────────────────────┐      ┌────────────────────────────────┐
│ Administrator Machine     │      │ GitHub Repository              │
│  kardiv CLI               │─────▶│  catalog/ (taxonomy + items)   │
│  - streaming SHA-256      │      │  GitHub Releases (binaries)    │
│  - streaming chunk split  │      │  item/<id>/v<version>          │
│  - draft staging + verify │      └──────────────┬─────────────────┘
└───────────────────────────┘                     │ Push / Schedule
                                                  ▼
                                   ┌────────────────────────────────┐
                                   │ GitHub Actions                 │
                                   │  - Validate metadata/manifests │
                                   │  - Build catalog & search JSON │
                                   │  - Build Vite static site      │
                                   │  - Run test suite + attest     │
                                   └──────────────┬─────────────────┘
                                                  │ Deploy
                                                  ▼
┌───────────────────────────┐      ┌────────────────────────────────┐
│ Visitor Browser           │◀─────│ GitHub Pages (Static Hosting)  │
│  - Static JSON search     │      │  dist/ (HTML, CSS, JS, JSON)   │
│  - Sanitized GFM Markdown │      └────────────────────────────────┘
│  - Parallel chunk fetch   │                     │
│  - FSAA disk streaming    │◀────────────────────┘ Direct binary fetch
│  - Full SHA-256 verify    │   (GitHub Releases / objects.githubusercontent.com)
└───────────────────────────┘
```

## Release Naming & Storage Abstraction

Every published edition maps to a **dedicated, versioned GitHub Release**:

- **Release Tag:** `item/<contentId>/v<version>` (for example `item/alpine-workstation-iso/v24.12.1`)
- **Physical Asset Filename:** `<fileId>__<sanitizedOriginalFilename>`
- **Chunk Asset Filename:** `<fileId>__<sanitizedOriginalFilename>.part000`
- **Manifest Asset Filename:** `<fileId>__<sanitizedOriginalFilename>.kardiv-manifest.json`

### Why Dedicated Versioned Releases?

1. **Immutability & Rollbacks:** Updating an edition publishes a new versioned release (`v24.12.2`) without mutating `v24.12.1`. Rolling back with `kardiv rollback <id> --to 24.12.1` is an atomic metadata pointer change.
2. **Decoupled Identifiers:** Logical `fileId` and `contentId` never break when physical filenames or versions change.
3. **Atomic Draft Staging:** `kardiv publish` creates a **draft** release first, uploads every chunk and manifest with idempotent retries, verifies asset byte counts via the GitHub API, and promotes the draft to published **only** after every check succeeds. Incomplete uploads never appear publicly.
4. **Scale:** Dedicating a release per item-version keeps each release well below GitHub's 1,000-assets-per-release limit even for large multi-file, multi-chunk editions.

## Large File Splitting & Browser Reconstruction

GitHub Releases limits each single asset to `2 GiB` (`2,147,483,648` bytes). Kardiv centralizes limits in `kardiv.config.json` with a default chunk ceiling of `1.8 GiB` (`1,932,735,283` bytes) for safety margin.

1. **Upload Side (`packages/cli/src/chunker.js`):** Streams the source file in `4 MiB` buffers—never reading multi-gigabyte files into RAM—simultaneously computing per-chunk SHA-256 and full-file SHA-256 in a single pass.
2. **Browser Side (`web/src/lib/downloader.js`):**
   - Validates the v1 JSON manifest before issuing any chunk requests.
   - Downloads chunks in parallel up to the configured concurrency limit (`downloadConcurrency: 3`).
   - Verifies each chunk's byte size and SHA-256 digest immediately upon arrival.
   - Reconstructs chunks strictly in order `0..N-1` while feeding an incremental FIPS 180-4 SHA-256 stream (`packages/shared/src/sha256-stream.js`) in O(1) memory.
   - Uses the **File System Access API** (`showSaveFilePicker`) when available so multi-gigabyte reconstructions stream straight to disk and free chunk buffers immediately.
   - Falls back to an in-memory `Blob` only when file size is within `maxBrowserBlobFallbackBytes` (`512 MiB`). For multi-gigabyte files on browsers without FSAA, Kardiv transparently explains the browser memory ceiling and displays exact `gh release download` + `cat` + `sha256sum` commands.
