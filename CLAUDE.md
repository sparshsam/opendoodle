# Project Standards

This project follows the Kovina ecosystem standards at:
https://github.com/sparshsam/kovina/tree/main/standards

Required reading before every session:
- KOVINA_MANIFESTO.md
- BRAND_GUIDELINES.md
- DESIGN_PLAYBOOK.md
- PRODUCT_ARCHITECTURE_PLAYBOOK.md

> Handover state — **2026-12-29**. This file is the operational/current-state reference; product
> vision, Kovina principles, five-star standard and design/architecture expectations live in
> `AGENTS.md`. Deeper detail is in `docs/` (referenced throughout — read those rather than
> duplicating them here).

## Current release state

- **OpenDoodle v0.1.0** — first public release, complete and publicly usable (not a demo).
  Tag `v0.1.0` → GitHub release https://github.com/sparshsam/opendoodle/releases/tag/v0.1.0.
  SemVer `0.1.0` follows the Kovina 0.x convention; lifecycle for future planning: Beta-quality
  public release (see `ROADMAP.md` for graduation).
- **Repo:** `sparshsam/opendoodle` (public), `main` is the only long-lived branch; tag `v0.1.0`
  points at `f9448b7`; docs handover commits follow on `main`.
- **Scope shipped:** Web-First PWA (Archetype A), 22 instruments across 6 material families, 12
  papers, 9 palettes + Mix well, layers/blend modes, selection + transform, fill/shapes/smudge,
  ruler/stencil guides, symmetry, sketchbooks, autosave + recovery, `.doodle` v1 format, PNG /
  transparent PNG / archive export, image & SVG import, 8 original coloring sheets, 3 generated
  starter pages. Full capability list: `README.md` §Features, `CHANGELOG.md`, `docs/Architecture.md`.
- **Deployment:** Vercel project `opendoodle` (`prj_noPRzTVqmoQYOcRMcU4w5e40PeKk`, team
  `sparsh-sams-projects`) is **Git-connected** to `sparshsam/opendoodle`; `main` deploys to
  production automatically. Latest production deployment is **Ready**; verified via
  `vercel curl` (200 on `/`, SPA fallback for `/draw/*` + `/sheets`, CSP/security headers,
  `/manifest.webmanifest`, `/sw.js`). **GitHub Actions CI is green** (verify + Playwright E2E).
- **Outstanding blocker — custom-domain DNS.** `doodle.kovina.org` is added and verified in the
  Vercel project, but **no DNS record exists yet** in Cloudflare, so the domain does not resolve.
  See "Outstanding: Cloudflare DNS blocker" below. Do not attempt DNS changes without the user's
  go-ahead or a token with `Zone:DNS:Edit`.
- **Vercel protection:** project SSO protection is `all_except_custom_domains` — the
  `*.vercel.app` deployment URLs require Vercel login, while **custom domains are public**. The
  site becomes publicly reachable as soon as DNS resolves; nothing else needs changing.

## First 5 minutes (fresh session orientation)

1. Read this file and `AGENTS.md`.
2. `git log --oneline -5`, `git status -sb`, `gh run list -R sparshsam/opendoodle --limit 3`.
3. Skim `docs/Architecture.md` (system), `docs/Design.md` (visual system), `docs/Instruments.md`
   (stationery engine), `docs/Artwork-Format.md` (`.doodle` v1), `docs/Deployment.md` (hosting).
4. `npm ci && npm run check` (fast; ~15 s) — then `npm run test:e2e` if touching UI/pointers.
5. Check the DNS blocker status (below) — if the record has been added, run the post-DNS
   verification procedure in `docs/Deployment.md`.

## Commands

```bash
npm ci                 # install exact deps (Node 22+; Node 26 LTS used in dev/Vercel, CI uses 24)
npm run dev            # Vite dev server → http://localhost:5173 (no service worker in dev)
npm run build          # tsc --noEmit && vite build → dist/ (+ generated dist/sw.js + manifest)
npm run preview        # serve dist/ on :4173 with production CSP headers (mirrors vercel.json)
npm run lint           # ESLint flat config (typescript-eslint + react-hooks v7)
npm run typecheck      # tsc --noEmit
npm run test           # Vitest: 152 tests (133 unit + 19 component) across 12 files
npm run test:coverage  # V8 coverage for src/engine
npm run test:e2e       # Playwright Chromium, 24 tests, starts preview if not already running
npm run check          # lint + typecheck + test + build
scripts/ci.sh [--e2e]  # full local pipeline + bundle budget gate (scripts/check-bundle.mjs)
npm run icons          # scripts/generate-icons.js → canonical 1024 icon + all platform icons
npm run starters       # scripts/generate-starters.mjs → 3 starter .doodle files via engine
node scripts/capture-assets.mjs  # screenshots/hero/social card (needs preview on :4173)
npm run format         # Prettier
```

Shell scripts (`scripts/build.sh|test.sh|lint.sh|ci.sh`) accept `--help`. No environment
variables are required anywhere in the app or build.

## Architecture at a glance

- **`src/engine/**` — platform-independent TypeScript core. NO React, NO DOM, NO runtime deps.**
  Runs unchanged in browser and Node tests; this is the long-lived product core for future native
  shells (`src/engine/platform/ports.ts`, `docs/Platforms.md`).
  - `core/` color (RGB/HSV/OKLab/RYB pigment mixing, contrast), geometry, deterministic RNG/noise,
    emitter, ids.
  - `surface/` 256×256 sparse tiles (`Tile`, `TileLayer`), pure pixel blends
    (normal/multiply/screen/overlay/darken/lighten/erase).
  - `instruments/` 22 definitions in `catalogue.ts`, stroke pipeline `stroke.ts`, registry with
    runtime extension (`registerInstrument`, `createStrokeSession`), 6 families:
    `dry.ts` (graphite, mechanical, colored-pencil, charcoal, pastel, crayon, chalk),
    `ink.ts` (ballpoint, gel, fountain, fineliner, brushpen, sketchpen),
    `marker.ts` (marker, highlighter), `wet.ts` (watercolor, acrylic, oil),
    `spray.ts` (airbrush), `eraser.ts` (hard, soft, kneaded). See `docs/Instruments.md`.
  - `tools/` flood fill, shapes, smudge, selection/transform, guides (ruler/stencil snap),
    eyedropper. `document/` document model, `DocumentController` transactions, `HistoryManager`.
  - `format/` pure-TS PNG (`png.ts`), ZIP (`zip.ts`), `.doodle` v1 (`doodle.ts`), archive
    (`archive.ts`). Spec: `docs/Artwork-Format.md`.
  - `storage/` `StorageDriver`, `IndexedDbDriver`, `MemoryDriver`, `ArtworkRepository`,
    `AutosaveScheduler`.
  - `content/` procedural papers (12), palettes (9), presets, coloring-sheet SVG art.
- **`src/ui/**` — React 19 web adapter (the only DOM/Canvas code).**
  - `app/` History-API router (no router dep), theme + `/theme-boot.js`, services context, PWA
    controller. `editor/` `EditorController` (pointer gesture state machine, viewport math,
    selection/clipboard, presets, autosave wiring), `CanvasRenderer` (paper + tiles + overlays),
    `CanvasStage`, `browser-codec.ts`, `import.ts`. `components/` TopBar, ToolsRail,
    ToolOptionsBar, InstrumentDock, ZoomControls, PencilCase, InstrumentPanel, ColorPanel,
    SizePanel, PaperPanel, SymmetryPanel, LayersPanel, MorePanel, HelpDialog, Sheet, Dialog,
    Header/Footer, `Glyphs.tsx` (custom icon set). `pages/` Desk, Editor, ColoringSheets, About,
    Privacy, Terms, NotFound. `styles/` `tokens.css`, `base.css`, `app.css`.
- **`src/sw/service-worker.js`** template — Vite plugin in `vite.config.ts` injects
  `/*__VERSION__*/` (content hash) and `/*__PRECACHE_MANIFEST__*/` into `dist/sw.js`.
- **`tests/`** `unit/` (10 files, 133 tests), `component/` (2 files, 19 tests), `e2e/` (4 files,
  24 tests); `tests/helpers.ts` headless stroke helpers.
- **`scripts/`** icon generator, starter generator (`generate-starters.ts` via Vite SSR loader),
  bundle budget check, asset capture, shell scripts. **`platforms/`** docs-only native wrapper
  scaffolding. **`docs/`** full documentation. **`public/`** manifest, icons, starters,
  theme-boot, robots/sitemap, social-preview.png. **`assets/`** icon source, branding,
  screenshots, hero. **`vercel.json`** rewrites + CSP/security/cache headers.

## Conventions & invariants (do not break)

- **Engine purity:** nothing in `src/engine/` imports React/DOM APIs. PNG/ZIP use
  `CompressionStream` (browser + Node 18+), tested in Node.
- **Dependencies:** runtime deps are only `react`, `react-dom` and self-hosted variable font
  packages. Any new runtime dependency needs strong justification; keep heavy engine code in
  lazy-loaded routes.
- **Copy:** US English — "color/coloring" (the instrument remains "Colored Pencil").
- **Design:** follow the Studio Desk system in `AGENTS.md` / `docs/Design.md`; Cinnabar `#CC4B2A`
  is the only accent; dark is default; pill buttons; no cards/gradients; no new visual patterns
  without discussion.
- **Persistence:** every mutation goes through `DocumentController` transactions; autosave
  (`1.2 s` debounce / `8 s` max) is blocked while a stroke or floating selection is active — keep
  that invariant; recovery journal mirrors the latest save; imports validate before writing.
- **CSP:** strict self-only script policy; no inline scripts (`public/theme-boot.js` handles
  theme), no `eval`. `vite.config.ts` `preview.headers` must stay in sync with `vercel.json`.
- **Service worker:** generated at build; excludes `/starters/` (runtime-cached on demand).
- **Tests/budget gates:** `npm run check` + `npm run test:e2e` + `scripts/ci.sh` must pass; bundle
  budgets: Desk route ≤150 KB gz (currently **98.3 KB**), Editor route ≤250 KB gz (currently
  **127.4 KB**). New UI work: verify 375/390/430/768/1024/1280/1440/1920, light/dark, reduced
  motion, mouse/touch/pen, zero console errors.
- **Docs:** update `CHANGELOG.md` on user-facing changes; bump `APP_VERSION` in
  `src/engine/format/doodle.ts` only when cutting a new release (it is `0.1.0`, not imported from
  package.json).

## Gotchas (learned during 0.1.0)

- `browserImageCodec.decode` must capture `bitmap.width/height` **before** `bitmap.close()`
  (otherwise every saved-artwork reload fails). Regression covered by E2E persistence tests.
- Desk import copies the `FileList` into an array before clearing the input (`e.target.value =
  ''` empties a live `FileList`).
- Dialogs/Sheets keep `onClose` in a ref and run effects on `[open]` only, otherwise focus is
  stolen on each keystroke.
- `TileLayer` tiles are always 256×256 regardless of document size — direct pixel writes in tests
  use stride `TILE_SIZE` (256), not doc width.
- Floating selection: lifting opens a `DocumentController` transaction that stays open until
  Place/Escape; `AutosaveScheduler.isBlocked` holds saves while floating. Don't clear it without
  stamping or restoring.
- `.sheet-panel__body > * { flex-shrink: 0 }` keeps mobile pencil-case tabs from collapsing.
- jsdom has no canvas backend — component tests stub `getContext` to null; real rendering is
  verified by pixel probes in Playwright.
- Playwright `waitForURL` can miss synchronous `pushState` navigation — use `expect(page).toHaveURL`
  after in-app link clicks. Keep `reuseExistingServer` in mind: restart preview if config headers
  changed.
- E2E browser is Playwright 1.66 → Chromium 1260 (`npx playwright install chromium`).
- `eslint.config.js` intentionally disables `react-hooks/set-state-in-effect`; `react-hooks/refs`
  is enforced (no ref writes during render).

## Testing, performance & verified functionality

- 152 Vitest (133 engine/unit + 19 component) + 24 Playwright E2E, **all green locally and in
  GitHub Actions** (latest run: both `verify` and `e2e` jobs succeeded).
- E2E covers: real canvas drawing (mouse, synthetic pen pressure ramp, synthetic touch), all
  supply switching, undo/redo, shape + bucket fill pixels, selection lift/move/place/copy/paste/
  flips/delete + scale/rotate handles, ruler snapping, smudge, layers hide/rename/merge/undo,
  opacity/blend compositing, paper + chalk on charcoal black, symmetry, coloring sheet locked line
  art + petal fill, reload persistence, offline reload & offline drawing via service worker,
  export PNG/transparent PNG/`.doodle` + re-import + archive import + PNG image import + bad-file
  error, desk library management/delete, starter pages, PWA manifest/SW/CSP headers, 8 viewports
  no-overflow + 44px targets, mobile bottom sheet + touch drawing, a11y basics (skip link,
  landmarks, named buttons, theme persistence, reduced motion), zero console errors.
- Local load probe on production preview: **FCP 44 ms, LCP 504 ms, DCL 26 ms**, ~483 KB
  uncompressed local total (gzip on Vercel smaller). Bundle gate passes. See
  `docs/testing/Strategy.md` for the full matrix and known gaps.
- Verified on production via `vercel curl`: security headers (CSP etc.), SPA rewrites, manifest,
  service worker content type. **Not yet done:** public HTTPS check on `doodle.kovina.org`
  (blocked on DNS), Lighthouse run, manual real-device stylus/touch pass, install prompt on real
  devices.

## GitHub, CI & deployment

- **GitHub:** `sparshsam/opendoodle` (public, GPL-3.0-only). Topics set. Release `v0.1.0` published.
  `main` is protected only operationally (no branch protection configured). Commit convention:
  imperative, scoped (`feat(engine): …`, `docs: …`); PR/issue templates in `.github/`.
- **CI:** `.github/workflows/ci.yml` on push/PR → `verify` (lint, typecheck, test, build, bundle
  budget, upload `dist`) and `e2e` (Playwright Chromium). Note: GitHub emits a non-blocking
  Node 20 deprecation annotation for `actions/checkout@v4`, `actions/setup-node@v4`,
  `actions/upload-artifact@v4` (actions still pass; bump majors when convenient).
- **Vercel:** project `opendoodle`, Git-connected; push to `main` → production deploy; PRs →
  previews (protected by Vercel Authentication). Build: `npm run build`, output `dist`. No env
  vars. Roll back by promoting the previous deployment in the Vercel dashboard. Details:
  `docs/Deployment.md`.

## Outstanding: Cloudflare DNS blocker (action required by the user)

**Status (2026-12-29):** `doodle.kovina.org` does not resolve yet. Vercel shows the domain
attached & verified (`vercel domains inspect doodle.kovina.org`) and recommends:

```
A  doodle.kovina.org  76.76.21.21      (Proxy status: DNS only recommended)
```

- Why blocked: the `$CLOUDFLARE_API_TOKEN` (`cfat_…` in `~/.zshrc`) verifies as active and can
  read the kovina.org zone, but **lacks Zone:DNS read/edit** (`/zones/…/dns_records` returns
  `Authentication error` 10000). The Chrome profile session hits Cloudflare's bot challenge under
  automation. Existing kovina.org Vercel apps (e.g. `resume.kovina.org`) use a CNAME to
  `f813a105c6923adb.vercel-dns-017.com`; either that or the A record above works.
- **Do not attempt further DNS changes** until the user adds the record in the Cloudflare
  dashboard (zone `kovina.org` → DNS → Records → Add record) or supplies a DNS:Edit-scoped token.
- **Post-DNS verification procedure (next session, once DNS exists):**
  1. `curl -s "https://dns.google/resolve?name=doodle.kovina.org&type=A"` → expect `76.76.21.21`
     (or CNAME target); `curl -sI https://doodle.kovina.org/` → `HTTP/2 200`, no Vercel SSO
     redirect, `content-security-policy`, `strict-transport-security`, `x-content-type-options`.
  2. `vercel domains inspect doodle.kovina.org` → no "not configured properly" warning;
     `vercel ls opendoodle` shows production Ready and (if aliased) the domain.
  3. Fetch `/manifest.webmanifest`, `/sw.js`, `/sheets`, `/draw/test`, `/about`, `/privacy`,
     `/terms`, icon paths — all 200 with correct types; SPA routes return `index.html`.
  4. Browser check on `https://doodle.kovina.org`: fresh visit → open page → draw → reload (saved),
     service worker active, offline reload works, install prompt eligibility, exports work, zero
     console errors. Update `README.md` Version Journey/status line once live and note in
     `docs/Deployment.md`.

## Known limitations, technical debt & unvalidated areas

**Product limitations (documented honestly):**
- Mouse input has no pressure sensor → fixed 0.5 synthetic pressure; pen/touch pressure used when
  reported. Tilt only from pen events.
- Starter pages (`/starters/`) are excluded from SW precache (runtime-cached on first fetch) — not
  available offline until opened once online.
- Library is per-browser/per-device; moving work uses `.doodle` or archive export/import.
- No cross-tab concurrent-edit coordination (last autosave wins).
- No page resize/crop UI; fixed documents are 1600×1200, "infinite" documents are
  effectively-bounded sparse tiles (not truly unbounded).
- No PDF/SVG export. Highlighter overlapping the same color caps translucency by design.
- Native wrappers are documented scaffolding only (`platforms/*/README.md`, `docs/Platforms.md`).
- English-only UI (localization standard exists in Kovina; not implemented).

**Testing/QA gaps (`docs/testing/Strategy.md`):** Chromium-only E2E (no Firefox/Safari/WebKit
projects); no real-device Apple Pencil/S Pen/Surface Pen validation; no automated screen-reader
pass (WCAG AA checks are token contrast tests + a11y basics E2E + design restraint); no Lighthouse
CLI score recorded; service-worker update banner not tested across two real deployments;
no cross-tab test; crash-recovery only covered in component tests (real browser recovery journal
driven directly in E2E is not simulated).

**Technical debt:** `src/ui/editor/editor-controller.ts` (~1.5k lines) is the largest unit — a
candidate for decomposition; `APP_VERSION` duplicated between `doodle.ts` and package/docs;
GitHub Actions majors are a version behind (Node 20 deprecation annotation); local Vercel CLI
54.6.1 is older than latest (not used in CI); `test-results/` is generated locally and ignored;
`docs/HISTORY.md` optional file not present.

## Recommended next-session priorities

1. **Resolve DNS (user action) → run post-DNS verification** (procedure above), then update
   `README.md` / `docs/Deployment.md` status to "live".
2. **Hands-on product inspection & refinement** on the real build (desktop + phone + stylus):
   draw with every supply on several papers, judge wet-media feel and defaults (watercolor opacity,
   oil/acrylic blending, brush-pen taper, dry-media grain), check performance/latency of big
   brushes and many layers, review mobile ergonomics (find → refine → add regression tests).
3. **Close QA gaps:** consider WebKit/Firefox Playwright projects; real-device pressure/tilt pass;
   Lighthouse run; E2E for symmetry pixel output, recovery flow, starter-after-online offline,
   keyboard shortcuts beyond undo/e2e basics; cross-tab behaviour decision.
4. **Technical debt:** split `EditorController`; bind `APP_VERSION` to package version; bump
   GitHub Action majors; optional `docs/HISTORY.md`.
5. **Product roadmap (`ROADMAP.md`):** additional papers/sheets, preset sharing, native Tauri/
   Capacitor wrappers per `platforms/`, localization if pursued — always preserving the Kovina
   principles (local-first, no accounts/telemetry, open format, calm design).
6. Before the next release: rerun `scripts/ci.sh --e2e`, refresh assets with
   `node scripts/capture-assets.mjs` if visuals change, update CHANGELOG/tag/release per
   `docs/Deployment.md`.
