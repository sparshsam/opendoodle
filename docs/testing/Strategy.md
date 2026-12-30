# Testing Strategy

OpenDoodle treats tests as part of shipping (Kovina Testing Standard). The test suite is split by
what it can prove cheaply and what needs a real browser.

## Layers

| Layer | Tool | Location | Count | Proves |
|---|---|---|---|---|
| Engine unit | Vitest (node) | `tests/unit/` (10 files) | 133 | Color math & contrast AA, noise determinism, tile/blend ops, history/undo incl. mixed structural+pixel sequences, 22 instrument behaviours and distinctness matrix, fill/shapes/smudge/selection/transform/guides, PNG/ZIP round-trips, `.doodle` round-trip + corrupt/foreign/future rejection, archive export/import validation, storage drivers (memory + fake-indexeddb), autosave scheduling/blocking/retry, viewport math, assets/manifest/headers/starters validity |
| Component | Vitest + Testing Library (jsdom) | `tests/component/` (2 files) | 19 | Router/static pages, first-run → editor flow, library management & dialogs, theme persistence, coloring sheet open, pencil case family switching, color tray/palette/mix well, size panel, presets (built-in/user/delete), layers add/hide/delete/undo, paper/symmetry, tool options bars, help dialog, recovery notice, missing-page error, autosave wiring |
| End-to-end | Playwright (Chromium) | `tests/e2e/` (4 files) | 24 | Real canvas drawing (mouse + synthetic pen pressure + touch), distinct supplies, undo/redo, color/size/presets UI, shapes+bucket fill pixel checks, selection lift/move/place/copy/paste/flip/delete + scale/rotate handles, layer opacity/blend compositing, ruler snapping, smudge drag, layers hide/rename/merge/undo, paper+chalk-on-black, symmetry, coloring sheet locked line art + petal fill, reload persistence, offline shell + offline drawing via service worker, export PNG/transparent/.doodle, import `.doodle`/archive/PNG/foreign file, library management + delete, starter pages, PWA manifest/SW/CSP headers, 8 viewports no overflow + 44px targets, mobile bottom sheet + touch drawing, accessibility basics (skip link, landmarks, named buttons, theme persistence, reduced motion), zero console errors |

Run:

```bash
npm run test          # Vitest unit + component
npm run test:e2e      # build first; Playwright starts preview on :4173
scripts/ci.sh --e2e   # everything + bundle budget
```

## Cross-device QA

- Playwright runs at 375, 390, 430, 768, 1024, 1280, 1440 and 1920 px with no horizontal overflow
  and reachable editor chrome; the mobile spec opens bottom sheets and draws with touch pointer
  events; the pen spec drives pressure ramps through `PointerEvent`s.
- Visual QA artifacts are captured from the production build by `scripts/capture-assets.mjs`
  (dark/light desktop, mobile) and committed under `assets/screenshots/` + `assets/hero/`.
- Manual checks after deployment cover real devices (mouse, touch, stylus) where available, the
  install prompt, and the update banner after a subsequent deploy.

## Real bugs caught by E2E before release

- Browser PNG decoder closed the `ImageBitmap` before reading its dimensions → every reload of
  saved artwork failed (`browser-codec.ts`). Fixed by capturing width/height first.
- Desk import cleared `<input type=file>` value synchronously, emptying the `FileList` before the
  async import iterated it → imports silently did nothing. Fixed by copying files first.
- Dialog/Sheet focus effects depended on an unstable `onClose` handler → focus jumped to the close
  button after the first keystroke in text fields. Fixed with a ref + `[open]` deps.
- Mobile pencil-case family tabs collapsed to hidden bars inside the scrolling flex column
  (children shrinking). Fixed with `flex-shrink: 0` on sheet body children.
- Chalk on charcoal-black paper was too faint at mouse pressure. Re-calibrated.

## Coverage & gaps

- Engine core (`src/engine`) is the coverage target (`npm run test:coverage`); UI-to-canvas
  rendering is verified through pixel probes in E2E rather than jsdom snapshots.
- Not covered automatically: real multi-touch pinch gestures on hardware, real Apple Pencil /
  S Pen / Surface Pen pressure and tilt, screen-reader spoken output, iOS Safari / Android WebView /
  Firefox specifics (Chromium is the only configured E2E browser), Lighthouse CLI scoring,
  service-worker update banner across two real deployments, maximum-scale performance benchmarks,
  and starter pages being unavailable offline until they have been opened once online. These are
  listed as manual release checks in `docs/Deployment.md` / below.
- No cross-tab concurrent-edit test (known limitation documented in `CHANGELOG.md`).
- Production custom-domain verification (`https://doodle.kovina.org`) is pending the Cloudflare
  DNS record; the deployed Vercel build itself has been verified via `vercel curl` (headers,
  routes, manifest, service worker). See `docs/Deployment.md` for the post-DNS procedure.

## Manual release checklist

- [ ] After the DNS record is added: open `https://doodle.kovina.org` on desktop + phone; draw
      with mouse/touch/stylus pressure; confirm no Vercel SSO redirect and valid TLS.
- [ ] Create, reload and export a page; confirm PNG and `.doodle` open correctly.
- [ ] Install as PWA; turn off network and reload; draw and reload again.
- [ ] Verify CSP/security headers and no console errors on /, /sheets, /about, /privacy, /terms.
- [ ] Confirm previous deployment can be promoted as a rollback.
