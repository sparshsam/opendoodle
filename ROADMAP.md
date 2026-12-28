# Roadmap

OpenDoodle 0.1.0 established the platform-independent engine, full stationery catalogue and
offline-capable PWA. Future work stays true to the same principles: local-first, no accounts, no
telemetry, open formats, calm design.

## Near term (0.2)

- Additional coloring sheets and an optional community sheet import helper.
- Personal preset sharing as portable JSON.
- More paper surfaces (pastel board, toned tan, rice paper) and paper-aware wet-bleed tuning.
- Performance polish for very large fixed pages and many-layer documents.
- Refined oil/watercolor drying interactions informed by real-device testing.

## Later

- **Native wrappers** — Tauri 2 desktop shells (Windows, macOS, Linux) and Capacitor shells
  (iOS, iPadOS, Android) with OS file associations for `.doodle`, as described in
  `docs/Platforms.md` and `platforms/`.
- Optional sketchbook cover colors and tags for larger libraries.
- Animation/onion-skin tools for frame-by-frame doodling.
- Additional localization (the localization architecture is documented; English ships first).

## Not planned

- Accounts, cloud sync, telemetry, ads, subscriptions or marketplace features.
- Proprietary formats or lock-in of any kind.
