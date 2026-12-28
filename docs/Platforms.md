# Platform Integration Paths

OpenDoodle 0.1.0 ships the **web application and installable PWA**. The engine, document model,
format and storage contracts were designed from day one to be reused by native wrappers without
rewriting product logic. This document defines the contract and the lightweight scaffolding under
`platforms/`; no native application is built or claimed yet.

## The contract (`src/engine/platform/ports.ts`)

| Capability | Web implementation | Native wrapper responsibility |
|---|---|---|
| Drawing, instruments, tools, document, history | `src/engine/**` (pure TypeScript, no DOM) | Reuse unchanged (via a WebView) or port the same modules |
| Display surface | `CanvasRenderer` on `<canvas>` | Any Canvas 2D-capable surface (WebView / WKWebView / WebView2 / Tauri webview) |
| Image codec | `browserImageCodec` (Canvas `toBlob`/`createImageBitmap`) | Native PNG codec or the pure-TS `pureImageCodec` |
| Storage | `IndexedDbDriver` | File-system or SQLite driver implementing `StorageDriver` (documents as `.doodle` archives, sketchbooks, settings, recovery journal) |
| File open/save | downloads + `<input type=file>` + imports | OS file pickers / share sheet; register `.doodle` (MIME `application/vnd.opendoodle.document`) |
| Pointer input | Pointer Events with coalesced events, pressure, tilt, palm rejection | Platform pen events bridged to the same PointerEvents (Apple Pencil, S Pen, Surface Pen all surface as pointer events inside WebViews) |
| PWA lifecycle | service worker, manifest, install prompt | Not applicable in native shells (the shell provides install/update) |

Because the engine is deterministic and operates only on typed arrays/JSON, it runs unchanged in
Node (tests), browsers, WebViews and native embedded JS runtimes.

## Recommended wrapper paths

| Target | Recommended path | Notes |
|---|---|---|
| **Windows** | **Tauri 2** (WebView2) — smallest binary, Rust sidecar for file dialogs and `.doodle` file association | See `platforms/windows/README.md` |
| **macOS** | **Tauri 2** (WKWebView) | See `platforms/macos/README.md` |
| **Linux** | **Tauri 2** (WebKitGTK) | See `platforms/linux/README.md` |
| **iOS / iPadOS** | **Capacitor 7** (WKWebView) with Apple Pencil Pointer Events | See `platforms/ios/README.md` |
| **Android** | **Capacitor 7** (Chromium WebView) with stylus MotionEvents | See `platforms/android/README.md` |

The Kovina ecosystem already uses Tauri 2 for desktop apps (OpenTime, OpenJournal) and Capacitor
for mobile wrappers (OpenLedger, OpenSend), so these paths stay consistent with tooling
experience and store submission guidance in the Kovina standards.

## Integration checklist for a wrapper

1. Build the web assets (`npm run build`) and point the shell at `dist/index.html` (or a local
   asset server).
2. Provide a `StorageDriver` backed by the platform file system; store each page as a `.doodle`
   file (portable, user-visible) plus a small index database. Mirror the recovery journal.
3. Wire file open/save and `.doodle` file associations; map "Save" to export write + local store.
4. Ensure the WebView enables pointer events with pressure/coalesced events and disables
   browser-level zoom/scroll interference on the canvas (`touch-action: none` is already set).
5. Disable or omit the PWA registration path (it is a no-op when `serviceWorker` is absent).
6. Follow the platform standards in `kovina/standards/platforms/*` for icon sizes, store
   metadata, title bars, safe areas and signing.

## What exists in `platforms/`

Each directory contains a `README.md` with the target-specific plan, required capability flags and
commands to scaffold once the wrapper work is scheduled. No build files are wired into the root
project yet — deliberately, so the 0.1.0 PWA stays lean and the scaffold does not pretend to be a
shipped app.
