# OpenDoodle — Agent Operating Notes

> **Operational state, commands, deployment, DNS blocker, gotchas and next priorities live in
> `CLAUDE.md`** (read it first). This file covers product vision, Kovina principles, the
> five-star standard, design, architecture expectations and conventions. Deeper reference:
> `README.md`, `docs/Design.md`, `docs/Architecture.md`, `docs/Instruments.md`,
> `docs/Artwork-Format.md`, `docs/Platforms.md`, `docs/Decisions.md`, `docs/testing/Strategy.md`.

## Product vision

**OpenDoodle is a free, open-source, privacy-first, local-first digital stationery studio** — a
joyful, tactile place to draw, doodle, sketch, paint and color without complexity, restriction,
subscriptions or distraction. It should feel like owning an unlimited collection of real-world
art supplies: an open pencil case, a stack of paper, a clean desk.

- **Metaphor:** *The Studio Desk* — paper on the desk, an open pencil case, a palette tray, a
  stack of sketchbooks.
- **Promise:** open the app → make a mark. No signup, setup or tutorial. Everything stays on your
  device, works offline, and lives forever in an open format (`.doodle`).
- **Who it serves:** anyone — a child coloring, a commuter doodling, an illustrator sketching —
  on any device, without losing ownership of their work.
- **v0.1.0 is complete and publicly usable**, not a prototype or restricted demo: the whole
  stationery catalogue, sketchbooks, autosave + recovery, import/export, coloring sheets, starter
  artwork, offline PWA and documentation ship in this release (live deployment status & pending
  DNS record: see `CLAUDE.md`).

### What belongs / does not belong (Kovina Manifesto filter)

✅ Utilities, productivity, knowledge, creativity, evidence, local-first apps, infrastructure.
❌ Social media, advertising, infinite feeds, engagement platforms, gambling, growth hacking.
Every future feature must pass this filter: useful first, calm, fast, exportable,
privacy-respecting, long-lived, offline where practical, minimal dependencies,
human-understandable.

## Kovina principles applied to OpenDoodle

- **Own, understand, keep** — GPL-3.0-only; no accounts, telemetry, ads or paid dependencies; all
  artwork in the documented `.doodle` ZIP (plain JSON + PNG layers) with full export/import.
- **Local-first** — IndexedDB is the source of truth; no backend/fetch for user data; the PWA is
  fully functional offline; data export is a requirement, not a feature.
- **One primary problem** — making marks on paper well; scope stays focused, tools are calm and
  progressive, no dashboard patterns.
- **Design principles** — calm over clever, confidence over decoration, space over borders,
  typography over ornament, systems over trends.
- **Engineering principles** — boring, proven technology (Vite/React/TypeScript, Canvas 2D;
  zero-dependency engine); maintainability; open standards and portable formats; documentation and
  tests are part of shipping.
- **AI principles** — humans remain accountable for every release; AI-written code gets the same
  review/tests; institutional knowledge lives in documents (this repo's `docs/`, `CLAUDE.md`,
  `docs/Decisions.md`), not in model memory.
- **Naming/brand** — `OpenDoodle` (PascalCase, Open family; repo `opendoodle`); brand identity and
  colors per `BRAND_GUIDELINES.md`; app-specific identity in `docs/Design.md`.

## Five-star product management standard

Operate OpenDoodle like a five-star hotel — every department at the same standard of excellence,
craftsmanship and simplicity, not unnecessary complexity:

| Department | What it means here |
|---|---|
| **Architecture** | Durable, modular, maintainable. Platform-independent engine (`src/engine`, no DOM/React); web adapter (`src/ui`) is swappable; native wrapper contract in `src/engine/platform/ports.ts`. |
| **Interior design** | Beautiful, cohesive, distinctly OpenDoodle: Cinnabar `#CC4B2A`, Fraunces/Inter/Geist Mono, Studio Desk metaphor, paper-first canvas, calm chrome. |
| **Guest experience** | Immediate creative entry: first run → blank page → mark, no setup/tutorial; responsive mouse/touch/stylus; tactile supplies; progressive disclosure. |
| **Concierge** | Thoughtful guidance, accessibility, discoverability: help & shortcuts dialog, tooltips/aria labels, 44px touch targets, focus-trapped sheets, skip links, plain-language errors. |
| **Housekeeping** | Clean code, minimal dependencies (React + fonts only at runtime), tidy repo layout, no dead controls or placeholder copy, US English, docs current. |
| **Engineering** | Performance, reliability, data integrity: tile engine, bounded history, exact undo, deterministic noise, render only dirty tiles, autosave + recovery journal, versioned format with validation. |
| **Security** | Privacy-first, secure by design: no telemetry/accounts/third-party requests; strict self-only CSP; no inline scripts; untrusted imports validated and never executed; no secrets in repo. |
| **Quality assurance** | Comprehensive functional/visual/cross-viewport testing: 152 Vitest + 24 Playwright E2E, pixel probes on the real canvas, zero console errors, visual QA captures. |
| **Operations** | Deployment, documentation, maintenance & release: Git-connected Vercel production, GitHub Actions CI (verify + E2E), bundle budget gate, CHANGELOG/SemVer, rollback via promote, full `docs/`. |

## Design system (summary — full spec in `docs/Design.md`)

- **Brand:** wordmark "Open" Fraunces 480 + "Doodle" Fraunces 760 Cinnabar. Icon: tapered cream
  spiral on a rounded Cinnabar tile (generated from `assets/app-icon/icon-source.png`).
- **Color:** Cinnabar `#CC4B2A` is the single accent (same in both themes; AA contrast tested).
  Dark is default on `#000000` with warm surfaces; light mode is designed independently
  (`#fdfcfa` warm desk). Errors are red. Borders are barely visible hairlines.
- **Type:** display **Fraunces Variable**, UI **Inter Variable**, mono **Geist Mono Variable**
  (self-hosted, offline). Six-size scale; meta labels uppercase 11–12px.
- **Layout:** canvas-first. Editor chrome floats: translucent top bar, left pill tool rail,
  centred tool-options bar, bottom supply dock, zoom pill, toasts. Mobile (≤720px): horizontal
  scrollable rail, bottom-sheet panels, horizontal zoom row, full-width dock.
- **Components:** all buttons pill-shaped; primary accent fill + white text; secondary muted
  surface; no cards, no gradients, no decorative animation. The pencil case (family tabs + supply
  rows with glyph/color dot/description) is the signature artifact; color tray includes palette
  swatches, custom hex, recent colors and the subtractive RYB **Mix well**.
- **Motion:** functional only (sheet slide/pop, toast rise, subtle save pulse); transforms and
  opacity only; `prefers-reduced-motion` disables all.
- **Accessibility:** WCAG 2.2 AA target; keyboard shortcuts for every editor action; focus
  management in sheets/dialogs; live regions for status; touch targets ≥44px on coarse
  pointers/mobile; canvas has an accessible name; reduced motion respected.

## Architecture & implemented capabilities (v0.1.0)

**Engines (all in `src/engine/`, pure TypeScript, zero runtime dependencies):**

- **Drawing:** 256×256 sparse tile raster layers; straight-alpha blends (normal, multiply, screen,
  overlay, darken, lighten, erase); deterministic hash noise. **Instruments:** 22 definitions
  across 6 material families with genuinely distinct models — dry media (paper-tooth grain,
  pressure build-up, tilt shading: graphite, mechanical, colored pencil, charcoal, pastel, crayon,
  chalk), ink & pen (ballpoint flow/start bead, gel, fountain pressure width + flow/pooling,
  fineliner constant width, brush pen taper, sketch pen), markers (chisel nib direction,
  multiply layering, translucent highlighter), wet paint (watercolor: granulation, wash mask,
  drying pass with bleed + edge darkening; acrylic: opaque bristle streaks; oil: dirty-brush
  color pickup, impasto relief), airbrush (Gaussian atomised spray + speckle), erasers (hard,
  soft, kneaded lifting + smearing). Extensible via `registerInstrument` / family renderers
  (`docs/Instruments.md`).
- **Tools:** selection (rect/lasso) with floating transform (move, uniform scale, rotate, flip,
  cut/copy/paste, delete), bucket fill (contiguous/global, tolerance, auto-tuck under line art),
  shapes (line/rect/ellipse/polygon + fill), smudge, ruler & oval stencil guides with snapping,
  vertical/horizontal/radial symmetry, eyedropper.
- **Document & history:** `DocumentController` transactions capture tile patches + structural
  undo/redo (bounded 100 entries / 96 MB); layers with visibility/lock/opacity/blend/merge/
  duplicate/reorder.
- **Rendering:** `CanvasRenderer` composites procedural paper (12 textures) + visible layer tiles
  under pan/zoom (device-pixel aware) + overlays (guides, symmetry axes, selection marquee,
  floating handles, shape previews, brush cursor). Pointer pipeline: coalesced events, pressure/
  tilt/speed, palm rejection, mouse/touch/pen, pinch-zoom & pan.
- **Storage:** `StorageDriver` contract (`IndexedDbDriver` for web, `MemoryDriver` for tests);
  `ArtworkRepository` (documents, sketchbooks, settings, recovery journal, import/export);
  `AutosaveScheduler` (1.2s debounce / 8s max, serialized, blocked while floating/stroke, flushes
  on pagehide/visibility).
- **Open format:** `.doodle` v1 = ZIP(`mimetype`, `manifest.json`, `layers/<id>.png`, optional
  `preview.png`); documented in `docs/Artwork-Format.md`; pure-TS PNG/ZIP codecs; archive export
  format per Kovina Data Storage Standard; strict validation & clear errors.
- **Content:** 12 procedural papers, 9 curated palettes + Mix well, built-in/user presets,
  8 original coloring sheets (locked line art above a color layer), 3 engine-generated starter
  artworks.
- **PWA:** manifest (standalone, any+maskable icons), hand-written service worker with
  build-injected precache (offline shell, cache cleanup, navigation fallback), non-blocking update
  banner, deferred install prompt (2nd+ visit on the desk only), offline indicator.
- **UI:** Desk library (pages, sketchbooks, sheets, starters, import/export, delete/rename/move),
  Editor, Coloring sheets, About/Privacy/Terms/404; theme toggle with FOUC-free boot; lazy routes
  keep desk ≤150 KB and editor ≤250 KB gzip (currently 98.3 / 127.4).

## Repository conventions

- **Layout:** `src/engine/` (core logic) · `src/ui/` (React adapter) · `src/sw/` ·
  `tests/{unit,component,e2e}/` · `scripts/` · `docs/` · `platforms/` · `public/` · `assets/` ·
  root Kovina files (README, LICENSE GPL-3.0-only, CHANGELOG, CONTRIBUTING, SECURITY,
  CODE_OF_CONDUCT, SUPPORT, PRIVACY, ROADMAP, CLAUDE.md, AGENTS.md) · `.github/` · `vercel.json`.
- **Branching/commits:** `main` always deployable; feature branches `feat/*`, `fix/*`, `chore/*`,
  `docs/*`; imperative commits; PRs use the template. Tag releases `vX.Y.Z` and update CHANGELOG.
- **Naming:** React components `PascalCase.tsx`; engine modules `kebab-case.ts`; docs
  `PascalCase.md`; lowercase-hyphen directories.
- **Definition of done for any change:** engine code stays DOM-free; tests added (behaviour tests
  for instruments); `npm run check` + `npm run test:e2e` green; bundle gate passes; no console
  errors; verified across viewports (375/390/430/768/1024/1280/1440/1920), themes and
  mouse/touch/pen; docs updated (`CHANGELOG.md`, relevant `docs/`, `CLAUDE.md` if operations
  change). Never commit secrets or add telemetry/accounts/third-party requests.

## Known limitations & unvalidated areas

See `CLAUDE.md` §Known limitations and `docs/testing/Strategy.md` for the complete list. Summary:
mouse has no real pressure; starter pages aren't available offline until fetched once; library is
per-device; no cross-tab edit coordination, page resize/crop, or PDF/SVG export; native wrappers
are documented scaffolding only; English-only UI. QA currently runs Chromium only; real-device
stylus/touch, screen-reader speech, Lighthouse scoring and the service-worker update banner across
real deployments still need manual verification. The outstanding Cloudflare DNS record for
`doodle.kovina.org` is the only external blocker to going live on the custom domain.

## Future direction

`ROADMAP.md` — 0.2: more sheets/papers, preset sharing, wet-media tuning, large-document
performance, refined drying interactions. Later: Tauri 2 desktop and Capacitor mobile wrappers
(`docs/Platforms.md`, `platforms/*/README.md`), sketchbook organization polish, onion-skin
animation, localization. Not planned: accounts, cloud sync, telemetry, ads, subscriptions,
proprietary formats. Start every future session with the operational checklist and next priorities
in `CLAUDE.md`, including hands-on product inspection before new feature work.
