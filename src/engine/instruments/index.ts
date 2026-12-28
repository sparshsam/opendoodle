import { STATIONERY } from './catalogue';
import { StrokeSession } from './stroke';
import { createDryRenderer } from './dry';
import { createEraserRenderer } from './eraser';
import { createInkRenderer } from './ink';
import { createMarkerRenderer } from './marker';
import { createSprayRenderer } from './spray';
import { createWetRenderer } from './wet';
import type {
  FamilyId,
  InstrumentDefinition,
  InstrumentEnv,
  InstrumentSettings,
  RendererFactory,
  StrokeRenderer,
} from './types';

export * from './types';
export { StrokeSession } from './stroke';
export { STATIONERY } from './catalogue';
export type { DryParams } from './dry';
export type { InkParams } from './ink';
export type { MarkerParams } from './marker';
export type { WetParams } from './wet';
export type { SprayParams } from './spray';
export type { EraserParams } from './eraser';

export const FAMILY_LABELS: Record<FamilyId, { label: string; blurb: string }> = {
  dry: { label: 'Dry Media', blurb: 'Graphite, pastel, charcoal and chalk' },
  ink: { label: 'Ink & Pen', blurb: 'Nibs, liners and brush pens' },
  marker: { label: 'Markers', blurb: 'Chisel tips that layer and glow' },
  wet: { label: 'Wet Paint', blurb: 'Watercolour, acrylic and oil' },
  spray: { label: 'Airbrush', blurb: 'Soft atomised mist' },
  eraser: { label: 'Erasers', blurb: 'Hard, soft and kneaded' },
};

export const FAMILY_ORDER: FamilyId[] = ['dry', 'ink', 'marker', 'wet', 'spray', 'eraser'];

const FACTORIES: Record<FamilyId, RendererFactory> = {
  dry: createDryRenderer,
  ink: createInkRenderer,
  marker: createMarkerRenderer,
  wet: createWetRenderer,
  spray: createSprayRenderer,
  eraser: createEraserRenderer,
};

const registry = new Map<string, InstrumentDefinition>();
for (const def of STATIONERY) registry.set(def.id, def);

export function getInstrument(id: string): InstrumentDefinition {
  return registry.get(id) ?? STATIONERY[0];
}

export function hasInstrument(id: string): boolean {
  return registry.has(id);
}

export function listInstruments(): InstrumentDefinition[] {
  return [...registry.values()];
}

export function listByFamily(family: FamilyId): InstrumentDefinition[] {
  return listInstruments().filter((d) => d.family === family);
}

/** Register a new instrument at runtime — the extension point for new supplies. */
export function registerInstrument(def: InstrumentDefinition, factory?: RendererFactory): void {
  registry.set(def.id, def);
  if (factory) FACTORIES[def.family] = factory;
}

export function createRendererFor(env: InstrumentEnv, def: InstrumentDefinition): StrokeRenderer {
  const factory = FACTORIES[def.family];
  if (!factory) throw new Error(`Unknown instrument family: ${def.family}`);
  return factory(env, def);
}

export function smudgeAffinity(def: InstrumentDefinition): number {
  const v = def.params.smudgeAffinity;
  if (typeof v === 'number') return v;
  if (def.family === 'eraser') return 0.5;
  if (def.family === 'wet') return 0.85;
  if (def.family === 'ink' || def.family === 'marker') return 0.15;
  return 0.4;
}

export interface StrokeRequest {
  env: InstrumentEnv;
  instrumentId: string;
  settings?: Partial<InstrumentSettings>;
  symmetry?: import('../document/document').SymmetrySetting;
}

/** Convenience factory used by UI, tools and tests. */
export function createStrokeSession(request: StrokeRequest): StrokeSession {
  const def = getInstrument(request.instrumentId);
  const settings = {
    ...Object.fromEntries(def.controls.map((c) => [c.key, c.default])),
    ...(request.settings ?? {}),
  } as InstrumentSettings;
  const env: InstrumentEnv = { ...request.env, settings };
  return new StrokeSession({
    def,
    env,
    settings,
    symmetry: request.symmetry ?? { mode: 'off', segments: 6 },
    createRenderer: createRendererFor,
  });
}
