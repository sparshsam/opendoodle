# Design — The Studio Desk

OpenDoodle's identity is built inside the Kovina playbooks (Design Playbook and Product
Architecture Playbook) while owning its own metaphor, palette, typography, icon and voice.

## Identity

| Property | Value |
|---|---|
| Core metaphor | **The Studio Desk** — paper on the desk, an open pencil case, a palette tray, a stack of sketchbooks |
| Primary brand color | **Cinnabar `#CC4B2A`** — pigment vermilion; AA contrast against both white (4.6:1) and true black (4.5:1) |
| Error | `#ff6b5e` dark / `#b3261c` light |
| Display type | **Fraunces Variable** (soft editorial serif, 600–780 weight) |
| UI type | **Inter Variable** |
| Mono | **Geist Mono Variable** (sizes, hex values, timestamps) |
| Voice | Calm, editorial, confident. Verbs: *Open a page, Draw, Paint, Fill, Place*. No "Dashboard", "Welcome", "Get started" |
| Logo | Wordmark only — "Open" in Fraunces 480 + "Doodle" in Fraunces 760 Cinnabar |
| Icon | A single tapered cream spiral ("the first doodle") on a rounded Cinnabar tile; generated from one 1024² source |
| Emotional tone | Warm, tactile, unhurried, quietly joyful |

## Color system (`src/ui/styles/tokens.css`)

Dark mode is the default on true black `#000000`; surfaces are warm near-blacks (`#0d0c0b`,
`#1a1816`, elevated `#151311`). Light mode is designed independently around a warm paper desk
(`#fdfcfa`, surfaces `#f5f2ed` / `#ece7df`). The accent is identical in both themes. Borders stay
almost invisible (rgba …0.06–0.14) and are used only where grouping or floating chrome demands it.

CSS variables: `--bg-base`, `--bg-surface`, `--bg-surface-muted`, `--bg-elevated`,
`--text-primary/secondary/muted`, `--border-default/strong`, `--accent` (+ hover/press/soft/ring),
`--error`, `--desk-backdrop`, `--chrome-bg`, `--chrome-border`, `--sheet-bg`, `--scrim`, plus font
and spacing scales.

## Layout & spatial system

- Content pages follow the architecture playbook: Reading container 720, Content 960, Feature 1200,
  Wide 1440; section rhythm 56/120/180; single-column on mobile; page hero directly on the canvas.
- The editor is chrome-light: canvas fills the viewport over the desk backdrop; floating elements
  are a translucent top bar (56 px + safe area), a left **tool rail** (pill container, 44 px
  buttons), a centred **tool options bar** when a tool needs settings, a bottom **supply dock**
  (instrument glyph + name + color dot, color swatch + hex, size preview, settings), a right-edge
  zoom pill, and bottom-centre toasts/hints above the dock.
- Mobile (≤720 px): tool rail becomes a horizontal scrollable pill under the top bar; tool options
  sit below it; zoom becomes a horizontal row above the dock; the dock stretches edge-to-edge;
  side sheets become bottom sheets (max 86dvh).

## Components

- **Buttons**: pill-shaped always; primary = accent fill + white text; secondary = muted surface;
  danger = error-tinted; disabled = 40% opacity. Sizes 44 px normal / 54 px large / 38 px small.
- **The pencil case**: a bottom sheet (wide on desktop) with family tabs (Dry Media, Ink & Pen,
  Markers, Wet Paint, Airbrush, Erasers) and tactile supply rows — glyph in a muted circle with a
  color dot, name, one-line material description, check mark on the active supply.
- **Case/dock/sheets**: charcoal sheet surfaces with hairline borders and a soft elevation shadow;
  scrims dim the desk; focus-trapped panels restore focus to their trigger.
- **Color tray**: palette selector, large rounded swatch grid with pigment names, recent colors,
  custom color input + hex, and the **Mix well** (two pigments + ratio → subtractive RYB mix).
- **Layers**: compact rows (thumbnail, inline-editable name, eye/lock toggles), active-layer
  controls (opacity slider, blend mode, move up/down), and add/duplicate/merge/clear/delete.
- **Paper sheet**: 12 paper previews rendered from their procedural textures with descriptions.
- **Shape/fill/smudge/select options**: pill segmented controls, sliders, compact action pills;
  selection offers Rect/Lasso, Copy, Cut, Flip H/V, Transform/Place, Delete, Deselect, Paste.
- **Empty/first-run desk**: editorial hero ("A blank page is waiting."), two pill CTAs, a fan of
  three paper previews; returning desk shows pages grid (paper thumbnails), sketchbooks (book-like
  covers with tinted spines), coloring-sheet strip and starter pages.
- **Status & feedback**: plain-text save status with a small accent dot (`Saved locally`,
  `Saving…`, `Unsaved changes`, `Save failed`), subtle offline note, pill toasts (inverted ink),
  non-blocking update banner, dismissible recovery notice, inline error/notice strips on the desk.

## Typography

Display (Fraunces) carries hero/section headings and the wordmark; Inter carries UI; Geist Mono
carries numeric/hex values. Sizes follow the six-step scale (hero 56–96 px, section 40–48,
subheading 28–32, body 18, support 16, meta 12–14) with clamped responsive display sizes. Labels
and panel headings are uppercase 11–12 px with wide tracking; reading copy caps near 65ch.

## Iconography

A bespoke 24-unit line icon set (`src/ui/icons/Glyphs.tsx`) drawn for OpenDoodle: 22 stationery
glyphs (each supply visually distinct — pencil, mechanical pencil, wax crayon, chisel marker,
fountain nib, brush tip, spray can, spiral putty, etc.) plus tool and chrome icons. Stroke 1.6,
round caps/joins, currentColor. The app icon is the cinnabar spiral mark; it scales down to 16 px.

## Motion

Calm and functional only: sheet slide/pop 140–220 ms, toast rise, fade-in of hints, a gentle pulse
on the saving dot. All transforms/opacity only; `prefers-reduced-motion` disables all of them.
Canvas motion is the artwork itself (wet drying passes, live previews).

## Accessibility

- WCAG 2.2 AA target: accent contrast tested in unit tests; secondary/muted text tokens chosen for
  ≥4.5:1 on their surfaces; focus-visible rings on all interactive elements.
- Keyboard: every control reachable; full editor shortcut map (V, B, G, U, M, R, O, I, [ ],
  Ctrl/Cmd+Z / Shift+Z, C/X/V, Enter, Delete, Escape, Space+drag, +/−/0, ?).
- Dialogs/sheets trap Tab, close on Escape/backdrop, restore focus; labels on every input; live
  regions for status/toasts/offline text; 44 px touch targets on coarse pointers and mobile; skip
  links and landmarks on content pages; canvas has an accessible name and the help dialog explains
  gestures.
- Reduced motion respected globally; text scales with browser zoom; no fixed-height text boxes.

## Design constraints honoured

No cards, gradients, decorative shadows on content or animated ornament. Shadows appear only as
elevation for floating chrome/menus. Dark mode designed first; light mode independently tuned. One
accent color; success uses the accent; error uses red. All spacing on the playbook scales with a
4 px sub-grid inside dense editor controls.
