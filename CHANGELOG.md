# Changelog

All notable changes to OpenDoodle are documented in this file.

## [0.1.0] — 2026-12-28

First public release — a complete, offline-capable digital stationery studio.

### Added

- **22 instruments across 6 material families**, each with its own physical behaviour:
  - Dry media: Graphite Pencil, Mechanical Pencil, Colored Pencil, Charcoal, Pastel, Crayon, Chalk
  - Ink & Pen: Ballpoint Pen, Gel Pen, Fountain Pen, Fineliner, Brush Pen, Sketch Pen
  - Markers: Marker, Highlighter (chisel nib, multiply layering)
  - Wet paint: Watercolor (granulation, wet edge drying pass), Acrylic Paint (bristle streaks, opaque),
    Oil Paint (impasto relief, dirty-brush color pickup)
  - Airbrush (atomised soft spray)
  - Erasers: Hard Eraser, Soft Eraser, Kneaded Eraser (lifts and smudges)
- Pressure, tilt, speed and coalesced-pointer input on mouse, touch and stylus; palm rejection
  while a pen is active; two-finger pan/pinch-zoom.
- 12 procedural, tileable papers (including watercolor cold/rough press, canvas, kraft, charcoal
  black, slate, dot grid, lined, graph) that shape dry-media tooth and render offline.
- 9 curated palettes, custom color picker, recent colors and a subtractive RYB **Mix well**.
- Per-instrument controls, built-in presets and user-saved presets.
- Layers: add, rename, visibility, lock, reorder, duplicate, merge down, clear, delete, opacity and
  6 blend modes; thumbnails.
- Tools: rectangular/lasso selection with cut/copy/paste, flip, scale, rotate and move; bucket
  fill (contiguous or global, tolerance, auto-tuck under line art); shapes (line, rectangle,
  ellipse, polygon with optional fill); smudge finger blender; ruler and oval stencil guides with
  stroke snapping; radial/vertical/horizontal symmetry; eyedropper.
- Undo/redo with bounded history across pixel and structural edits.
- **Open `.doodle` artwork format v1** (ZIP with JSON manifest + layer PNGs + preview) with
  documented specification, PNG/transparent PNG export, library archive export/import, image and
  SVG import.
- **8 original coloring sheets** (Mandala Bloom, Botanical Sprig, Garden Butterflies, Stargazer,
  Cozy Teacup, Mountain Lake, Geo Garden, Koi Pond) with locked line art and a ready color layer.
- **3 starter artwork pages** generated with the engine (Watercolor Horizon, Ink Botanical,
  Pencil Study).
- Local-first storage in IndexedDB with debounced autosave, a recovery journal, sketchbooks,
  and safe corruption handling.
- Installable **offline PWA**: web app manifest, generated icon set (any + maskable), hand-written
  service worker with build-time precache manifest, update notice, deferred install prompt, offline
  indicator, and strict CSP/security headers.
- Responsive editor for phone, tablet and desktop with accessible sheets/dialogs, keyboard
  shortcuts, help dialog, light/dark themes and reduced-motion support.
- Complete repository: documentation (`docs/`), platform integration scaffolding (`platforms/`),
  CI workflow, 152 unit/component tests and 24 Playwright end-to-end tests.

### Known limitations

- Pressure and tilt require a pen/stylus-capable device; mouse input uses a fixed mid pressure.
- Cross-tab simultaneous editing of the same page is not coordinated (last autosave wins).
- Highlighter overlapping the same color saturates at a translucent cap by design; layering
  different colors multiplies as expected.
- The library is per-browser/per-device; moving work between devices uses export/import.
- Native desktop and mobile applications are scaffolded and documented but not built in 0.1.0.

[0.1.0]: https://github.com/sparshsam/opendoodle/releases/tag/v0.1.0
