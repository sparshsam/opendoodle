# OpenDoodle v0.1.0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (execution approved inline by the user; no phase gates).

**Goal:** Ship OpenDoodle 0.1.0 — a complete, polished, offline-capable digital stationery PWA with 22 genuinely distinct instruments, full editor, sketchbooks, open `.doodle` format and live deployment at doodle.kovina.org.

**Architecture:** Vite + React + TypeScript SPA. A zero-dependency, DOM-free TypeScript engine (tile raster layers, pixel-buffer material families, history patches, pure-TS PNG/ZIP) under `src/engine/`; React UI in `src/ui/` is the web adapter; storage via IndexedDB driver; hand-written service worker with build-injected precache manifest.

**Tech Stack:** Vite, React 19, TypeScript 5, Vitest, Testing Library, Playwright, ESLint/Prettier, self-hosted Inter/Fraunces/Geist Mono; zero runtime dependencies besides React/fonts.

**Spec:** `docs/superpowers/specs/2026-12-28-opendoodle-design.md`

## Global Constraints

- Initial JS ≤150 KB gzipped mobile / ≤200 KB desktop; route-level code splitting; Lighthouse ≥95 target.
- Zero third-party requests; no telemetry/accounts/backend; self-hosted fonts.
- WCAG 2.2 AA; 44px targets; reduced motion; landmarks; skip link; contrast tested.
- Design: dark default `#000000`, accent `#CC4B2A`, pills only, no cards/borders/gradients, spacing scale 16/32/56/120/180/240, single-column mobile, six type sizes, Fraunces/Inter/Geist Mono.
- Kovina repo layout, required root files, AGPL-3.0, canonical `assets/app-icon/icon-source.png` 1024², `scripts/generate-icons.js`, CI workflow.
- `.doodle` format v1 = ZIP (manifest.json + layers/*.png + preview.png), documented.
- All artwork local (IndexedDB), autosave + recovery, export/import, no data loss.
- No placeholders, dead controls or unfinished screens.

## Review Focus (untested failure modes pinned in tasks)

1. Zero-size / single-point strokes and pointercancel mid-stroke must not corrupt history or leave stuck state (Task 5/11).
2. Undo across mixed structural + pixel ops (layer add then stroke) must restore exact pixels and layer order (Task 4).
3. Corrupt/unknown-version/truncated `.doodle` or archive imports must fail gracefully with a clear message, never crash or partially overwrite (Task 6).
4. IndexedDB quota/write failure or tab close mid-autosave must keep last-known-good artwork and recovery journal readable (Task 6).
5. Mobile/touch: palm rejection while pen active, pointercancel, pinch-zoom/pan and 375px layout with no page scroll/overflow (Task 11/12).

---

### Task 1: Scaffold + tooling + tokens

**Files:** `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.js`, `.prettierrc`, `.gitignore`, `index.html`, `src/main.tsx`, `src/ui/styles/tokens.css`, `src/ui/styles/base.css`, `tests/unit/smoke.test.ts`.

**Produces:** working `npm run dev|build|test|typecheck|lint`; Vite config with `manualChunks` (react vendor, engine), build target `es2022`; Vitest node + jsdom environments; tokens matching spec §5.

- [ ] Write smoke test asserting accent `#CC4B2A` contrast ≥4.5 vs white and black (WCAG luminance fn); run fail; implement token files + color util; pass; commit.

### Task 2: Engine core (color, rng, noise, geometry, emitter)

**Files:** `src/engine/core/{color,geometry,rng,noise,emitter,ids,clamp}.ts`; `tests/unit/core.test.ts`.

**Produces:** `hexToRgb/rgbToHex/withAlpha`, `contrastRatio(a,b)`, `mixPigment(a,b,t)` (subtractive-ish OKLab mix), `hsvToRgb/rgbToHsv/oklab`, `mulberry32(seed)`, `hash2`, `smoothstep`, `valueNoise2D`, `fbm`, `Emitter<T>`, `uid()`, `clamp/lerp`.
Tests: round-trips, contrast values, deterministic RNG/noise, pigment mix biases toward darker/desaturated, emitter.

### Task 3: Tile surface + blend ops + papers

**Files:** `src/engine/surface/{tile,tile-layer,pixels,region}.ts`, `src/engine/content/papers.ts`, `src/engine/content/paper-texture.ts`; `tests/unit/surface.test.ts`.

**Produces:** `Tile(size, data?)`, `TileLayer(width,height,infinite?)` with `getTile(tx,ty,create)`, `forEachTileInRect(rect, fn)`, `pixelAt/setPixel`, `dab(rect, fn)`; `blendPixel(dst, src, mode)` modes normal/multiply/screen/overlay/darken/lighten/erase; papers list (12) with `tooth(x,y)` sampled from deterministic 512² noise tile and `renderPattern(ctx)`; tests for blend math, tile bounds, infinite tile allocation, paper determinism.

### Task 4: Document + layers + history

**Files:** `src/engine/document/{document,history,controller}.ts`; `tests/unit/document.test.ts`.

**Produces:** `createDocument(opts)`, `HistoryManager` (begin/commit/undo/redo, memory bound, tile patches + structural commands), `DocumentController` (layer CRUD/reorder/lock/opacity/blend/duplicate/merge, clear, paper, symmetry, guides, applyTilePatch, `onChange` events, `activeLayer`).
Tests: pixel patch undo/redo exact equality, mixed structural+pixel sequence, layer reorder merge, history bound eviction, no-op/single-point transactions.

### Task 5: Instrument engine — 6 families, 22 instruments, stroke pipeline

**Files:** `src/engine/instruments/{types,registry,dynamics,stroke,dry,ink,marker,wet,spray,eraser,catalogue,index}.ts`; `tests/unit/instruments.test.ts`.

**Produces:** `STATIONERY: InstrumentDefinition[]` (22 listed in spec §4.5) registered by id; `InstrumentRegistry`; `StrokeSession.create({doc, layerId, instrument, settings, color, paper, symmetry, now})` with `.addPoint(InputPoint)`, `.end()`, `.cancel()` returning touched tile patches; controls metadata; built-in presets; `renderStrokeToLayer` test helper on headless `TileLayer`.

Tests: each instrument produces marks; distinctness matrix — dry grain variance > ink edge hardness assumptions, ink hardness high, highlighter overlap darkens, watercolor soft edge/darker rim, oil pickup mixes toward dest, airbrush radial falloff monotonic & soft, eraser reduces alpha, charcoal smudge > fineliner smudge; zero-size and cancel safe; pressure changes width for brush pen but not fineliner; symmetry mirrors output; determinism (same seed → identical buffer).

### Task 6: Tools + format + storage + content

**Files:** `src/engine/tools/{fill,shapes,smudge,selection,transform,guides,eyedropper}.ts`, `src/engine/format/{png,zip,doodle,archive}.ts`, `src/engine/storage/{driver,indexeddb,memory,repository,autosave}.ts`, `src/engine/content/{palettes,coloring-sheets,presets}.ts`, `src/engine/content/sheet-art.ts`; `tests/unit/{tools,format,storage,content}.test.ts`.

**Produces:** flood fill (contiguous/global, tolerance, sample source), shape rasterisation, smudge tool, screen-space-free selection mask + affine transform, guide projection (line/circle/ellipse); `encodePng/decodePng`; `zipWrite/zipRead`; `serializeDoodle/parseDoodle` (version check, clear errors); `exportFlattenedPng`, `exportSketchbookArchive/importArchive`; `StorageDriver`, `MemoryDriver`, `IndexedDbDriver`, `ArtworkRepository` (list/save/load/delete/sketchbooks/settings/recovery/migrations), `AutosaveScheduler`; 3 palettes minimum (≥8 total), 8 coloring sheets SVG, user preset schema.
Tests: PNG round-trip, ZIP store/deflate round-trip, `.doodle` round-trip fidelity + corrupt/unknown version rejection, fill boundary/tolerance/under-line, transform math, storage CRUD + quota error propagation + recovery, content validity (unique ids, valid hex/SVG).

### Task 7: UI shell + Desk + static pages

**Files:** `src/ui/app/{router,theme,pwa,App}.tsx`, `src/ui/pages/{DeskPage,ColoringSheetsPage,AboutPage,PrivacyPage,TermsPage,NotFoundPage}.tsx`, `src/ui/components/{Header,Footer,Sheet,Dialog,Toast,Banner,PaperThumb,Wordmark}.tsx`, `src/ui/state/{library,settings}.ts`, `src/ui/styles/components.css`, `public/manifest.webmanifest`, icons, `index.html` metadata; `tests/component/desk.test.tsx`.

**Produces:** History-API router (`navigate`, `useRoute`), theme toggle with persisted dark default + FOUC-free boot script, library store (sketchbooks/documents CRUD, import/export), Desk with first-run hero, recent pages, sketchbooks, sheets + starters; required pages + metadata/JSON-LD; accessible Sheet/Dialog.
Tests: routes render, first-run CTA creates doc, library persists via MemoryDriver, theme persist, manifest JSON validity, required landmarks/skip link.

### Task 8: Editor canvas + instrument UI

**Files:** `src/ui/pages/EditorPage.tsx`, `src/ui/components/{CanvasStage,ToolsRail,TopBar,PencilCase,InstrumentSheet,ColorPanel,SizePopover,PaperSheet,LayersPanel,MoreMenu,HelpDialog,SelectionOverlay,GuideOverlay,SymmetryOverlay,ShapePreview,AutosaveStatus}.tsx`, `src/ui/editor/{editor-store,input,viewport}.ts`, `src/ui/icons/*.tsx`; `tests/component/editor.test.tsx`, `tests/unit/viewport-input.test.ts`.

**Produces:** viewport transform (fit/zoom/pan/pinch/wheel/DPR), pointer input (coalesced, pressure/tilt, palm rejection, pointercancel), editor store binding engine controller, all panels/overlays, keyboard shortcuts, responsive layouts, autosave/recovery wiring, empty hint fading on first mark.
Tests: coordinate transforms, zoom clamp, input pressure mapping/palm rejection, instrument selection updates controls, layers add/toggle/opacity via UI, color applies, keyboard undo/redo, sheets/panels accessible names.

### Task 9: PWA + service worker + offline/update/install

**Files:** `src/sw/service-worker.js` (template), `vite.config.ts` SW emit plugin, `src/ui/app/pwa.ts`, `public/robots.txt`, `public/sitemap.xml`, `vercel.json`; `tests/unit/sw.test.ts` (manifest list logic).

**Produces:** precache manifest injection, versioned cache cleanup, navigation fallback, skipWaiting+update banner, install prompt capture (2nd+ session, Desk only), offline indicator, CSP/security headers in `vercel.json`.
Tests: manifest injection produces unique hashed list; headers/rewrites JSON valid; versions differ per build.

### Task 10: Content art — icon, branding, coloring sheets, starter artwork

**Files:** `assets/app-icon/icon-source.png`, `scripts/generate-icons.js`, `public/icons/*`, `public/sheets/*.svg`, `public/starters/*.doodle`, `scripts/generate-starters.mjs`, `assets/branding/**`, `assets/screenshots/**`, `assets/hero/**`; `tests/unit/content-assets.test.ts`.

**Produces:** loop-scribble cinnabar icon + all generated sizes/favicons; 8 original SVG sheets; 3 generated starter `.doodle` files (validated by parseDoodle); screenshots captured in Task 11.
Tests: every required icon exists with valid PNG dims; sheets valid SVG + rasterizable content bounds; starters parse and have non-empty layers.

### Task 11: E2E + cross-device QA + performance inspection

**Files:** `tests/e2e/{drawing,editor-panels,persistence,import-export,pwa-responsive}.spec.ts`, `playwright.config.ts`.

**Produces:** Playwright run: draw/undo/redo, instruments switch, fill/shape/select/smudge/eraser, layers, paper, reload persistence, export/import round-trip, coloring fill, offline reload, manifest/SW, viewports 375/390/430/768/1024/1280/1440/1920 screenshot audit (no horizontal overflow), Lighthouse via chrome-devtools MCP on preview; captures assets/screenshots + hero.
Fix all release-blocking defects found.

### Task 12: Docs, root files, CI, release polish

**Files:** root `README.md` (showroom), `CHANGELOG.md`, `LICENSE` (AGPL-3.0), `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `SUPPORT.md`, `PRIVACY.md`, `CLAUDE.md`, `AGENTS.md`; `docs/{Architecture,Development,Deployment,Design,Artwork-Format,Instruments,Platforms,Decisions}.md`, `docs/testing/Strategy.md`; `platforms/{windows,macos,linux,ios,android}/README.md`; `scripts/{build,test,lint,ci}.sh`; `.github/workflows/ci.yml`, `.github/ISSUE_TEMPLATE/*`, `PULL_REQUEST_TEMPLATE.md`; `vercel.json`.
Verification: `npm run check` (lint+typecheck+test+build), bundle size check, docs links valid, decision log complete.

### Task 13: Deploy + live verification

**Steps:** commit, create `sparshsam/opendoodle` public repo, push `main`; create Vercel project (Git-connected), production deploy; add `doodle.kovina.org` domain + Cloudflare CNAME (zone `9bb7363fbddb97ee545828c205b7dd9c`); verify production URL, custom domain, HTTPS, headers, manifest/SW, assets; run final five-star inspection checklist; report.

---

## Self-review notes

- Spec coverage: every section maps to tasks 1–13 (design tokens → 1/7/8, instruments → 5, format/storage → 6, content → 10, PWA → 9, QA → 11, docs → 12, deploy → 13).
- Interface names unified: `InstrumentDefinition`, `StrokeSession`, `TileLayer`, `DocumentController`, `HistoryManager`, `ArtworkRepository`, `StorageDriver`, `serializeDoodle/parseDoodle`, `zipWrite/zipRead`, `encodePng/decodePng`.
- Review-focus failure modes: pinned in tasks 4 (mixed undo), 5 (zero-size/cancel), 6 (corrupt import, storage failure), 8/11 (touch/palm/viewports).
