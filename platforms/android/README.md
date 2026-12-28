# Android — Capacitor 7 wrapper (scaffold)

Status: **scaffold only** (not built in 0.1.0).

## Plan

- **Shell:** Capacitor 7 with the Android System WebView (`webDir: "dist"`).
- **Storage:** `StorageDriver` over `@capacitor/filesystem` (app documents dir):
  `library/<docId>.doodle`, `index.json`, `recovery.doodle`. Keep the recovery journal in app
  private storage.
- **Stylus:** Chromium-based WebView surfaces S Pen / stylus `MotionEvent` pressure and tilt as
  Pointer Events (`pointerType: "pen"`). Ensure the activity does not intercept stylus events and
  keep the canvas `touch-action: none`. Palm rejection in the engine ignores touch pointers while
  a pen pointer is active.
- **Files & intents:** declare an intent-filter for `application/vnd.opendoodle.document` and the
  `doodle` extension; handle `ACTION_VIEW` / share targets (`ACTION_SEND`) through
  `ArtworkRepository.importDoodle`.
- **Icons:** adaptive icon foreground/background generated from the canonical source; use
  `public/icons/icon-maskable-512.png`-style full-bleed background per `APP_ICON_STANDARD`.
- **Permissions:** none required beyond storage access through the Filesystem plugin (scoped
  storage). No INTERNET permission is needed for the app to work offline (the PWA build may keep it
  for web assets; the wrapper does not need network access).
- **Packaging:** AAB for Google Play; follow `ANDROID_APP_STANDARD`.

## Expected config sketch

```ts
// capacitor.config.ts (not created yet)
import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'org.kovina.opendoodle',
  appName: 'OpenDoodle',
  webDir: 'dist',
  android: { allowMixedContent: false },
};
export default config;
```
