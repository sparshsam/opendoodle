# Linux — Tauri 2 wrapper (scaffold)

Status: **scaffold only** (not built in 0.1.0).

## Plan

- **Shell:** Tauri 2 with WebKitGTK (install `webkit2gtk-4.1` and the usual Tauri Linux
  dependencies, or use the AppImage/flatpak Dev packages).
- **Frontend:** `frontendDist: "../dist"`; no code changes.
- **Storage:** `StorageDriver` over `~/.local/share/org.kovina.opendoodle/` (`library/*.doodle`,
  `index.json`, `recovery.doodle`) — XDG data dir; settings in `~/.config/...`.
- **File association:** `.doodle` desktop entry / `tauri.conf.json` file association; MIME
  `application/vnd.opendoodle.document`.
- **Input:** WebKitGTK supports pointer events including tablet pressure on recent versions;
  verify Wacom pressure on your distribution; the engine treats missing pressure gracefully.
- **Packaging:** AppImage, `.deb`/`.rpm` and Flatpak (Flathub). Follow `APP_ICON_STANDARD` for
  hicolor icons generated from the canonical source.

## Expected config sketch

```jsonc
// src-tauri/tauri.conf.json (not created yet)
{
  "productName": "OpenDoodle",
  "identifier": "org.kovina.opendoodle",
  "build": { "frontendDist": "../dist" },
  "bundle": {
    "targets": ["deb", "rpm", "appimage"],
    "icon": ["icons/32x32.png", "icons/128x128.png", "icons/icon.png"],
    "fileAssociations": [{ "ext": ["doodle"], "mimeType": "application/vnd.opendoodle.document" }]
  }
}
```

## Notes

- WebKitGTK's canvas performance differs from Chromium; the engine's tile uploads and culling keep
  rendering smooth, but test large brushes on low-end hardware.
- The PWA service worker is absent; ensure the shell itself caches assets locally.
