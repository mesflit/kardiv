## Instrument-Grade Audio Analysis

**Solstice Audio Toolkit** is a standalone DSP instrument designed for broadcast engineers, vinyl-to-digital preservationists, and field recordists. Inspired by physical precision meters, it operates fully offline with zero cloud accounts or plugin license dongles.

### Highlights

- **1/24-Octave Real-Time FFT & True-Peak Metering** compliant with ITU-R BS.1770-5.
- **Batch Loudness & Integrity Verification** producing JSON loudness reports alongside FLAC/WAV checksums.
- **Deterministic Build Pipeline** — compile from the archived `solstice-audio-1.8.2-src.tar.gz` tarball using `cmake --preset release`.

```bash
chmod +x SolsticeAudio-1.8.2-x86_64.AppImage
./SolsticeAudio-1.8.2-x86_64.AppImage --audit-dir ./field-recordings/
```
