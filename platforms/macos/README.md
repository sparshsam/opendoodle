# macOS — Tauri 2 wrapper (scaffold)

Status: **scaffold only** (not built in 0.1.0).

## Plan

- **Shell:** Tauri 2 using the system WKWebView.
- **Frontend:** point `frontendDist` at the built `dist/`; the studio runs unchanged.
- **Storage:** `StorageDriver` over the app-support directory
  (`~/Library/Application Support/org.kovina.opendoodle/`): `library/*.doodle`, `index.json`,
  `recovery.doodle`. The sandboxed container path is used automatically inside App Sandbox.
- **File association:** `CFBundleDocumentTypes` for `doodle`
  (`application/vnd.opendoodle.document`) in `tauri.conf.json`; handle open events by importing the
  `.doodle` archive.
- **Input:** WKWebView delivers trackpad, mouse and Wacom pen pointer events including pressure
  where supported; keep `touch-action: none` on the canvas.
- **Icons:** generate `icon.icns` from `assets/app-icon/icon-source.png` (macOS iconset sizes per
  `APP_ICON_STANDARD`); menu bar icon is not applicable (windowed app).
- **Signing/notarization:** Developer ID + notarization required for distribution outside the App
  Store; follow `MAC_APP_STANDARD`.

## Expected config sketch

```jsonc
// src-tauri/tauri.conf.json (not created yet)
{
  "productName": "OpenDoodle",
  "identifier": "org.kovina.opendoodle",
  "build": { "frontendDist": "../dist" },
  "bundle": {
    "targets": ["app", "dmg"],
    "icon": ["icons/icon.icns"],
    "fileAssociations": [{ "ext": ["doodle"], "mimeType": "application/vnd.opendoodle.document" }]
  }
}
```
