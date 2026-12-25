# Security Policy

## Reporting a Platform Vulnerability

If you discover a security vulnerability in Kardiv's web client, Markdown sanitizer, manifest validator, CLI, or GitHub Actions workflows, please report it responsibly **without opening a public issue first**:

1. Use GitHub's **Private Vulnerability Reporting** feature on this repository (*Security → Advisories → Report a vulnerability*).
2. Include a clear description of the issue, affected files/versions, reproduction steps, and potential impact.
3. We aim to acknowledge reports within 72 hours and coordinate a fix before public disclosure.

## Reporting a Suspicious or Compromised Archive File

To flag a suspicious binary, checksum discrepancy, or license/provenance concern in an archived item, use the [Report Suspicious File](.github/ISSUE_TEMPLATE/report-suspicious-file.yml) issue template. Do **not** attach live malware samples.

## Security Architecture & Guarantees

- **Zero Client-Side Secrets:** The public GitHub Pages site is 100% static and read-only. Administrator GitHub tokens are never bundled, logged, or exposed to visitors.
- **Strict Content Security Policy (CSP):** `web/index.html` enforces `default-src 'self'`, `script-src 'self'`, `object-src 'none'`, and explicit allowlists for `connect-src`.
- **Hardened Markdown Rendering:** Rendered via `marked` with raw HTML blocks disabled and sanitized by `DOMPurify` (forbidding `<script>`, `<iframe>`, `<object>`, `<embed>`, inline `on*` handlers, and dangerous URL schemes).
- **Manifest & URL Validation:** Both the build pipeline and browser downloader validate manifest schema version, chunk count, contiguous indices, byte sums, SHA-256 format, safe filenames, and allowed download hosts before fetching bytes.
- **SSRF & Archive Defenses:** URL ingestion enforces HTTPS-only, host allowlists, DNS resolution blocking private/loopback/link-local/metadata IP ranges, redirect re-validation, size caps, and zero shell interpolation. Archive inspection guards against Zip Slip (`../`) and decompression bombs.
- **Pinned CI/CD Supply Chain:** All GitHub Actions workflows declare minimal `permissions:` and pin third-party actions by full verified 40-character commit SHA.

## What SHA-256 Does — and Does Not — Prove

> **SHA-256 verifies integrity, not safety.** A matching digest confirms that downloaded bytes are bit-identical to the bytes recorded when the release was published. It does not guarantee that an executable or archive is free of vulnerabilities or malicious behavior. Always inspect provenance metadata and verify upstream OpenPGP/APK signatures.

## Known Limitations of a Serverless GitHub Architecture

1. **Platform Dependency:** Availability, rate limits, and bandwidth are governed by GitHub Pages and GitHub Releases operational limits.
2. **Browser Memory Boundaries:** Browsers lacking the File System Access API cannot safely buffer multi-gigabyte reconstructions in RAM. Kardiv enforces a configurable fallback cap (`512 MiB` default) and presents verified terminal commands instead of crashing or silently truncating files.
3. **No Server-Side Antivirus Scanning:** Because Kardiv has no backend execution server and never executes uploaded binaries, maintainers are responsible for verifying upstream provenance before publishing.
4. **Trust in Maintainer Keys:** Compromise of a repository maintainer's GitHub write token could alter catalog metadata and releases simultaneously; use hardware 2FA, branch protection, required PR reviews, and fine-grained PATs.
