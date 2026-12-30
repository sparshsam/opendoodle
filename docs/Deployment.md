# Deployment

OpenDoodle is a **static site** built by Vite and hosted on **Vercel** at
**https://doodle.kovina.org** (domain in Cloudflare zone `kovina.org`, pointing at Vercel).

## Current deployment status (2026-12-29)

- Vercel project `opendoodle` (`prj_noPRzTVqmoQYOcRMcU4w5e40PeKk`, team `sparsh-sams-projects`)
  is **Git-connected** to `sparshsam/opendoodle`; `main` deploys to production automatically.
- Latest production deployment is **Ready** and was verified with `vercel curl`: SPA routes
  (`/`, `/draw/*`, `/sheets`), `/manifest.webmanifest`, `/sw.js` (correct content type) and the
  strict security headers are served correctly. GitHub Actions CI (verify + Playwright E2E) is
  green.
- **Custom domain is not live yet:** `doodle.kovina.org` is added and verified in Vercel (Vercel
  has the associated kovina.org DNS zone), but **no DNS record has been created in Cloudflare**,
  so the domain does not resolve. Vercel recommends:

  ```
  Type: A    Name: doodle    IPv4: 76.76.21.21    Proxy status: DNS only (recommended)
  ```

  (A CNAME to the Vercel target — existing kovina.org Vercel apps like `resume.kovina.org` use
  `f813a105c6923adb.vercel-dns-017.com` — also works.) The record must be added in the Cloudflare
  dashboard (zone `kovina.org` → DNS → Records) or with a token that has `Zone:DNS:Edit`.
- **Why it is blocked:** the `CLOUDFLARE_API_TOKEN` (`cfat_…`, in `~/.zshrc`, account-owned) can
  read the kovina.org zone but returns `Authentication error` (code 10000) for
  `/zones/<id>/dns_records` — it lacks DNS permissions. Do not attempt further DNS changes until
  the record exists or a DNS-scoped token is provided.
- **Access protection:** the project's Vercel Authentication is set to
  `all_except_custom_domains`. `*.vercel.app` deployment URLs require a Vercel login, while
  **custom domains are public** — so `doodle.kovina.org` becomes publicly reachable as soon as
  DNS resolves. No project setting change is needed.
- **Post-DNS verification procedure:**
  1. DNS: `curl -s "https://dns.google/resolve?name=doodle.kovina.org&type=A"` → answer
     `76.76.21.21` (or the CNAME target); `vercel domains inspect doodle.kovina.org` → no
     "not configured properly" warning.
  2. HTTPS: `curl -sI https://doodle.kovina.org/` → `200`, **no** redirect to
     `vercel.com/sso-api`, plus `content-security-policy`, `strict-transport-security`,
     `x-content-type-options`, `x-frame-options`, `referrer-policy`, `permissions-policy`.
  3. Routes/assets: 200 for `/manifest.webmanifest`, `/sw.js`, `/icons/icon-192.png`,
     `/icons/icon-512.png`, `/icons/icon-maskable-512.png`, `/social-preview.png`, `/sheets`,
     `/about`, `/privacy`, `/terms`, and SPA fallback on `/draw/test` (returns `index.html`).
  4. Browser on `https://doodle.kovina.org`: create a page → draw → wait for "Saved locally" →
     reload (artwork persists) → service worker registers & offline reload works → export PNG and
     `.doodle` → zero console errors. Then update the "live" status lines in `README.md` and this
     file.

## Build

```bash
npm run build
```

Outputs `dist/` containing the hashed JS/CSS/font assets, `index.html`, copied `public/` files
(manifest, icons, starters, `theme-boot.js`, `sw.js` is generated here by the Vite plugin), and
`.vite/manifest.json` (used only by the local bundle-budget check). No environment variables are
needed — the app makes no runtime configuration calls.

## Vercel project

- Framework preset: **Vite** (`vercel.json` declares `framework`, `buildCommand`, `outputDirectory`).
- Build command: `npm run build` (runs `tsc --noEmit` first).
- Output directory: `dist`.
- Root directory: repository root.
- Git integration: `main` branch deploys to production; every other branch/PR gets a preview URL.
- No serverless functions, no environment variables, no external services.

`vercel.json` configures:

- **SPA rewrites**: any non-file path (e.g. `/draw/<id>`, `/sheets`, `/about`) is served
  `index.html`; real files (assets, icons, starters, sw.js, manifest, robots/sitemap, social image)
  are served directly.
- **Security headers** on all routes: strict Content-Security-Policy
  (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:
  blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src
  'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`), `X-Content-Type-Options:
  nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy` (no
  camera/microphone/geolocation), `Strict-Transport-Security`.
- **Caching**: `/assets/*` immutable one-year (content-hashed); `/sw.js` no-store plus
  `Service-Worker-Allowed: /` and explicit JavaScript content type; `/theme-boot.js` and
  `/index.html` must-revalidate; icons/sheets/starters one week. The service worker handles
  offline caching independently and updates its version hash whenever built files change.

The same headers are mirrored in `vite.config.ts` (`preview.headers`) so local Playwright tests run
under production CSP. Keep both in sync when editing headers.

## Custom domain & DNS

1. `doodle.kovina.org` is attached to the Vercel project (Vercel → Project → Domains, or
   `vercel domains add doodle.kovina.org`).
2. In Cloudflare (zone `kovina.org`), add the DNS record Vercel recommends for the domain
   (`A doodle.kovina.org → 76.76.21.21`, proxy status **DNS only**; a CNAME to the Vercel target
   also works). Vercel automatically provisions the TLS certificate once DNS resolves.
3. `www.doodle.kovina.org` redirects to the apex via Vercel's domain settings if configured.

## Release process

Follows the Kovina Release Process and SemVer:

1. Update `CHANGELOG.md`, bump `package.json` version (and `APP_VERSION` in
   `src/engine/format/doodle.ts` if the format's app version should follow), keep docs current.
2. Run `scripts/ci.sh --e2e` locally (lint, typecheck, unit/component, build, bundle budget,
   Playwright). Optionally re-run `node scripts/capture-assets.mjs` if visuals changed.
3. Commit, tag `vX.Y.Z`, push `main` → Vercel builds & promotes production. Create the GitHub
   release using the changelog entry.
4. Post-deploy verification:
   - `https://doodle.kovina.org/` returns 200 and loads with no console errors;
   - `/manifest.webmanifest`, `/sw.js`, icons and `/sheets` return 200 with expected content types;
   - CSP header present; a page can be created, drawn on, reloaded (data persists) and exports;
   - the service worker registers and an offline reload shows the studio.
5. If something is wrong, roll back in Vercel → Deployments → *Promote* the previous production
   deployment (no rebuild needed), fix forward and ship a patch release.

## Rollback & cache notes

- Because JS/CSS/fonts are content-hashed and HTML is revalidated, a rollback only requires
  promoting the previous deployment; old hashed assets remain addressable.
- Clients pick up a new service worker on the next visit; a non-blocking "Reload" banner appears
  when a returning tab receives a new controller.
- The service worker deletes old `opendoodle-*` caches on activation; user artwork (IndexedDB) is
  never touched by cache cleanup.

## Self-hosting

Any static host works. Serve `dist/` over HTTPS with the SPA fallback to `/index.html`, apply the
headers from `vercel.json`, and ensure `/sw.js` is served from the site root (scope `/`) with
`Service-Worker-Allowed: /`. Set the canonical URLs in `index.html`/`sitemap.xml` if the host
changes.
