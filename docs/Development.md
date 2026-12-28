# Development

## Prerequisites

- Node.js 22+ (Node 26 LTS used for development and CI)
- npm 10+
- Chromium for Playwright E2E: `npx playwright install chromium`
- No environment variables are required. There is no backend or secret.

## Setup

```bash
npm install
npm run dev        # http://localhost:5173 (Vite dev server, HMR, no service worker in dev)
```

The production build can be previewed with production headers (CSP, cache policy):

```bash
npm run build      # tsc --noEmit && vite build → dist/ (+ dist/sw.js)
npm run preview    # http://localhost:4173
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck + production build + service worker generation |
| `npm run preview` | Serve `dist/` with production CSP headers on :4173 |
| `npm run lint` | ESLint (flat config) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest unit + component suites |
| `npm run test:watch` | Vitest watch mode |
| `npm run test:coverage` | Vitest with V8 coverage for `src/engine` |
| `npm run test:e2e` | Playwright E2E against the preview server (build first) |
| `npm run check` | lint + typecheck + test + build |
| `scripts/ci.sh [--e2e]` | Full pipeline + bundle budget (`scripts/check-bundle.mjs`) |
| `npm run icons` | Regenerate canonical icon, PWA/favicon/apple/mstile icons, wordmark SVGs |
| `npm run starters` | Regenerate starter `.doodle` files + manifest in `public/starters/` |
| `node scripts/capture-assets.mjs` | Capture screenshots/hero/social preview from the built app (preview must be running) |
| `npm run format` | Prettier |

Shell scripts accept `--help` and print purpose/usage.

## Project layout

See `CLAUDE.md` for the annotated map. Key rules:

- `src/engine/**` must stay free of React and DOM APIs — it runs in Node tests.
- `src/ui/**` is the web adapter; heavy engine imports are lazy-loaded through the Editor route.
- Tests live under root `tests/`: `tests/unit/*.test.ts` (node), `tests/component/*.test.tsx`
  (jsdom, annotate files with `// @vitest-environment jsdom`), `tests/e2e/*.spec.ts` (Playwright).
- Engine test helpers in `tests/helpers.ts` draw strokes headlessly (`runStroke`).

## Common workflows

### Add an instrument

1. Add a definition to `src/engine/instruments/catalogue.ts` (controls, defaults, presets, params,
   defaultColor, glyph/keyword). Reuse a family if the physics matches; otherwise add a family
   renderer module and register its factory in `src/engine/instruments/index.ts`.
2. Add an icon glyph in `src/ui/icons/Glyphs.tsx` if needed.
3. Add a behaviour test in `tests/unit/instruments.test.ts` that proves it differs meaningfully
   from its closest sibling (grain variance, edge softness, taper, blending, pickup, etc.).
4. Update `docs/Instruments.md` and `CHANGELOG.md`.

### Add a paper or palette

- Papers: append to `PAPERS` in `src/engine/content/papers.ts` (id, base color, texture pattern,
  tooth strength/scale, seed). Texture is procedural and deterministic — no image assets.
- Palettes: append to `PALETTES` in `src/engine/content/palettes.ts`. Content tests validate unique
  ids/names and hex colors.

### Add a coloring sheet

Append an original SVG string (1200×1500 viewBox, closed regions, bold strokes) to
`src/engine/content/sheet-art.ts` and add it to `COLORING_SHEETS` with a palette id. Keep line
art original — only submit work you authored.

### Regenerate icons / starters / screenshots

```bash
npm run icons                 # deterministic PNG/ICO/SVG output from scripts/generate-icons.js
npm run starters              # uses Vite's SSR loader to run scripts/generate-starters.ts
npm run build && npm run preview &
node scripts/capture-assets.mjs
```

Starters are generated with the real engine (watercolor, brush pen, graphite, charcoal, eraser)
and validated by `tests/unit/assets.test.ts`.

## Troubleshooting

- **E2E browser missing**: run `npx playwright install chromium` (the project pins Playwright
  1.66 → Chromium 1260).
- **E2E port in use**: stop any manual preview on :4173; Playwright reuses a running server only
  if it already responds.
- **Preview lacks CSP in dev**: dev has no CSP; the strict CSP is only on `preview`/Vercel. If a
  new inline script is added it will be blocked in preview and E2E will show a console error —
  move it to a file or attach a hash.
- **jsdom "Not implemented: getContext"**: expected without a canvas backend; component tests stub
  `HTMLCanvasElement.prototype.getContext` to return null and the app tolerates it.
- **Service worker serves stale assets in your browser**: the SW is only registered in production
  builds and keys caches by a content hash; a reload/banner appears when a new build is deployed.
  Unregister via DevTools → Application if you need a clean slate.

## Coding conventions

- TypeScript strict mode (`noUnusedLocals`, `noUnusedParameters`), no `any` restrictions in tests.
- React function components with hooks; state that changes every pointer frame lives in
  `EditorController`, not React state.
- File names: `PascalCase.tsx` for React components, `kebab-case.ts` for engine modules.
- Keep copy US English, calm and specific.
