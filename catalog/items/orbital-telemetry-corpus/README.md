## Overview

The **Orbital Telemetry Corpus (2026.4)** aggregates twelve months of open ground-station beacon captures, two-line element (TLE) state vectors, and Doppler shift residuals recorded by amateur and university receiver stations worldwide.

> **Live Split-Archive Verification:** The first asset listed above (`orbital-telemetry-2026-sample.bin`) is bundled as a real 4-chunk split release so you can test Kardiv's browser-side parallel chunk downloader, per-chunk SHA-256 verification, and streaming file reconstruction immediately.

## Dataset Schema

| Column | Type | Units | Description |
| --- | --- | --- | --- |
| `epoch_utc` | `TIMESTAMP` | ISO-8601 | Ground station capture timestamp (GPS-disciplined) |
| `norad_id` | `UINT32` | — | Catalog identifier for tracked object |
| `rx_freq_hz` | `FLOAT64` | Hz | Observed carrier frequency prior to Doppler compensation |
| `snr_db` | `FLOAT32` | dB | Narrowband signal-to-noise ratio |
| `station_grid` | `STRING` | Maidenhead | 6-character receiver grid locator |

## Reconstructing & Verifying Locally

When downloaded through Kardiv's browser interface, chunks are automatically verified and joined before saving. If you fetch individual parts via `curl` or `gh release download`, you can verify and reassemble manually:

```bash
cat orbital-telemetry-full__orbital-telemetry-2026-full.tar.zst.part* \
  > orbital-telemetry-2026-full.tar.zst

sha256sum orbital-telemetry-2026-full.tar.zst
```

## Archival Checklist

- [x] Normalized timestamps to UTC leap-second table 2026b
- [x] Stripped private station callsigns per contributor privacy policy
- [x] Verified chunk boundaries against Kardiv Manifest Schema v1
- [x] Published Zstandard (`zstd -19`) compressed archive
