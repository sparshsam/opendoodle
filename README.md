<p align="center">
  <img src="public/icons/icon-256.png" width="112" height="112" alt="OpenDoodle icon">
</p>

<h1 align="center">OpenDoodle</h1>
<p align="center"><strong>A calm digital stationery studio. Forged to last.</strong></p>
<p align="center">Twenty-two real-feeling art supplies, your favorite paper and a quiet desk — free, open source, local-first and offline.</p>

<p align="center">
  <a href="https://doodle.kovina.org"><strong>Open OpenDoodle →</strong></a> ·
  <a href="#the-stationery-catalogue">Supplies</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="docs/Artwork-Format.md">.doodle format</a>
</p>
<p align="center"><sub>v0.1.0 production build is ready on Vercel; <code>doodle.kovina.org</code> awaits its DNS record — see <a href="docs/Deployment.md">docs/Deployment.md</a>.</sub></p>

<br>

<p align="center">
  <img src="assets/hero/hero-dark.png" width="880" alt="OpenDoodle editor with a watercolor landscape on cold-press paper" style="border-radius: 14px;">
</p>

<br>

## Why OpenDoodle

Most creative software rents access to your own work: subscriptions, accounts, crowded toolbars
built for industries rather than for the joy of making a mark. OpenDoodle is a studio you own.
Open a blank page and draw immediately — no signup, no setup, no tutorial. Everything you make
stays on your device in an open format, works offline, and is yours to keep.

- **Free & open source** — GPL-3.0-only
- **Local-first** — IndexedDB on your device; automatic saving, recovery journal, export any time
- **Offline PWA** — install it and draw on a plane
- **No accounts, no telemetry, no tracking, no ads**
- **Open artwork format** — `.doodle` is a ZIP of plain JSON + PNG layers, fully documented
- **Calm, canvas-first design** — an open pencil case and a quiet desk, not a dashboard

## The stationery catalogue

22 instruments across 6 material families — each implemented with its own physical behaviour
rather than cosmetic presets of one brush.

| Family | Supplies | What makes them feel real |
|---|---|---|
| **Dry Media** | Graphite Pencil · Mechanical Pencil · Colored Pencil · Charcoal · Pastel · Crayon · Chalk | Paper tooth grain (12 papers), pressure build-up, soft/hard tips, pencil tilt shading, waxy crayon patchiness, dusty scatter, smudge affinity |
| **Ink & Pen** | Ballpoint Pen · Gel Pen · Fountain Pen · Fineliner · Brush Pen · Sketch Pen | Crisp nib-edges: ballpoint flow & start bead, opaque gel, fountain pressure width with flow/pooling and shaded ink, pressure-independent fineliner, bold-to-fine brush-pen tapers |
| **Markers** | Marker · Highlighter | Chisel nib whose width follows stroke direction; translucent multiply layering; fluorescent highlighter that stays airy |
| **Wet Paint** | Watercolor · Acrylic Paint · Oil Paint | Watercolor granulation, translucent glazing and a drying pass with blooms + darker wet edges; opaque acrylic with bristle streaks; oil impasto relief and a dirty-brush pickup that mixes with paint underneath |
| **Airbrush** | Airbrush | Atomised soft spray with spread control and overspray speckle for smooth gradients |
| **Erasers** | Hard Eraser · Soft Eraser · Kneaded Eraser | Crisp full removal, pressure-graded soft lifting, and putty-like lifting that smears pigment across edges |

Plus **12 procedural papers** (pure white, warm cream, hot/cold press, rough watercolor, canvas,
kraft, charcoal black, slate, dot grid, lined, graph) and **9 curated pigment palettes** with a
subtractive **Mix well**.

## Gallery

| Editor — studio desk | The pencil case |
|---|---|
| ![Editor dark](assets/screenshots/dark/editor.png) | ![Pencil case](assets/screenshots/dark/pencil-case.png) |

| Color tray & mix well | Layers |
|---|---|
| ![Color tray](assets/screenshots/dark/color-tray.png) | ![Layers](assets/screenshots/dark/layers.png) |

| Coloring a sheet | The desk library |
|---|---|
| ![Coloring](assets/screenshots/dark/coloring.png) | ![Desk library](assets/screenshots/dark/desk-library.png) |

| Coloring sheets | Light mode editor |
|---|---|
| ![Sheets](assets/screenshots/dark/sheets.png) | ![Light editor](assets/screenshots/light/editor.png) |

<p align="center">
  <img src="assets/screenshots/mobile/editor.png" width="280" alt="OpenDoodle on a phone">
  &nbsp;&nbsp;
  <img src="assets/screenshots/mobile/pencil-case.png" width="280" alt="The pencil case on a phone">
</p>

## Features

- **Drawing & painting** — pressure, tilt, speed and smoke-free coalesced input on mouse, touch and stylus; palm rejection; symmetry (vertical, horizontal, 2–12 segment radial).
- **Everyday tools** — bucket fill (contiguous/global, tolerance, tucks under anti-aliased lines), shapes (line, rectangle, ellipse, polygon with fill), smudge finger blender, ruler & oval stencil guides with stroke snapping, eyedropper.
- **Layers** — unlimited layers with visibility, lock, opacity, six blend modes, reorder, duplicate, merge down, clear and thumbnails.
- **Selections** — rectangular and lasso selection, cut/copy/paste, move, uniform scale, rotate, flip H/V, delete.
- **Pages & sketchbooks** — personal sketchbooks, page organization, rename/move/delete, thumbnails, automatic saving with a crash-recovery journal.
- **Canvas & paper** — fixed-size (1600×1200) or infinite pages, 12 papers, swap paper any time without touching artwork.
- **Import & export** — PNG, transparent PNG, `.doodle` (all layers), full library ZIP archive, PNG/JPEG/WebP/SVG image import.
- **Content** — 8 original coloring sheets with locked line art, 3 engine-made starter pages.
- **PWA** — standalone install, offline shell, update notice, install prompt after the first visit, subtle offline indicator.
- **Accessibility** — keyboard shortcuts for everything, focus-trapped dialogs, named controls, 44px touch targets, AA contrast, reduced-motion support, skip links and landmarks.

## Built With

<p>
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8">
  <img src="https://img.shields.io/badge/Canvas_2D-zero_dependency_engine-cc4b2a" alt="Canvas 2D engine">
  <img src="https://img.shields.io/badge/PWA-offline_ready-5A0FC8" alt="PWA">
  <img src="https://img.shields.io/badge/Vercel-deployed-000000?logo=vercel&logoColor=white" alt="Vercel">
</p>

The drawing engine lives in `src/engine/` with **zero runtime dependencies** — no canvas library,
no storage library, no ZIP/PNG library. It runs unchanged in the browser and in Node tests, and is
designed to be wrapped by native shells later (see [docs/Platforms.md](docs/Platforms.md)).

## Version Journey

| Version | Date | Highlights |
|---|---|---|
| v0.1.0 | Dec 2026 | Complete digital stationery studio: 22 instruments / 6 families, 12 papers, 9 palettes & mix well, layers, selection/transform, fill/shapes/smudge/rulers/symmetry, `.doodle` format, 8 coloring sheets, 3 starters, sketchbooks, autosave + recovery, offline PWA, production build deployed on Vercel (custom-domain DNS pending) |

[Full changelog →](CHANGELOG.md)

## Kovina standards

OpenDoodle follows the [Kovina ecosystem standards](https://github.com/sparshsam/kovina/tree/main/standards)
(v1.2.0): the Manifesto, Brand Guidelines, Design Playbook, Product Architecture Playbook, PWA
Standard, Website Standard (Archetype A — Web-First Application), Data Storage, Security &
Privacy, Performance, Accessibility, Project Structure and Release Process standards. Compliance
notes and deliberate gaps are documented in [docs/Architecture.md](docs/Architecture.md) and
[docs/Decisions.md](docs/Decisions.md).

## Development

```bash
npm install
npm run dev          # start the studio at http://localhost:5173
npm run check        # lint + typecheck + unit/component tests + production build
npm run test:e2e     # Playwright end-to-end suite (after a build)
npm run icons        # regenerate every icon from the canonical mark
npm run starters     # regenerate the starter artwork with the engine
```

See [docs/Development.md](docs/Development.md), [docs/Architecture.md](docs/Architecture.md),
[docs/Instruments.md](docs/Instruments.md) (extending the stationery engine),
[docs/Artwork-Format.md](docs/Artwork-Format.md) and [docs/Deployment.md](docs/Deployment.md).

## License

<p>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-GPLv3-blue" alt="GPL-3.0-only">
  </a>
</p>

This project is licensed under the [GNU General Public License v3.0 only](https://www.gnu.org/licenses/gpl-3.0.html) (GPL-3.0-only). See [LICENSE](LICENSE), [NOTICE](NOTICE), and [TRADEMARKS.md](TRADEMARKS.md).

Copyright © 2026–2027 Sparsh Sam.

Kovina, the Kovina wordmark, application icons, and official visual identities are trademarks and brand assets of Sparsh Sam, All Rights Reserved, and are not licensed under GPL-3.0-only. See [TRADEMARKS.md](TRADEMARKS.md).

Your artwork is yours — no licence is claimed over anything you create.

<p align="center">
  <strong>A calm place to make marks.</strong><br>
  <sub><a href="PRIVACY.md">Privacy</a> · <a href="SUPPORT.md">Support</a> · Brand Assets v1.0.0</sub>
</p>

---

<p align="center">
  <strong>Part of the Kovina Open Collection</strong><br>
  <em>Personal software. Forged to last.</em><br>
  <a href="https://github.com/sparshsam/openreader">OpenReader</a> · <a href="https://github.com/sparshsam/opensnap">OpenSnap</a> · <a href="https://github.com/sparshsam/opencalc">OpenCalc</a> · <a href="https://github.com/sparshsam/OpenConvert">OpenConvert</a> · <a href="https://github.com/sparshsam/opentime">OpenTime</a> · <a href="https://github.com/sparshsam/openresume">OpenResume</a><br>
  <a href="https://github.com/sparshsam/opendoodle">OpenDoodle</a> · <a href="https://github.com/sparshsam/openpalette">OpenPalette</a> · <a href="https://github.com/sparshsam/OpenTone">OpenTone</a> · <a href="https://github.com/sparshsam/openvibes">OpenVibes</a> · <a href="https://github.com/sparshsam/openjournal">OpenJournal</a> · <a href="https://github.com/sparshsam/openledger">OpenLedger</a><br>
  <a href="https://github.com/sparshsam/opensprout">OpenSprout</a> · <a href="https://github.com/sparshsam/opensend">OpenSend</a> · <a href="https://github.com/sparshsam/openmessage">OpenMessage</a> · <a href="https://github.com/sparshsam/openproof">OpenProof</a> · <a href="https://github.com/sparshsam/openscrabble">OpenScrabble</a> · <a href="https://github.com/sparshsam/openstudio">OpenStudio</a><br>
  <a href="https://kovina.org">Website</a> · <a href="https://github.com/sparshsam/kovina">Open Collection</a> · <a href="https://github.com/sparshsam/kovina/tree/main/standards">Standards</a><br>
  <em>Free. Open source. Built to last.</em>
</p>
