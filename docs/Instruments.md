# The Stationery Engine & Adding Instruments

The stationery engine is the heart of OpenDoodle. Every supply is a **real material model**, not a
preset of one brush. This document explains how the engine is put together and how to add a new
instrument without modifying the core.

## Catalogue

`src/engine/instruments/catalogue.ts` defines the 22 built-in instruments. Each
`InstrumentDefinition` has:

```ts
{
  id: 'graphite',              // stable id used in UI and artwork settings
  name: 'Graphite Pencil',
  family: 'dry',              // dry | ink | marker | wet | spray | eraser
  description: '…',            // one-line material character shown in the pencil case
  glyph: 'graphite',           // icon key in src/ui/icons/Glyphs.tsx
  keywords: ['pencil', …],
  defaultColor: '#3b3b3b',
  controls: [size, opacity, grain],   // user-facing controls with ranges/defaults/units
  presets: [{ id, name, values }],    // built-in presets
  params: { hardness: 0.5, grain: 0.78, … } // family tuning (not user-facing)
}
```

`controls` always start with `size` (diameter in px) and `opacity` (0–1), followed by one signature
control such as Grain, Flow, Wetness, Bristle, Thickness, Spread, Chisel angle or Softness.

Family summary (see `docs/Architecture.md` for the algorithms):

| Family | Module | Built-ins |
|---|---|---|
| `dry` | `dry.ts` | graphite, mechanical, colored-pencil, charcoal, pastel, crayon, chalk |
| `ink` | `ink.ts` | ballpoint, gel, fountain, fineliner, brushpen, sketchpen |
| `marker` | `marker.ts` | marker, highlighter |
| `wet` | `wet.ts` | watercolor, acrylic, oil |
| `spray` | `spray.ts` | airbrush |
| `eraser` | `eraser.ts` | hard-eraser, soft-eraser, kneaded-eraser |

## Stroke pipeline

1. `EditorController` opens a `DocumentController` transaction for undo and creates a
   `StrokeSession` via `createStrokeSession({ env, instrumentId, settings, symmetry })`.
2. Pointer input (mouse / touch / pen, coalesced events on move) becomes `InputPoint`s with
   pressure, tilt, pointer type and time. The session smooths them, interpolates at the renderer's
   spacing, computes speed/direction, and applies symmetry transforms.
3. The family renderer receives `Dab`s (`x`, `y`, `pressure`, `speed`, `tiltX/Y`, `dir`, `dist`,
   `index`, `isFirst`) and rasterises pixels straight into tiles through `forEachPixel` (which
   creates tiles and notifies `env.touch(tx, ty)` for undo). Everything is deterministic (no
   `Math.random`; noise is hash-based with dab index seeds).
4. `session.end()` lets the renderer finalise (fountain pooling/tail, watercolor drying pass) and
   the transaction commits a diff-based history entry.

Rendering helpers in `instruments/raster.ts`: `forEachPixel`, `hardEdge`, `softEdge`.
Environmental modulation: `toothAt` / `grainAt` (`content/papers.ts`) return the deterministic
paper tooth used by dry media (and subtly by wet granulation).

## Adding a supply using an existing family

1. Add an entry to `STATIONERY` in `catalogue.ts`. Pick a glyph (existing or add one in
   `src/ui/icons/Glyphs.tsx`), controls (usually `size`, `opacity`, and one signature control),
   presets, and tune `params` (see the family's `*Params` interface: `DryParams`, `InkParams`, …).
2. Add a test in `tests/unit/instruments.test.ts` that draws it through `runStroke` and asserts it
   is **meaningfully distinct** from its closest existing sibling — e.g. grain coefficient of
   variation, edge softness, width change with pressure, overlap darkening, pickup mixing, eraser
   lift amount.
3. Update the catalogue count assertions (currently 22) and `docs/`/`CHANGELOG.md`.
4. If the glyph or name is new, update `HelpDialog`/descriptions if relevant. Presets are validated
   against control ranges by unit tests.

Because default colors and palettes are suggested through `paletteForInstrument` and
`InstrumentDock`, no core UI code changes are needed — the pencil case, dock, controls sliders,
presets and color memory are all driven from the definition.

## Adding a new material family

1. Create `src/engine/instruments/<family>.ts` exporting a `RendererFactory`:

```ts
export function createMyRenderer(env: InstrumentEnv, def: InstrumentDefinition): StrokeRenderer {
  const p = def.params as unknown as MyParams;
  return {
    spacing(settings) { return Math.max(1, (settings.size / 2) * p.spacing); },
    onDab(dab) {
      // read env.color / env.settings / env.paper, write pixels via forEachPixel(env, …)
    },
    onEnd?(last) { /* optional drying/tail pass */ },
  };
}
```

2. Add the family id to `FamilyId` in `types.ts`, add it to `FAMILY_LABELS`/`FAMILY_ORDER` in
   `index.ts`, and register the factory in `FACTORIES` (or at runtime via
   `registerInstrument(def, factory)`).
3. Determinism: use `hash2(x, y, seed)` where variation is needed; avoid time or randomness so
   tests reproduce exact pixels.

## Extending at runtime

```ts
import { registerInstrument, getInstrument } from './engine/instruments';

registerInstrument({
  id: 'silver-pen',
  name: 'Silver Pen',
  family: 'ink',
  description: 'Cool metallic line that catches the light',
  glyph: 'ballpoint',
  keywords: ['metal'],
  defaultColor: '#9aa3ad',
  controls: [/* size, opacity, flow */],
  presets: [],
  params: { /* InkParams */ },
});
```

`getInstrument('silver-pen')` then resolves everywhere (stroke sessions, UI, presets). This is the
extension seam future community supplies or native plugins can use.

## Canvas tool interactions

Instruments are also used by tools: the **Shapes** tool renders its outline through the active
instrument's stroke pipeline (unless an eraser is selected); the **Fill** tool paints a flat color;
**Smudge** uses a dedicated finger-blender; **Eyedropper** reads the visible composite. `Smudge`
affinity is reported via `smudgeAffinity(def)` from `params.smudgeAffinity` /
family defaults.

## Testing instruments

`tests/helpers.ts`:

- `runStroke(id, { layer?, paperId?, color?, settings?, pressure?, path?, tiltX/tiltY?, symmetry?, beforeEnd?, cancel? })`
  draws a headless stroke and returns the `TileLayer`.
- Metric helpers: `pixelStats` (coverage, alpha mean/max/CV, luma, bounds), `columnSoftness`
  (partial-alpha fraction across the stroke profile), `sameBuffers`, `fillLayer`.
- The behaviour suite asserts: all 22 mark the page; deterministic pixels; brush pen width varies
  with pressure while fineliner stays constant; graphite tilt widens the mark; dry grain variance
  exceeds fineliner; watercolor is soft/glazed with a drying pass while acrylic is opaque; oil
  picks up underlying color; airbrush has radial falloff; highlighter stays translucent; marker
  multiplies across colors; erasers differ in lift and smearing; symmetry mirrors/radiates;
  single-point taps and cancellations are safe; sessions ignore points after end.
