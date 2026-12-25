## Features

**Linotype Field Atlas** is a zero-telemetry offline cartography application for Android 10+ designed for backcountry surveyors, botanists, and offline field researchers.

- **100% Offline Vector Tiles:** Reads MBTiles and PMTiles archives stored on internal storage or SD cards.
- **Zero Network Permissions:** The APK manifest requests no `INTERNET` permission—your GPS tracks never leave the device.
- **Deterministic GPX & GeoJSON Export:** Record waypoints, bearing notes, and elevation profiles in plain, portable formats.

## Choosing the Right APK

| Build Variant | Target Hardware | Typical Size |
| --- | --- | --- |
| `universal` | Any Android 10+ device | 44.0 MiB |
| `arm64-v8a` | Modern 64-bit ARM smartphones and tablets | 26.0 MiB |
| `x86_64` | Android x86_64 emulators & ChromeOS containers | 27.5 MiB |

## Installation Instructions

1. Download the appropriate APK variant above and verify its SHA-256 checksum.
2. Verify the APK signing certificate matches the maintainer fingerprint published in the Provenance panel:
   ```bash
   apksigner verify --print-certs linotype-atlas-2.4.0-arm64-v8a.apk
   ```
3. Install via `adb install linotype-atlas-2.4.0-arm64-v8a.apk` or your device package installer.
4. Load `.pmtiles` contour packs from **Field Guide to Open Cartography** via *Settings → Offline Packs*.
