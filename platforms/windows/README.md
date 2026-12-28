# Windows — Tauri 2 wrapper (scaffold)

Status: **scaffold only** (not built in 0.1.0).

## Plan

- **Shell:** Tauri 2 with the WebView2 runtime (available on Windows 10/11 by default, ships with
  the system).
- **Frontend:** copy/build the web app into `dist/` and point `frontendDist` at it. No code changes
  are needed — the engine and UI are static assets.
- **WebView flags:** keep pointer events enabled (View2 supplies pen pressure/tilt from Surface
  Pen and Wacom); disable browser accelerator keys for zoom/reload in the editor window.
- **Storage:** implement `StorageDriver` with Tauri's Rust/JS file-system APIs: store each page as
  `%APPDATA%/OpenDoodle/library/<docId>.doodle`, a JSON index for titles/sketchbooks/settings, and
  `recovery.doodle` as the recovery journal. Reuse `serializeDoodle`/`parseDoodle` from
  `src/engine/format/doodle.ts`.
- **File association:** register `.doodle` (`application/vnd.opendoodle.document`) in
  `tauri.conf.json` → `bundle.fileAssociations`; open handler reads the file and imports via
  `ArtworkRepository.importDoodle`.
- **Icons:** use `public/icons/favicon.ico` (16–256) for the executable and the sizes from
  `assets/app-icon/icon-source.png` for MSIX/MSIX store assets per `APP_ICON_STANDARD`.
- **Packaging:** MSIX for the Microsoft Store; follow `WINDOWS_APP_STANDARD` for title bar, minimum
  window size (suggest 900×620) and keyboard shortcuts.

## Expected config sketch (to add when wrapper work starts)

```jsonc
// src-tauri/tauri.conf.json (not created yet)
{
  "productName": "OpenDoodle",
  "identifier": "org.kovina.opendoodle",
  "build": { "frontendDist": "../dist" },
  "app": { "windows": [{ "title": "OpenDoodle", "width": 1280, "height": 820, "minWidth": 900, "minHeight": 620 }] },
  "bundle": {
    "targets": ["msix"],
    "icon": ["icons/32x32.png", "icons/128x128.png", "icons/icon.ico"],
    "fileAssociations": [{ "ext": ["doodle"], "mimeType": "application/vnd.opendoodle.document", "description": "OpenDoodle artwork" }]
  }
}
```

Reference implementation in the Kovina ecosystem: OpenTime / OpenJournal (Tauri 2 + React).
