# Architecture

OpenDoodle is a static, local-first Progressive Web App. It has no server logic and no backend
calls. Everything is composed of two halves: a **platform-independent engine** and a **web UI
adapter** that mounts the engine in React and Canvas 2D.

```
┌─────────────────────────────────────────────────────────────────────────┐
│  src/ui — web adapter (React 19 + Vite 8)                                │
│  Desk · Editor · Coloring sheets · static pages                          │
│  EditorController ⇄ useSyncExternalStore ⇄ React chrome                  │
│  CanvasStage → CanvasRenderer (tiles, paper, overlays)                    │
│  browserImageCodec · PWA controller · theme-boot · router                │
└───────────────▲─────────────────────────────────────────▲───────────────┘
                │ pure calls                               │
┌───────────────┴─────────────────────────────────────────┴───────────────┐
│  src/engine — zero-dependency TypeScript core (no DOM, no React)          │
│                                                                          │
│  content/      papers (procedural textures) · palettes · presets · sheets │
│  instruments/  registry · 22 definitions · stroke pipeline · 6 families   │
│  tools/        fill · shapes · smudge · selection/transform · guides       │
│  document/     Document · Layer · HistoryManager · DocumentController     │
│  surface/      Tile (256²) · TileLayer · blend modes                       │
│  format/       PNG codec · ZIP codec · .doodle v1 · archive export/import │
│  storage/      StorageDriver · IndexedDbDriver · MemoryDriver · Repository │
│                AutosaveScheduler                                          │
│  core/         color (RGB/HSV/OKLab/RYB) · geometry · rng/noise · emitter │
│  platform/     ports.ts — contract for native wrappers                    │
└───────────────────────────────────────────────────────────────────────────┘
```

## Rendering model

- Every raster layer is a **sparse map of 256×256 RGBA tiles** (`TileLayer`). Fixed pages clamp
  tiles to the document; infinite pages allocate tiles lazily up to a large safety bound.
- All pixel blending is **pure typed-array maths** in `surface/pixels.ts` (straight alpha, W3C
  source-over + separable blend modes: multiply, screen, overlay, darken, lighten, erase).
- Instruments rasterise dabs into tiles directly (`instruments/raster.ts` `forEachPixel`), calling
  the active transaction's `touch(tx, ty)` first so undo can snapshot the tile before mutation.
- `CanvasRenderer` is the only display layer: it draws the paper pattern (procedural 512² tile)
  and each visible layer's tile surfaces under a pan/zoom transform, then draws screen-space
  overlays (guides, symmetry axes, selection marquee, floating transform handles, shape preview,
  ruler/stencil preview, brush cursor ring). Tile pixel buffers sync to display canvases lazily
  when `Tile.version` changes.

## Document model & history

`DoodleDocument` (format v1): id/title/timestamps, canvas (`fixed` 1600×1200 or `infinite`),
paper id, ordered layers, active layer, symmetry, guides, palette id, recent colors, sketchbook
id. Layers hold metadata + a `TileLayer` at runtime.

`DocumentController` is the single mutation gateway:

- **Transactions** capture touched tiles *before* mutation plus structural undo/redo closures.
  `commit()` diffs before/after per tile and pushes one `HistoryEntry` (label, byte estimate,
  undo/redo). No-op transactions leave no history entry; `cancel()` restores tiles.
- History is bounded by 100 entries / 96 MB. Pixel patches store full 256² tile snapshots for
  simplicity and reliability (exact restoration, including merges and layer deletes).
- Undo/redo replays patches and structural closures in order; the controller emits `change` events
  (`pixels | layers | paper | symmetry | guides | document | history`) that drive UI snapshots,
  autosave dirtying and canvas invalidation.

## Stroke pipeline

`StrokeSession` (`instruments/stroke.ts`) receives `InputPoint`s (x, y, pressure 0–1, tilt, pointer
type, timestamp). It smooths position/pressure/tilt/speed, interpolates dabs along the path at the
renderer's spacing, applies symmetry transforms around the page centre, and feeds a family
renderer (`createRendererFor`). Family renderers are pure pixel algorithms:

| Family | Core simulation |
|---|---|
| Dry (`dry.ts`) | Paper-tooth coverage (`grainAt`), pressure load vs tooth (contrast per tool), tip hardness, tilt ellipse broadening, dusty scatter/jitter, per-pixel color variation |
| Ink (`ink.ts`) | Hard-edged round dabs; pressure-driven width curve per nib; flow/velocity density; start bead; end pooling; tapered entry/tail flick for brush/fountain/sketch pens; pressure-independent fineliner |
| Marker (`marker.ts`) | Chisel ellipse (fixed nib angle), direction-relative width, multiply blend, streak modulation, `maxBuild` alpha cap for translucent highlighters |
| Wet (`wet.ts`) | Watercolor: soft glazes with granulation, per-stroke wash mask, deterministic drying pass (interior bleed + edge darkening/boundary rim). Acrylic: opaque streaks + fast lock. Oil: dirty-brush pickup (probes untouched paint ahead of the dab), impasto relief lighting, bristle bands |
| Spray (`spray.ts`) | Gaussian atomised dabs with spread-controlled falloff, speckle overspray, low alpha build-up |
| Eraser (`eraser.ts`) | Hard: crisp removal with slight grain; Soft: gradient lift with tooth; Kneaded: gentle lift + neighbor color smearing |

Instrument definitions live in `catalogue.ts` (controls, defaults, presets, params). New supplies
are added by definition (optional new family via `registerInstrument`) without touching the stroke
pipeline — see `Instruments.md`.

## Tools

- **Fill** (`tools/fill.ts`): scanline contiguous / global flood fill over a source sampler
  (composite or layer), tolerance in RGB+alpha, 1px expand so color tucks under anti-aliased line
  art. For coloring pages the paint layer sits *below* locked line art, so filling samples the
  composite and fills beneath the lines.
- **Shapes** (`tools/shapes.ts`): line/rect/ellipse/polygon; outline rendered through the current
  instrument's stroke pipeline, optional flat fill.
- **Smudge** (`tools/smudge.ts`): carries colour under the brush and mixes into neighbouring pixels
  with quadratic falloff.
- **Selection** (`tools/selection.ts`): rect/lasso masks; floating buffer with bilinear-sampled
  stamping supporting translate, uniform scale, rotate, flip and paste.
- **Guides** (`tools/guides.ts`): ruler segments and ellipse stencils; stroke points snap within
  16 screen px via closest-point projection.
- **Eyedopper** (`tools/eyedropper.ts`): samples the visible composite.

## Format & storage

- `.doodle` v1: ZIP (`mimetype`, `manifest.json`, `layers/<id>.png`, `preview.png`) — see
  `Artwork-Format.md`. PNG and ZIP are implemented in pure TypeScript using `CompressionStream` /
  `DecompressionStream`, so the exact same code runs in browsers and Node tests. The browser
  adapter swaps in a Canvas-backed `ImageCodec` for speed.
- Library archive: `export-opendoodle-YYYY-MM-DD/{data.json, assets/<id>.doodle, EXPORT.md}` ZIP.
- IndexedDB database `opendoodle` (v1): `documents` (record with archive bytes + thumb + metadata),
  `sketchbooks`, `settings`, `recovery` (single journal record). `ArtworkRepository` adds logic for
  saving (serialises `.doodle`, mirrors recovery), loading (parses + validates), moving, deleting,
  presets/settings, imports (validates everything before writing) and exports.
- **Autosave**: `AutosaveScheduler` debounces 1.2 s after changes, forces a save at most every 8 s
  during continuous work, serialises saves, pauses while a floating selection or stroke is active,
  and flushes on `pagehide`/`visibilitychange`. Failures surface as a "Save failed" status and are
  retried on the next change; quota errors become a friendly message.
- **Recovery**: each save writes the archive to the recovery journal with the same timestamp. On
  open, a recovery record strictly newer than the stored document (or for a missing document) is
  loaded and announced with a dismissible notice. A damaged journal is discarded silently.

## PWA & security

- Service worker template in `src/sw/service-worker.js`, emitted to `dist/sw.js` by a Vite build
  plugin with a content-hash version and the full precache list (everything in `dist` except
  `sw.js`, maps and `/starters/`). Install precaches the shell; activate deletes old
  `opendoodle-*` caches and claims clients; navigations serve the cached `/index.html`; same-origin
  GETs are cache-first with runtime caching; cross-origin requests are untouched.
- Update flow: new worker activates (`skipWaiting`), returning clients see `controllerchange` and
  show a non-blocking reload banner. Install prompt is deferred (`beforeinstallprompt`), shown only
  from the second visit on the desk (never inside the editor), hidden once installed.
- CSP and security headers are configured in both `vercel.json` (production) and
  `vite.config.ts` preview headers (local E2E) — strict self-only script policy, no inline scripts
  (theme boot is an external file), no eval, no third-party origins.
- Fonts (Inter, Fraunces, Geist Mono variable `woff2`) are self-hosted from fontsource packages and
  precached.

## UI shell

- History-API router with lazy route chunks (`DeskPage`, `EditorPage`, `ColoringSheetsPage`,
  static pages) so the desk route stays within the 150 KB gzip budget and the heavy engine loads
  only on `/draw/:id`.
- `EditorController` owns viewport math, tool state, the pointer-gesture state machine (draw,
  smudge, shape, select/transform, guide placement, pan, pinch zoom, palm rejection), selection
  clipboard, presets and autosave wiring. React reads an immutable `UiSnapshot` through
  `useSyncExternalStore`; pointer moves never re-render React.
- Sheets/dialogs manage focus trapping and focus restoration; mobile panels become bottom sheets.

## Performance profile (production build)

- Desk route JS: ~99 KB gzip (React runtime + shell + desk); Editor route JS: ~40 KB gzip extra;
  CSS ~11 KB gzip; fonts ~110 KB woff2 for Latin. Budget gate: `scripts/check-bundle.mjs`.
- Startup: static HTML + self-hosted fonts; no blocking third-party requests; SW gives instant warm
  starts. Pixel work is plain typed arrays; tile uploads are incremental and viewport-culled.
- Memory: sparse tiles; history bounded; renderer tile-surface cache pruned.

## Known gaps / deliberate limits

- No cross-tab editing coordination (document-level last-writer-wins).
- No document resize/crop tool; new pages are 1600×1200 fixed or effectively-bounded infinite.
- PDF/SVG export not implemented (PNG, transparent PNG, `.doodle`, archive cover the brief).
- Starter pages (`/starters/`) are excluded from the service-worker precache and runtime-cached on
  first fetch — they are unavailable offline until opened once online.
- Native wrappers are documented scaffolding only (see `Platforms.md`).
- English-only UI; localization is not implemented yet.
