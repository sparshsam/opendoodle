import type { InstrumentDefinition, InstrumentSettings } from '../instruments/types';
import { resolveSettings } from '../instruments/types';

export interface UserPreset {
  id: string;
  instrumentId: string;
  name: string;
  settings: InstrumentSettings;
  color?: string;
  createdAt: number;
}

/** Apply an instrument's built-in preset (id) to settings, keeping current values for unset keys. */
export function applyBuiltInPreset(
  def: InstrumentDefinition,
  presetId: string,
  current: InstrumentSettings,
): InstrumentSettings | null {
  const preset = def.presets.find((p) => p.id === presetId);
  if (!preset) return null;
  return resolveSettings(def, { ...current, ...preset.values });
}

export function applyUserPreset(
  def: InstrumentDefinition,
  preset: UserPreset,
  current: InstrumentSettings,
): InstrumentSettings {
  return resolveSettings(def, { ...current, ...preset.settings });
}
