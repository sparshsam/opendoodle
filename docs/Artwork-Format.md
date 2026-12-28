# The `.doodle` Artwork Format — v1

`.doodle` is OpenDoodle's native artwork format: a portable ZIP archive containing a plain JSON
manifest, one lossless PNG per non-empty layer, and an optional flattened preview. It is designed
to be readable and recoverable with ordinary ZIP tools and to remain open for decades.

- MIME type: `application/vnd.opendoodle.document`
- File extension: `.doodle`
- Current version: `1`
- Container: ZIP (stored and deflate entries supported; UTF-8 filenames; ZIP64 not used)
- Endianness of numeric metadata: none in JSON; PNG is standard network order.

## Archive layout

```
mimetype                      "application/vnd.opendoodle.document" (stored)
manifest.json                 UTF-8 JSON (deflated)
layers/<layerId>.png          8-bit RGBA PNG cropping the layer's non-transparent pixels
preview.png                   optional flattened preview (RGBA PNG)
```

Unknown extra entries must be ignored by readers. Layers with no pixels have no PNG entry
(`image` is omitted from their manifest metadata).

## manifest.json

```json
{
  "format": "opendoodle",
  "formatVersion": 1,
  "app": "OpenDoodle",
  "appVersion": "0.1.0",
  "document": {
    "id": "doc_…",
    "title": "Morning wash",
    "createdAt": 1798461600000,
    "updatedAt": 1798461700000,
    "formatVersion": 1,
    "canvas": { "width": 1600, "height": 1200, "kind": "fixed" },
    "paperId": "warm-cream",
    "activeLayerId": "layer_…",
    "symmetry": { "mode": "radial", "segments": 6 },
    "guides": [
      { "id": "guide_…", "kind": "ruler", "a": { "x": 100, "y": 200 }, "b": { "x": 900, "y": 260 } },
      { "id": "guide_…", "kind": "circle", "center": { "x": 600, "y": 750 }, "rx": 120, "ry": 80 }
    ],
    "paletteId": "watercolor",
    "recentColors": ["#2f5d9e", "#c8372d"],
    "sketchbookId": "book_…",
    "layers": [
      {
        "id": "layer_…",
        "name": "Layer 1",
        "visible": true,
        "locked": false,
        "opacity": 1,
        "blendMode": "normal",
        "kind": "paint",
        "image": { "x": 120, "y": 80, "width": 1360, "height": 1040 }
      }
    ]
  }
}
```

### Fields

| Field | Type | Notes |
|---|---|---|
| `format` | string | Must be `"opendoodle"`. |
| `formatVersion` | integer | Container/document schema version. Current = `1`. Readers **must** reject versions greater than they support with a clear message ("made with a newer version"). Readers apply registered migrations for older versions. |
| `app`, `appVersion` | string | Informational writer identity. |
| `document.id`, `title`, timestamps | string / number | Milliseconds since Unix epoch (UTC). |
| `canvas.width/height` | number | Document dimensions in pixels; readers enforce a 1–16,384 range. |
| `canvas.kind` | `"fixed" \| "infinite"` | Fixed pages clip to `width × height`; infinite pages allocate tiles anywhere (bounded in-app). `width/height` double as the initial framing area for infinite pages. |
| `paperId` | string | One of the paper ids in `src/engine/content/papers.ts` (`pure-white`, `warm-cream`, `hot-press`, `cold-press`, `rough`, `canvas`, `kraft`, `charcoal-black`, `slate`, `dot-grid`, `lined`, `graph`). Unknown ids fall back to `warm-cream`. |
| `activeLayerId` | string | Falls back to the top-most layer if unknown. |
| `symmetry` | object | `mode`: `off`, `vertical`, `horizontal`, `radial`; `segments` 2–12. |
| `guides` | array | `ruler` (`a`, `b` points) or `circle` (`center`, `rx`, `ry`). Invalid entries are ignored on load. |
| `paletteId` | string | UI hint for the color tray. |
| `recentColors` | string[] | Up to 12 `#rrggbb` values. |
| `sketchbookId` | string \| null | Local library organization hint; importers re-map ids. |
| `layers[]` | array | Bottom-to-top order (index 0 is bottom). Maximum 128 layers on load. |
| `layers[].opacity` | number | 0–1. |
| `layers[].blendMode` | string | `normal`, `multiply`, `screen`, `overlay`, `darken`, `lighten`. Unknown → `normal`. |
| `layers[].kind` | `"paint" \| "lineart"` | Line-art layers (e.g. coloring sheets) open locked in the UI. |
| `layers[].image` | object? | Present when `layers/<id>.png` exists: crop origin and size in document pixels. The PNG's own dimensions are authoritative for decoded pixels; origin positions them. Pixels outside a fixed canvas are clipped on load. |

### Pixels

- Layer PNGs are **straight (non-premultiplied) RGBA**, 8-bit, colour type 6 (RGB colour type 2 is
  also accepted on read and expanded to opaque RGBA). Interlaced PNGs and non-8-bit depths are
  rejected with a clear error.
- PNGs crop away fully transparent margins; `image.x/y` place them back on the page. Fixed layers
  never exceed the canvas bounds.
- An empty layer has no PNG and loads as a fully transparent layer with the right metadata.

## Reader rules

- Corrupt ZIP, missing `manifest.json`, wrong `format`, unsupported future `formatVersion`, invalid
  canvas dimensions/layers, or an unreadable layer PNG all raise a `DoodleFormatError` with a
  user-presentable message. The app never partially loads a corrupted file and never overwrites the
  stored copy on a failed import.
- Check ZIP entry sizes/CRC; ZIP64 and unknown compression methods are rejected.
- All strings are length-limited on load (title 200, layer name 120) and numeric values are
  validated/sanitized. No HTML/SVG/script content inside an artwork is executed.

## Writer rules

- Entries: `mimetype` (stored), `manifest.json` (deflated), `layers/<id>.png` (stored PNG),
  optional `preview.png`.
- Layer ids and document ids are stable; a modified document keeps its id and updates `updatedAt`.
- The writer writes `formatVersion: 1` at the manifest top level and in `document` for
  self-description.

## Versioning & migrations

`DOCUMENT_FORMAT_VERSION` lives in `src/engine/document/document.ts`. Breaking changes bump it and
add an entry to `MIGRATIONS` in `src/engine/format/doodle.ts` (keyed by the version being upgraded
*from*). Readers always migrate older documents forward in memory; unknown newer versions are
refused politely. Additive, backwards-compatible fields do not bump the version.

## Preview

`preview.png` is a small flattened composition (with paper) used by import views. Readers treat it
as optional and derived; it is never a source of truth.

## Library export archive

Desk → **Export library** produces a separate, documented directory-style ZIP per the Kovina Data
Storage Standard:

```
export-opendoodle-YYYY-MM-DD/
├── data.json          { schemaVersion: 1, app, appVersion, exportedAt,
│                        sketchbooks: [{ id, title, createdAt, updatedAt }],
│                        documents: [{ id, title, createdAt, updatedAt, sketchbookId, file }] }
├── assets/<id>.doodle  one .doodle per page
└── EXPORT.md           human-readable note
```

Import accepts this archive (validating `schemaVersion === 1`, parsing every `.doodle` before
writing anything, skipping damaged entries with a report) and single `.doodle` files. Imported
pages/sketchbooks receive new ids; duplicate imports are safe.
