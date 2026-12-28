# OpenDoodle — Agent Operating Notes

> Operational commands and pitfalls live in `CLAUDE.md`. This file covers product identity,
> design rules and architecture expectations. Read `CLAUDE.md` and the Kovina standards first.

**Brand:** OpenDoodle — a Kovina studio
**Metaphor:** The Studio Desk — paper on the desk, an open pencil case, a palette tray, a stack of
sketchbooks.
**Tagline:** "A calm digital stationery studio."
**Accent:** Cinnabar `#CC4B2A` (only accent; same in both themes)
**Typography:** Fraunces Variable (display), Inter Variable (UI), Geist Mono (mono)
**Voice:** calm, editorial, confident; verbs like Open a page, Draw, Paint, Fill, Place. No
"Dashboard", "Welcome", "Get started".

## Design rules (from the Kovina playbooks, applied)

- Dark mode is the default (true black `#000000`); light mode is independently designed
  (warm `#fdfcfa` paper desk), not an inversion. Theme persisted in localStorage; system
  preference respected on first visit; no FOUC (`public/theme-boot.js`).
- Canvas first: the page is the hero. Chrome floats (top bar, tool rail, bottom supply dock, zoom
  pill) and stays out of the way. Chalky, warm surfaces; no cards, no gradients, no decorative
  animation. All buttons are pills; controls are borderless muted surfaces with 16px radius.
- Spacing uses the architecture playbook's relationships (16/32/56/120/180/240) for pages; editor
  chrome uses the 4px control sub-grid. Mobile is single column; panels become bottom sheets.
- One accent color; success uses the accent; error uses red. Borders are barely visible (≤0.14
  alpha) and reserved for floating chrome, sheets, data rows and controls that need grouping.
- Copy is US English ("color", "coloring"). Keep strings short and human.
- Every interactive control has an accessible name; touch targets ≥44px on coarse pointers /
  small screens; dialogs and sheets trap focus, restore focus and close on Escape/backdrop;
  `prefers-reduced-motion` disables transitions.

## Architecture expectations

- `src/engine/**` is the product's long-lived core: **pure TypeScript, zero runtime deps, no
  DOM/React**. All drawing math, pixels, documents, history, format, storage contracts and content
  definitions live here so native wrappers can reuse them.
- `src/ui/**` is a swappable web adapter. React state holds editor UI snapshots
  (`EditorController` + `useSyncExternalStore`); the canvas renderer and pointer pipeline live
  outside React so drawing never triggers a React render per frame.
- New supplies must be real material models: add a definition (and family tuning) in
  `src/engine/instruments/catalogue.ts`, and prove distinctness with a behaviour test. Never add a
  cosmetic duplicate of an existing brush.
- Persistence: IndexedDB (`opendoodle` DB) behind `StorageDriver`; artwork archive bytes are
  `.doodle` v1; autosave is debounced + max-interval with an `AutosaveScheduler`; a recovery
  journal mirrors the latest save; corrupt recovery is discarded silently, corrupt imports show a
  clear message and never partially overwrite.
- Formats are open and versioned. `.doodle` = ZIP(mimetype, manifest.json, layers/*.png,
  preview.png) — see `docs/Artwork-Format.md`. Bump `formatVersion` + add a migration in
  `src/engine/format/doodle.ts` for breaking changes; never break readers silently.
- Privacy is non-negotiable: no third-party requests, no telemetry, no accounts, no remote code.
  Fonts, icons and sheets are self-hosted. The service worker only touches same-origin GETs.

## Definition of done for UI work

- Works with mouse, touch and pen pointer events; no console errors (E2E tracks console errors).
- `npm run check` and `npm run test:e2e` pass; bundle budget gate passes.
- Verified at 375, 390, 430, 768, 1024, 1280, 1440, 1920 with no horizontal overflow; light & dark
  modes; reduced motion.
- Docs (`docs/`, `CLAUDE.md`, `CHANGELOG.md`) updated when behaviour, format or commands change.
