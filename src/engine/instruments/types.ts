import type { RGB } from '../core/color';
import type { PaperDef } from '../content/papers';
import type { TileLayer } from '../surface/tile-layer';
import type { SymmetrySetting } from '../document/document';

export type FamilyId = 'dry' | 'ink' | 'marker' | 'wet' | 'spray' | 'eraser';

export type PointerType = 'mouse' | 'pen' | 'touch';

export interface InputPoint {
  x: number;
  y: number;
  /** 0–1 */
  pressure: number;
  /** Degrees, -90..90 */
  tiltX: number;
  tiltY: number;
  pointerType: PointerType;
  /** Milliseconds */
  t: number;
}

export interface InstrumentControl {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  unit?: 'px' | '%' | 'deg' | '';
}

export interface InstrumentPreset {
  id: string;
  name: string;
  values: Partial<InstrumentSettings>;
}

export type InstrumentSettings = Record<string, number>;

/** Internal tuning parameters for a material family — not user-facing. */
export type InstrumentParams = Record<string, number | string | boolean>;

export interface InstrumentDefinition {
  id: string;
  name: string;
  family: FamilyId;
  /** One-line material character shown in the pencil case. */
  description: string;
  glyph: string;
  keywords: string[];
  defaultColor: string;
  controls: InstrumentControl[];
  presets: InstrumentPreset[];
  params: InstrumentParams;
}

export interface InstrumentEnv {
  layer: TileLayer;
  paper: PaperDef;
  color: RGB;
  settings: InstrumentSettings;
  docWidth: number;
  docHeight: number;
  infinite: boolean;
  /** Record a tile's pre-mutation state for undo (idempotent). */
  touch: (tx: number, ty: number) => void;
}

export interface Dab {
  x: number;
  y: number;
  /** Smoothed pressure 0–1 */
  pressure: number;
  /** Smoothed speed px/ms */
  speed: number;
  tiltX: number;
  tiltY: number;
  dirX: number;
  dirY: number;
  /** Distance along stroke (document px) */
  dist: number;
  index: number;
  isFirst: boolean;
}

export interface StrokeRenderer {
  /** Distance in document px between dabs. */
  spacing(settings: InstrumentSettings): number;
  onDab(dab: Dab): void;
  onEnd?(last: Dab): void;
  onCancel?(): void;
}

export type RendererFactory = (env: InstrumentEnv, def: InstrumentDefinition) => StrokeRenderer;

export function sizeControl(defaultSize: number, max = 120): InstrumentControl {
  return { key: 'size', label: 'Size', min: 1, max, step: 1, default: defaultSize, unit: 'px' };
}

export function opacityControl(defaultOpacity = 1): InstrumentControl {
  return { key: 'opacity', label: 'Opacity', min: 0.05, max: 1, step: 0.05, default: defaultOpacity, unit: '%' };
}

export function defaultSettings(def: InstrumentDefinition): InstrumentSettings {
  const out: InstrumentSettings = {};
  for (const c of def.controls) out[c.key] = c.default;
  return out;
}

export function resolveSettings(
  def: InstrumentDefinition,
  partial: Partial<InstrumentSettings> | undefined,
): InstrumentSettings {
  const settings = defaultSettings(def);
  if (!partial) return settings;
  for (const c of def.controls) {
    const v = partial[c.key];
    if (typeof v === 'number' && Number.isFinite(v)) {
      settings[c.key] = Math.min(c.max, Math.max(c.min, v));
    }
  }
  return settings;
}

/** Effective symmetry transforms for a point/direction around the page centre. */
export function symmetryTransforms(
  symmetry: SymmetrySetting,
  width: number,
  height: number,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
): { x: number; y: number; dirX: number; dirY: number }[] {
  const cx = width / 2;
  const cy = height / 2;
  if (symmetry.mode === 'off') return [{ x, y, dirX, dirY }];
  if (symmetry.mode === 'vertical') {
    return [
      { x, y, dirX, dirY },
      { x: 2 * cx - x, y, dirX: -dirX, dirY },
    ];
  }
  if (symmetry.mode === 'horizontal') {
    return [
      { x, y, dirX, dirY },
      { x, y: 2 * cy - y, dirX, dirY: -dirY },
    ];
  }
  const n = Math.max(2, Math.min(12, Math.round(symmetry.segments)));
  const out: { x: number; y: number; dirX: number; dirY: number }[] = [];
  for (let k = 0; k < n; k++) {
    const a = (k * Math.PI * 2) / n;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const dx = x - cx;
    const dy = y - cy;
    out.push({
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos,
      dirX: dirX * cos - dirY * sin,
      dirY: dirX * sin + dirY * cos,
    });
  }
  return out;
}
