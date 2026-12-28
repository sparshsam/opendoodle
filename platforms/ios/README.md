# iOS / iPadOS — Capacitor 7 wrapper (scaffold)

Status: **scaffold only** (not built in 0.1.0).

## Plan

- **Shell:** Capacitor 7 wrapping the built web assets (`webDir: "dist"` in `capacitor.config.ts`).
- **Why Capacitor:** shares the same web runtime as the PWA, mirrors OpenLedger/OpenSend wrappers
  in the Kovina ecosystem, and keeps the engine untouched.
- **Storage:** implement `StorageDriver` over `@capacitor/filesystem` (Documents directory):
  `library/<docId>.doodle`, `index.json`, `recovery.doodle`. IndexedDB inside WKWebView can be
  evicted under storage pressure; the file-backed driver is the source of truth on iOS/iPadOS.
- **Apple Pencil:** WKWebView/Ryan delivers touch pointer events with `pointerType: "pen"`,
  pressure and tilt. iPadOS 13+ supports Pointer Events; verify `touch-action: none` on the canvas
  and disable the long-press callout (`-webkit-touch-callout: none` is already handled by the
  editor's `user-select: none`; add the vendor property if needed).
- **Files:** enable `UIFileSharingEnabled` and `LSSupportsOpeningDocumentsInPlace`; declare the
  `doodle` UTI (`application/vnd.opendoodle.document`) in `Info.plist`; handle open-in-place by
  importing the archive.
- **Icons & splash:** generate the full iOS icon set (1024 + all sizes) from
  `assets/app-icon/icon-source.png` per `APP_ICON_STANDARD` and `IOS_APP_STANDARD`.
- **Safe areas:** the editor already uses `env(safe-area-inset-*)` in the top bar, dock, sheets and
  footer.

## Expected config sketch

```ts
// capacitor.config.ts (not created yet)
import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'org.kovina.opendoodle',
  appName: 'OpenDoodle',
  webDir: 'dist',
  ios: { contentInset: 'never', allowsLinkPreview: false },
};
export default config;
```
