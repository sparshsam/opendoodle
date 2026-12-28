# Platform Scaffolding

Lightweight, documented integration paths for native wrappers. These are **not** built
applications today — 0.1.0 ships the web app and PWA. The engine (`src/engine/**`), the
`.doodle` format and the `StorageDriver` / `ImageCodec` contracts are ready for reuse.

See `docs/Platforms.md` for the full contract (`src/engine/platform/ports.ts`).

| Target | Path | Wrapper | Status |
|---|---|---|---|
| Windows | [`windows/`](windows/README.md) | Tauri 2 (WebView2) | Scaffold only |
| macOS | [`macos/`](macos/README.md) | Tauri 2 (WKWebView) | Scaffold only |
| Linux | [`linux/`](linux/README.md) | Tauri 2 (WebKitGTK) | Scaffold only |
| iOS / iPadOS | [`ios/`](ios/README.md) | Capacitor 7 (WKWebView) | Scaffold only |
| Android | [`android/`](android/README.md) | Capacitor 7 (Chromium WebView) | Scaffold only |

All wrappers share the same requirements:

1. Load the built web assets (`npm run build` → `dist/`).
2. Provide a `StorageDriver` backed by the OS file system or SQLite (store each page as a
   `.doodle` file; mirror the recovery journal; settings in a local key/value store).
3. Register `.doodle` (MIME `application/vnd.opendoodle.document`) file associations and wire
   open/save.
4. Ensure the webview delivers pointer events with pressure/coalescing and keeps `touch-action:
   none` on the canvas; disable native scroll/zoom inside the editor surface.
5. Skip service-worker registration (absent in most webviews; PWA controller is a no-op without
   `navigator.serviceWorker`).
6. Follow `kovina/standards/platforms/<platform>_APP_STANDARD.md`, the shared `APP_ICON_STANDARD`
   (icons generated from `scripts/generate-icons.js`), `STORE_LISTING_STANDARD` and
   `ACCESSIBILITY_STANDARD`.
