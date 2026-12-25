## About This Edition

**Alpine Workstation LTS 24.12.1** is a deterministic, offline-capable Linux workstation ISO built around `musl libc`, OpenRC, Wayland, and a curated offline mirror of essential compilers, editors, and system rescue utilities.

Because the full offline workstation ISO exceeds GitHub Releases' 2 GiB single-asset ceiling (3.92 GiB total), Kardiv stores it as three 1.8 GiB/remainder chunks with an audited v1 JSON manifest. Browsers supporting the **File System Access API** stream reconstructed chunks directly to disk without buffering the entire ISO in RAM.

## Hardware Requirements

| Component | Minimum | Recommended |
| --- | --- | --- |
| CPU | 64-bit x86_64 or ARM64 | 4+ cores with virtualization |
| Memory | 2 GiB RAM | 8 GiB RAM |
| Storage | 12 GiB free space | 32 GiB NVMe / SSD |
| Boot Firmware | UEFI 2.7+ or BIOS | UEFI with Secure Boot keys enrolled |

## Writing Bootable Media

Verify the SHA-256 digest before writing to removable media:

```bash
sha256sum alpine-workstation-24.12.1-x86_64.iso
# Write directly to USB block device (double-check /dev/sdX!)
sudo dd if=alpine-workstation-24.12.1-x86_64.iso of=/dev/sdX bs=4M status=progress oflag=sync
```

> **Browser Memory Notice:** For files larger than 512 MiB, use a Chromium-based browser with File System Access API support so chunks stream straight to disk, or download the parts using `kardiv verify` / `gh release download` on browsers without disk streaming.
