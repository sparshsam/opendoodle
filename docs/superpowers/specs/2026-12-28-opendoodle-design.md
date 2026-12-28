# OpenDoodle — Product & Architecture Design

> Version 0.1.0 design — 2026-12-28
> Kovina ecosystem · Web-First Application (Archetype A) · AGPL-3.0
> Status: Approved for execution (Option A — full stationery catalogue via material families)

---

## 1. Intent

OpenDoodle is a free, open-source, privacy-first, local-first digital stationery studio for
drawing, doodling, sketching, painting and coloring. It should feel like owning an unlimited
collection of real art supplies — an open pencil case, a stack of paper, a clean desk — without
subscriptions, accounts, restrictions or distractions.

It is the first Kovina **Web-First Application** built on a platform-independent engine: the web
application and installable offline PWA ship first, and the engine, document model, artwork format
and storage contracts are designed so native wrappers for Windows, macOS, Linux, iOS, iPadOS and
Android can be added later without touching the core.

### Why

Most creative software rents access to your own work: subscriptions, cloud accounts, locked
formats, crowded pro toolbars designed for industries rather than for the joy of making a mark.
OpenDoodle exists so that anyone — a child coloring a page, a commuter doodling, an illustrator
sketching — can open a blank page instantly, on any device, offline, forever, and keep everything
they make in an open format they own.

### Goals

- Instant creative entry: open the app → a paper-like canvas → make a mark. No signup, no setup,
  no tutorial.
- A stationery catalogue where every instrument has genuinely distinct material behaviour.
- Tactile, calming, editorial craft throughout — canvas first, progressive disclosure, no clutter.
- Local-first data integrity: artwork survives reloads, offline sessions, crashes and updates.
- Versioned, portable, openly documented `.doodle` artwork format; full export/import.
- Installable offline PWA within Kovina performance, accessibility and PWA standards.
- An extensible instrument engine: new supplies are added by registration, not by editing core.
- Clean, tested, maintainable code with a complete repository and documentation.

### Non-goals (v0.1.0)

- Cloud sync, accounts, collaboration or multi-user features.
- AI generation, filters marketplace, plugin store, animation timelines.
- Native app builds (only documented scaffolding and integration paths).
- Third-party integrations, telemetry, analytics or crash reporting.

### Anti-goals (failure even if technically functional)

- A demo canvas with one brush wearing twenty names.
- A dense desktop-publishing toolbar or dashboard.
- Data loss on reload/crash; hidden network calls; tracking.
- Any locked-in proprietary format or dead/placeholder control.

---

## 2. Constraints from Kovina standards

Standards version v1.2.0 (`sparshsam/kovina`, `standards/`). Binding constraints:

| Area | Constraint |
|---|---|
| Archetype | A — Web-First Application; PWA required |
| Hosting | Static-first on Vercel; domain `doodle.kovina.org`; HTTPS; CSP header |
| JS budget | ≤150 KB gzipped initial JS on mobile, ≤200 KB desktop; route-level code splitting |
| Web Vitals | FCP <1.5s / LCP <2.0s / TBT <100ms / CLS <0.05; Lighthouse ≥95 |
| Runtime | 16 ms frame budget; input feedback <100ms; memory ≤100MB typical |
| PWA | standalone manifest, 192/512 + maskable icons, SW precache + offline shell, install prompt after first visit, non-modal update banner, cache cleanup |
| Data | local-first; export in open formats; schema versioning + migrations; cache separate from user data |
| Privacy | no telemetry, no ads, no accounts, permission minimization, no third-party requests |
| Accessibility | WCAG 2.2 AA; keyboard, focus, contrast, 44px targets, reduced motion, landmarks, skip link |
| Design | DESIGN_PLAYBOOK + PRODUCT_ARCHITECTURE_PLAYBOOK: one accent, dark default, no cards/borders/gradients, pills, spacing scale 16/32/56/120/180/240, 12/8/4 grid, mobile single column, six type sizes |
| Repo | required root files, assets/docs/scripts/tests, CI workflow, icon pipeline from 1024 source |
| Release | SemVer; lifecycle Experimental `0.1.0`; CHANGELOG |

---

## 3. Approaches considered

### A. Vite + React + TypeScript SPA with a custom tile raster engine + Canvas 2D compositor (chosen)

- Zero-dependency TypeScript engine using pure pixel-buffer simulation on 256×256 tiles; Canvas 2D
  is only the display surface (draws tiles/paper under a view transform).
- Pros: deterministic and unit-testable in Node (no DOM needed for core), full control over
  authentic media behaviour, tiny dependency footprint, engine portable to native wrappers via a
  thin surface adapter, meets JS budgets, matches OpenResume's Kovina Vite pattern.
- Cons: we own the simulation code; must be careful with performance and tile lifecycle.

### B. Next.js + React with a WebGL/WebGPU shader engine

- Powerful wet-media shaders, but heavyweight initial JS/SSR layer irrelevant to an offline
  canvas app, high implementation risk, GPU readback complexity for fill/selection/undo/smudge,
  harder deterministic tests and portability. Rejected.

### C. Wrap an existing drawing library (e.g., perfect-freehand, Fabric, PixiJS)

- Fast start but constraints and bundle weight fight bespoke material families; "genuinely
  distinct instruments" and an extensible stationery engine require deep control of dab math,
  grain, wet blending and undo. Rejected; small focused helpers (none required) might be used.

**Decision:** Approach A. Dependencies limited to React/ReactDOM, build & test tooling, and
self-hosted font packages. No runtime dependency for canvas, storage, ZIP, PNG or state.

---

## 4. Architecture

### 4.1 Layers

```
src/
  engine/            # Platform-independent — no React, no DOM assumptions
    core/            # geometry, color, RNG, noise, emitter, ids
    surface/         # Tile, TileLayer, pixel blend ops, transforms, flatten
    instruments/     # registry + material families (dry, ink, marker, wet, spray, eraser)
    tools/           # fill, shapes, smudge, selection, transform, ruler/stencil, symmetry, eyedropper
    document/        # Document, Layer, History (undo/redo), DocumentController
    format/          # PNG codec, ZIP, .doodle read/write, sketchbook archive
    storage/         # StorageDriver interface, IndexedDB driver, repository, migrations
    content/         # papers, palettes, coloring sheets, starter artwork, presets
    platform/        # ports: SurfaceFactory, ImageCodec, Clock; native integration contract
  ui/                # React application (Vite) — the web adapter over the engine
    app/             # bootstrap, router, theme, PWA lifecycle
    pages/           # Desk, Editor, ColoringSheets, About, Privacy, Terms, NotFound
    components/      # canvas stage, top bar, pencil case, panels, overlays, dialogs
    state/           # editor store, library store, settings
    styles/          # tokens + base + components CSS
    icons/           # custom OpenDoodle glyph set (inline SVG)
  sw/                # service worker template + build integration
  main.tsx
tests/               # unit (vitest, node), component (jsdom), e2e (playwright)
platforms/           # lightweight native scaffolding + integration docs
```

**Platform boundary:** `engine/platform/ports.ts` defines `SurfaceFactory` (creates canvas-like
pixel surfaces for display), `ImageCodec` (PNG encode/decode for format/storage), and `Clock`.
Web supplies DOM implementations; native wrappers supply equivalents (Tauri/Capacitor/WebView or
native tile renderers). The engine reads/writes only plain data (`Uint8ClampedArray`, JSON,
`Uint8Array`) so it runs unchanged in Node tests and future runtimes.

### 4.2 Surface model

- **Tile grid:** each raster layer is a sparse map of 256×256 tiles keyed `"tx,ty"`, each holding
  straight-alpha RGBA `Uint8ClampedArray`. Fixed-size documents clamp tiles to canvas bounds;
  infinite documents lazily allocate tiles (up to a large safety bound, e.g. ±16 tiles ≈
  ±4096px) so panning gives a boundless page without upfront memory.
- **Tile:** dirty tracking, lazy display surface (platform `SurfaceFactory`), `flush()` syncs
  pixels → surface via `putImageData`, `clone()` for undo patches.
- **Rendering:** `ViewportRenderer` composites paper background + visible layer tiles (with layer
  opacity and blend mode) onto the display canvas under `{scale, offsetX, offsetY}` using
  device-pixel-ratio-aware sizing. Only dirty tiles re-uploaded. Paper background drawn as a
  procedural pattern (pre-rendered 512×512 tileable canvas) + base color.
- **Pixel ops:** straight-alpha blend functions (normal, multiply, screen, overlay, erase, add),
  bilinear sampling for transforms, tile-region compositing utilities.

### 4.3 Document model

```
DoodleDocument {
  id, title, createdAt, updatedAt, formatVersion: 1
  canvas: { width, height, kind: 'fixed' | 'infinite' }
  paper: paperId
  layers: Layer[]           // bottom → top
  activeLayerId
  symmetry: { mode: 'off'|'vertical'|'horizontal'|'radial', segments }
  guides: Guide[]           // ruler/stencil guides (ruler, circle, ellipse)
  paletteId, recentColors[]
  thumb?: string            // small preview data URL (derived, not source)
}
Layer {
  id, name, visible, locked, opacity, blendMode
  tiles: Map<key, Tile>     // runtime only; serialized as PNG
  kind?: 'paint' | 'lineart'
}
```

Layer blend modes supported: normal, multiply, screen, overlay, darken, lighten, color-dodge? —
keep: normal, multiply, screen, overlay, darken, lighten.

### 4.4 History / undo

`HistoryManager` command stack with bounded memory (~64 MB / 60 entries). Pixel edits (strokes,
fill, shapes, smudge, eraser, transform apply) record **tile patches**: for each touched tile the
`before` and `after` pixel buffers. Structural edits (layer add/delete/reorder/props, paper,
symmetry, guides) record typed commands. All user-facing mutations go through `DocumentController`
transaction API; transactions can be grouped (stroke). Undo/redo restores exact pixels; history
never touches IndexedDB directly (autosave notifications follow `document` change events).

### 4.5 Instrument engine

**Extensibility contract:** `InstrumentDefinition` = `{id, name, family, glyph, description,
keywords, defaults, controls[], presets[], createRenderer(params, env)}`. `InstrumentRegistry`
holds definitions; families (`dry`, `ink`, `marker`, `wet`, `spray`, `eraser`) implement shared
raster behaviour parameterised per instrument. Adding an instrument = add definition/preset or a
new family module registered in `instruments/index.ts`; core/stroke pipeline untouched.

**Stroke pipeline:**
1. Pointer events normalized to `InputPoint {x, y, pressure, tiltX, tiltY, pointerType, t}`;
   coalesced events consumed; mouse pressure synthesized (0.5, velocity-modulated where the
   instrument wants it); touch pressure fallback to speed; palm rejection (while pen active,
   touches ignored); smoothing (exponential) + Catmull-Rom/linear interpolation; velocity and
   direction estimation.
2. `StrokeSession` applies symmetry transforms (mirror/radial) to points/directions, calls the
   renderer's `onStart/onDab/onEnd`. Renderers compute dab size/shape/alpha/color from pressure,
   tilt, speed, instrument controls, paper tooth noise and existing destination pixels.
3. Pure-pixel dab rasterisation per tile region using `blend functions`; **no DOM**. Deterministic
   seeded noise means tests reproduce exact output.
4. On end: post-process (dry/edge-darkening/impasto shading as applicable), commit tile patches
   to history, emit change.

**Catalogue (22 instruments, 6 families):**

| Family | Instruments | Distinct behaviour |
|---|---|---|
| Dry | Graphite Pencil, Mechanical Pencil, Colored Pencil, Charcoal, Pastel, Crayon, Chalk | Paper-tooth grain coverage, pressure build-up, soft/hard tips, tilt broadening, smudge affinity. Graphite: smooth build-up, tilt shading; Mechanical: thin crisp consistent; Colored Pencil: waxy translucent layering; Charcoal: deep soft dusty scatter; Pastel: rich velvety smudgeable; Crayon: waxy patchy high threshold bright; Chalk: powdery opaque dusty on dark |
| Ink | Ballpoint Pen, Gel Pen, Fountain Pen, Fineliner, Brush Pen, Sketch Pen | Crisp-edge ribbon/stamp lines. Ballpoint: fine viscous variable flow + start blob; Gel: smooth opaque consistent; Fountain: pressure width + wet flow/pooling, translucent build; Fineliner: constant width pressure-independent; Brush Pen: strong pressure taper; Sketch Pen: medium felt, slight taper |
| Marker | Marker, Highlighter | Chisel nib angle; direction-dependent width; multiply layering; Highlighter fluorescent, extra translucent/saturated cap |
| Wet Paint | Watercolor, Acrylic, Oil Paint | Watercolor: translucent glaze, granulation, soft edge + edge-darkening dry pass, wet mixing; Acrylic: opaque bristled streak coverage, fast lock; Oil: viscous pickup/mixing with underlying paint, impasto height-map lighting, bristle streaks |
| Airbrush | Airbrush | Atomised Gaussian spray, pressure→radius/flow, speckle overspray, smooth gradient build |
| Erasers | Soft Eraser, Hard Eraser | Soft: pressure-graded alpha lifting with grain, smudge edges (kneaded feel); Hard: crisp complete removal with paper tooth |

Shared environmental modulators: paper tooth texture, tilt, speed, pressure. Controls per
instrument: size, opacity, plus one signature control (e.g., grain/softness/wetness/flow/spread).
Built-in presets per instrument ("2B", "Wet wash", etc.) + user-saved presets (settings store).

**Tools (non-media):** Select (rect/lasso), Move/Transform (scale/rotate/flip, cut/copy/paste),
Bucket Fill (contiguous/global, tolerance, sample composite/active, under-line coloring for
coloring pages), Shapes (line, rectangle, ellipse, polygon with stroke using active instrument +
optional fill), Smudge (finger blender pulling/mixing pixels, grain-aware), Ruler (snap drawing
to movable/rotatable straight guide), Stencil (circle/ellipse snap guides), Symmetry (overlay +
modes), Eyedropper (sample composite to color).

### 4.6 Artwork format `.doodle` (v1)

ZIP archive, documented in `docs/Artwork-Format.md`:

```
mimetype                 -> "application/vnd.opendoodle.document" (stored, first)
manifest.json            -> { format: "opendoodle", formatVersion: 1, app, appVersion,
                              document: { id, title, timestamps, canvas, paper, layers metadata,
                              symmetry, guides, paletteId, recentColors } }
layers/<layerId>.png     -> RGBA PNG per layer (trimmed to content bounds optional; metadata bbox)
preview.png              -> flattened preview (for libraries)
```

- ZIP supports stored and deflate entries. Engine has a pure-TS ZIP reader/writer (no deps) and
  pure-TS PNG codec (CompressionStream-based) for Node/test; browser uses canvas codec for speed.
- Reader validates `format` + `formatVersion`, rejects unknown future versions gracefully with a
  clear message; migrations keyed by `formatVersion`.
- Also: **Export PNG** (flattened composite: with paper or transparent), **Export sketchbook
  archive** per Data Storage Standard (`export-opendoodle-YYYY-MM-DD/data.json + assets/*.doodle
  + EXPORT.md`), **Import** `.doodle`, sketchbook archive, PNG/JPEG/WebP/SVG images (as new
  document layer or coloring line art).

### 4.7 Storage, autosave, recovery

- **IndexedDB** database `opendoodle` (schema version 1): stores `documents` (id → metadata +
  archive blob + thumbnail), `sketchbooks` (id → title, timestamps), `settings` (key/value —
  preferences, user presets, install/visit counters), `recovery` (active editing journal).
- Storage driver abstraction (`StorageDriver`) with `IndexedDbDriver` (browser) and
  `MemoryDriver` (tests/Node). Repository layer handles validation, migrations, quota errors.
- **Autosave:** debounce ~1.2s after change + max-interval 12s during continuous drawing +
  flush on `visibilitychange`/`pagehide`. Serialize archive in a worker/async codec; atomic
  single-transaction replace; thumbnail refresh throttled.
- **Recovery:** while editing, a recovery journal is updated alongside autosave; on open, if a
  recovery record is newer than last save or app was closed mid-stroke, restore and show a
  subtle inline "Recovered your last session" notice with dismiss. Autosave status shown subtly
  (Saving… / Saved / Offline).
- Cache/service-worker storage is separate from IndexedDB user data (PWA standard).
- **Sketchbooks:** entities with title + cover; documents belong to a sketchbook (default "My
  Sketchbook"). Library supports create/rename/delete, moving pages, sorting by updated.

### 4.8 Content

- **Papers (12):** Pure White, Warm Cream (sketch), Cold Press (watercolor), Hot Press, Rough
  Watercolor, Canvas, Kraft, Charcoal Black, Slate, Dot Grid, Lined, Graph. Each defines base
  color, procedural texture pattern parameters, tooth strength (grain) and scale. Procedural
  (deterministic noise/pattern) so offline and weightless; paper is a document property.
- **Palettes (curated):** Graphite & Ink, Colored Pencil, Pastel Studio, Watercolor Pigments,
  Gouache & Acrylic, Oil Classics, Marker Set, Highlighter Fluorescent, Earth & Kraft, plus
  custom color picker + recent colors + "Mix well" subtractive mixing for wet media.
- **Coloring sheets (8 original, SVG line art):** e.g., Mandala Bloom, Botanical Sprig, Garden
  Butterflies, Stargazer, Cozy Teacup, Mountain Lake, Geo Garden, Koi Pond. Rendered to a locked
  line-art layer above an active Color layer.
- **Starter artwork (3):** generated samples (watercolor landscape, ink botanical, pencil
  study) shipped as `.doodle` files, openable as starting copies.
- **Presets:** built-in per instrument + user-saved.

---

## 5. Design system (OpenDoodle identity)

**Metaphor — "The Studio Desk":** the app is a quiet drawing desk: paper on the desk, an open
pencil case, a palette tray, a stack of sketchbooks. Verbs: Open a page, Draw, Erase, Paint,
Color, Paint (bucket), Save/Keep. No "Dashboard", "Welcome", "Get started".

**Brand colour — Cinnabar `#CC4B2A`** (pigment vermilion): warm, editorial, distinct from Kovina
green `#099019` and OpenProof blue `#0081CC`. Meets ≥4.5:1 with white text and on true black
(verified in tests). Error `#E5484D` dark / `#C62828` light.

**Typography:** Display/editorial — **Fraunces Variable** (soft editorial serif, 600–800) for
hero, headings, wordmark; UI/body — **Inter Variable** (400–800); Mono — **Geist Mono** for
numeric values, sizes, timestamps. Self-hosted (@fontsource variable woff2), `font-display:
swap`. Six type sizes: hero 64–96, section 40–48, subheading 28–32, body 18, support 16,
meta 12–14.

**Colour tokens (dark default):** bg `#000000`, surface `#0d0c0b`, surface-muted `#1a1816`,
text `#ffffff`, secondary `#a8a29c`, muted `#8f8983`, border `rgba(255,255,255,0.06)`, accent
`#CC4B2A`, accent-ink `#ffffff`, error. **Light mode** independently designed: bg `#fdfcfa`,
surface `#f5f2ed`, surface-muted `#ece7df`, text `#141210`, secondary `#4d4843`, muted `#76706a`,
border `rgba(0,0,0,0.06)`, accent same. Warm paper surfaces evoke stationery without breaking
the calm Kovina canvas.

**Spacing:** 16 / 32 / 56 / 120 / 180 / 240 px scale (editor chrome uses 4/8/16/24 sub-grid for
controls, docs state this exception); containers Reading 720 · Content 960 · Feature 1200 · Wide
1440 · Fluid; grid 12/8/4; mobile single column.

**Components (playbook-compliant):** all buttons pill-shaped; primary `accent` fill white text;
secondary `surface-muted`; ghost/text links; inputs borderless on muted surface with accent focus
ring; status plain uppercase text; no cards, no gradients, no boxed sections — paper thumbnails
sit on the canvas as content; panels are edge sheets/popovers with hairlines only.

**Icon:** 1024×1024 flat mark — a single continuous hand-drawn looping scribble (cream `#FFF7EC`)
on cinnabar `#CC4B2A`, legible down to 16 px; PWA 192/512 + maskable with safe zone; favicon
SVG/ICO/PNG; generated by `scripts/generate-icons.js` from `assets/app-icon/icon-source.png`.

**Screens & routes:**
- `/` **The Desk** — library: greeting/hero (first visit: "A blank page is waiting." + Open a
  fresh page pill + subtle craft copy); returning: recent pages, sketchbooks, coloring sheets,
  starter pages; import/export; install prompt (after first visit); plan-free calm.
- `/draw/:documentId` **The Editor** — canvas centre stage on a dark desk; sticky top bar
  (Desk, title, Undo/Redo, Layers, More); left tools rail (Select, Fill, Shape, Smudge, Ruler,
  Stencil, Symmetry, Eyedropper); bottom instrument dock (active instrument glyph/name, colour
  chip, size, Pencil Case button); Pencil Case bottom sheet with family shelves (tactile supply
  drawer); contextual instrument sheet (color palette + mix well + custom picker, size/opacity/
  signature control, presets); Layers sheet (thumbnails, visibility, opacity, blend, rename,
  reorder, add/duplicate/delete/merge, lock); Paper sheet (12 swatches); More menu (Export PNG,
  Save .doodle, Import, Paper, Help & shortcuts, About, install/update indicators). Keyboard:
  Ctrl/Cmd+Z/Shift+Z, B/E? tool shortcuts, `[`/`]` size, Space+drag pan, +/-/0 zoom, Esc close.
- `/sheets` **Coloring Sheets** — gallery of original sheets, open to color.
- `/about`, `/privacy`, `/terms`, 404 — Kovina-required pages.
- Responsive: desktop / tablet / mobile (editor panels become bottom sheets; tools rail stays
  reachable; canvas fills viewport). Touch targets ≥44px.

**Motion:** canvas-first; only opacity/transform transitions ≤200ms; reduced-motion respected;
no decorative animation; paper/bloom transitions are content.

**Accessibility:** semantic landmarks, skip link on content pages, visible focus rings, ARIA
labels/tooltips on all controls, keyboard operable panels/menus/dialogs (focus trap + restore),
`aria-live` for save status/update/offline, contrast verified (unit tests compute ratios),
canvas has accessible name/instructions, reduced motion, text scaling, 44px touch targets.

---

## 6. Platform scaffolding (native wrappers)

`platforms/` contains lightweight per-target notes/scaffolding (README + integration contract,
not builds): Windows/macOS/Linux (Tauri 2 or Electron webview wrapper), iOS/iPadOS/Android
(Capacitor wrapper + pointer/stylus notes). The engine is UI-agnostic and storage is behind
`StorageDriver`; web assets are static and installable. `docs/Platforms.md` documents the
contract (ports, file association, export bridge, pen events, lifecycle hooks).

---

## 7. Testing strategy

- **Unit (Vitest, node):** core color/contrast/mixing, noise determinism, tile/blend ops, history
  patches, every instrument family behaviour metrics (distinctness matrix: grain variance, edge
  hardness, opacity/coverage, overlap darkening, smudge transfer, airbrush falloff, eraser
  removal), symmetry, fill, shapes, selection/transform, document/layer ops, PNG + ZIP + `.doodle`
  round-trip, legacy/unknown version handling, storage repository with MemoryDriver, autosave
  scheduling, migrations, palette/paper/content validity.
- **Component (Vitest + Testing Library, jsdom):** router/pages, editor controls state wiring,
  accessible names, pencil case, color panel, layers, help dialog, theme toggle, offline/update
  banner; canvas mocked where needed.
- **E2E (Playwright, Chromium):** first run → open page → draw with mouse → undo/redo → save →
  reload persists → layers/paper/color/select/fill/shapes/smudge/eraser/ruler/symmetry sanity →
  export `.doodle` + PNG download → import round-trip → coloring sheet fill → offline reload
  (context offline) → PWA manifest/SW registration → responsive viewports (375, 390, 430, 768,
  1024, 1280, 1440, 1920) no horizontal overflow → screenshots for assets.
- **Build/CI:** typecheck, eslint, vitest, playwright, production build, bundle-size check, CI
  workflow on push/PR. Coverage target 80% core logic.

---

## 8. Repository layout

```
opendoodle/
├── assets/{app-icon,branding,screenshots,hero}/
├── docs/{Architecture,Development,Deployment,Design,Artwork-Format,Instruments,Platforms,Decisions}.md
│   └── superpowers/{specs,plans}/...
├── platforms/{windows,macos,linux,ios,android}/README.md
├── public/{icons,fonts,sheets,starters}/, manifest.webmanifest, robots.txt, sitemap.xml
├── scripts/{generate-icons.js,generate-starters.mjs,build.sh,test.sh,lint.sh,ci.sh}
├── src/{engine,ui,sw,main.tsx}
├── tests/{unit,component,e2e}
├── .github/workflows/ci.yml + templates
├── index.html, package.json, tsconfig.json, vite.config.ts, vitest.config.ts,
│   playwright.config.ts, eslint.config.js, vercel.json
└── README, LICENSE (AGPL-3.0), CHANGELOG, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, SUPPORT,
    PRIVACY, CLAUDE.md, AGENTS.md
```

Naming: `PascalCase.tsx` for React components, `kebab-case.ts` for engine modules, tests
`*.test.ts`, e2e `*.spec.ts`. Tests live under root `tests/` per standard; vitest configured to
collect there.

---

## 9. Phased roadmap

| Phase | Deliverable |
|---|---|
| 1 | Repo scaffold, tooling, design tokens, icon/source assets pipeline |
| 2 | Engine core: color/noise/geometry, tiles, blend ops, history, document controller |
| 3 | Instruments: 6 families, 22 instruments, stroke pipeline, symmetry, smudge; unit-behaviour tests |
| 4 | Tools: fill, shapes, selection/transform, rulers/stencils, eyedropper; papers, palettes |
| 5 | Format (.doodle, PNG, archive), storage/IndexedDB, autosave/recovery, migrations, content (sheets, starters) |
| 6 | UI: Desk, Editor, Pencil Case, panels, overlays, responsive, accessibility, theme, help |
| 7 | PWA (manifest, SW, install, update, offline), pages (About/Privacy/Terms/404), error states |
| 8 | Tests complete (unit/component/E2E), cross-viewport QA, perf/bundle/Lighthouse, fixes |
| 9 | Docs, assets/screenshots, built-in content polish, CI |
| 10 | GitHub repo, Vercel deploy, doodle.kovina.org DNS, live verification, final inspection |

Release: `0.1.0` (Experimental per Kovina lifecycle — complete and publicly usable).

---

## 10. Decision log (running)

| # | Date | Decision | Why |
|---|---|---|---|
| D1 | 2026-12-28 | Option A: full catalogue via 6 material families | User-approved; each instrument genuinely modeled |
| D2 | 2026-12-28 | Vite + React + TypeScript SPA PWA | Bundle budget, offline canvas app, Kovina precedent (OpenResume) |
| D3 | 2026-12-28 | Tile raster engine + Canvas 2D compositor, pure-pixel core | Deterministic tests, portability, control over media physics |
| D4 | 2026-12-28 | Zero runtime deps beyond React + fonts | Performance/dependency standards |
| D5 | 2026-12-28 | `.doodle` ZIP (manifest JSON + layer PNGs + preview) v1 | Open, portable, inspectable, documented |
| D6 | 2026-12-28 | Brand: Cinnabar `#CC4B2A`, Fraunces + Inter + Geist Mono, Studio Desk metaphor, loop-scribble icon | Distinct identity meeting playbook and contrast AA |
| D7 | 2026-12-28 | IndexedDB primary store + recovery journal, separate from SW cache | Local-first data integrity standard |
| D8 | 2026-12-28 | Hand-written service worker with build-injected precache manifest | No extra dep; full control of caching/update flow |
| D9 | 2026-12-28 | Pure-TS PNG/ZIP codecs via Compression Streams API | Same code browser + Node tests, zero deps |
| D10 | 2026-12-28 | Coloring sheets as original SVGs → locked line-art layer over active color layer | Fill tucks under AA line edges, clean coloring UX |

Additional decisions recorded during implementation in `docs/Decisions.md`.
