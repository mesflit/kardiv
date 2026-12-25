# Split-File Manifest Specification (Schema v1)

Every file split by Kardiv is accompanied by a machine-readable JSON manifest (`<fileId>__<filename>.kardiv-manifest.json`). Both the catalog build pipeline and the browser download manager validate this manifest strictly before publishing or downloading.

## Schema Definition

```json
{
  "schemaVersion": 1,
  "fileId": "workstation-x86-64-iso",
  "contentId": "alpine-workstation-iso",
  "filename": "alpine-workstation-24.12.1-x86_64.iso",
  "originalSize": 4209067950,
  "sha256": "4f8e9d2c1b0a7e6f5d4c3b2a1908f7e6d5c4b3a291807f6e5d4c3b2a1908f7e6",
  "chunkSize": 1932735283,
  "chunkCount": 3,
  "createdAt": "2026-12-19T17:45:00Z",
  "releaseTag": "item/alpine-workstation-iso/v24.12.1",
  "chunks": [
    {
      "index": 0,
      "filename": "workstation-x86-64-iso__alpine-workstation-24.12.1-x86_64.iso.part000",
      "size": 1932735283,
      "sha256": "aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff66667777888899990000",
      "url": "https://github.com/kardiv-archive/kardiv/releases/download/item%2Falpine-workstation-iso%2Fv24.12.1/workstation-x86-64-iso__alpine-workstation-24.12.1-x86_64.iso.part000"
    }
  ]
}
```

## Mandatory Validation Rules (`packages/shared/src/validation.js`)

A manifest is **rejected** if any of the following checks fail:

1. **Schema Version:** Must equal `1`.
2. **Identity:** `fileId` (and optional `contentId`) must match `^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$` with no consecutive hyphens.
3. **Safe Filenames:** Both `filename` and every `chunks[i].filename` must be single-segment safe basenames (no `/`, `\`, `..`, control characters, or Windows reserved device names).
4. **Sizes:** `originalSize` must be a positive safe integer `<= config.limits.maxFileSizeBytes`. Every `chunk.size` must be `> 0` and `< config.limits.githubMaxAssetBytes`. The exact sum of `chunks[i].size` must equal `originalSize`.
5. **Chunk Count & Ordering:** `chunkCount` must equal `chunks.length`, be `>= 1` and `<= config.limits.maxChunksPerFile`, and `chunks[i].index` must be strictly contiguous `0, 1, ..., chunkCount - 1`.
6. **Uniqueness:** No duplicate chunk indices, chunk filenames, or chunk URLs.
7. **Cryptographic Digests:** `sha256` and every `chunks[i].sha256` must be valid 64-character lowercase hex SHA-256 strings.
8. **Allowed Download Hosts:** Every `chunks[i].url` must be HTTPS targeting a host in `config.security.allowedDownloadHosts` (or a safe relative same-origin path when `allowSameOriginAssets` is true), with no embedded credentials.
