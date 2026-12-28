import { hexToRgb, rgbToHex } from '../../engine/core/color';
import { uid } from '../../engine/core/ids';
import type { Vec2 } from '../../engine/core/geometry';
import { getPaper } from '../../engine/content/papers';
import { paletteForInstrument, getPalette } from '../../engine/content/palettes';
import {
  applyBuiltInPreset,
  applyUserPreset,
  type UserPreset,
} from '../../engine/content/presets';
import {
  createStrokeSession,
  defaultSettings,
  getInstrument,
  type InstrumentEnv,
  type InstrumentSettings,
  type InputPoint,
  type PointerType,
  StrokeSession,
} from '../../engine/instruments';
import {
  DocumentController,
  type ChangeEvent,
  type Transaction,
} from '../../engine/document/controller';
import type { DoodleDocument, Layer, LayerKind } from '../../engine/document/document';
import { blendPixel, type LayerBlendMode } from '../../engine/surface/pixels';
import { getPaper as getPaperDef } from '../../engine/content/papers';
import { floodFill } from '../../engine/tools/fill';
import { drawShape, type ShapeType } from '../../engine/tools/shapes';
import { SmudgeSession } from '../../engine/tools/smudge';
import {
  clearSelection,
  copySelection,
  createLassoSelection,
  createRectSelection,
  liftSelection,
  selectionContains,
  stampBuffer,
  transformPoint,
  type PixelBuffer,
  type Selection,
  type SelectionTransform,
} from '../../engine/tools/selection';
import { snapToGuides } from '../../engine/tools/guides';
import {
  exportPngBytes,
  flattenDocument,
  downscaleImage,
  serializeDoodle,
  type ImageCodec,
} from '../../engine/format/doodle';
import { ArtworkRepository } from '../../engine/storage/repository';
import { AutosaveScheduler, type AutosaveStatus } from '../../engine/storage/autosave';
import { errorMessage } from '../errors';
import {
  docToScreen,
  fitViewport,
  pointerPressure,
  screenToDoc,
  zoomAt,
  type Viewport,
} from './viewport';

export type ToolId = 'draw' | 'select' | 'fill' | 'shape' | 'smudge' | 'ruler' | 'stencil' | 'eyedropper';
export type PanelId =
  | 'none'
  | 'case'
  | 'color'
  | 'size'
  | 'instrument'
  | 'layers'
  | 'paper'
  | 'more'
  | 'help'
  | 'symmetry';
export type SelectionTool = 'rect' | 'lasso';

export interface FloatingInfo {
  buffer: PixelBuffer;
  originX: number;
  originY: number;
  transform: SelectionTransform;
  layerId: string;
  /** True when the floating pixels came from paste (no source pixels were cleared). */
  pasted: boolean;
}

export interface ToastItem {
  id: number;
  text: string;
}

export interface LayerSummary {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: LayerBlendMode;
  kind: LayerKind;
  active: boolean;
}

export interface UiSnapshot {
  instrumentId: string;
  instrumentSettings: InstrumentSettings;
  color: string;
  paletteId: string;
  tool: ToolId;
  shapeType: ShapeType;
  shapeFill: boolean;
  shapeSides: number;
  smudgeSize: number;
  smudgeStrength: number;
  fillTolerance: number;
  fillGlobal: boolean;
  selectionTool: SelectionTool;
  hasSelection: boolean;
  hasFloating: boolean;
  hasClipboard: boolean;
  panel: PanelId;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  title: string;
  paperId: string;
  layers: LayerSummary[];
  activeLayerId: string;
  symmetryMode: 'off' | 'vertical' | 'horizontal' | 'radial';
  symmetrySegments: number;
  guideCount: number;
  saveStatus: AutosaveStatus;
  saveError: string | null;
  recovered: boolean;
  toasts: ToastItem[];
  zoomPercent: number;
  userPresets: UserPreset[];
  recentColors: string[];
  hintVisible: boolean;
  spaceDown: boolean;
  stageWidth: number;
  stageHeight: number;
  revision: number;
}

export interface ShapePreview {
  start: Vec2;
  end: Vec2;
}

export interface SelectPreview {
  mode: SelectionTool;
  start: Vec2;
  end: Vec2;
  points: Vec2[];
}

export interface GuidePreview {
  kind: 'ruler' | 'circle';
  start: Vec2;
  end: Vec2;
}

type Gesture =
  | { kind: 'stroke'; pointerId: number; tx: Transaction; session: StrokeSession; layerId: string }
  | { kind: 'smudge'; pointerId: number; tx: Transaction; session: SmudgeSession; layerId: string }
  | { kind: 'pan'; pointerId: number; lastX: number; lastY: number }
  | {
      kind: 'pinch';
      initialDist: number;
      initialScale: number;
      docAtStart: Vec2;
    }
  | { kind: 'shape'; pointerId: number; start: Vec2; end: Vec2 }
  | { kind: 'select-drag'; pointerId: number; mode: SelectionTool; start: Vec2; end: Vec2; points: Vec2[] }
  | {
      kind: 'float';
      pointerId: number;
      mode: 'move' | 'scale' | 'rotate';
      startDoc: Vec2;
      startTransform: SelectionTransform;
      centerDoc: Vec2;
      startDist: number;
      startAngle: number;
    }
  | { kind: 'guide'; pointerId: number; guideKind: 'ruler' | 'circle'; start: Vec2; end: Vec2 };

export interface FloatingHandles {
  corners: Vec2[];
  topCenter: Vec2;
  center: Vec2;
  rotate: Vec2;
}

export function floatingHandles(floating: FloatingInfo, rotateDistanceDoc: number): FloatingHandles {
  const b = floating.buffer;
  const o = { originX: floating.originX, originY: floating.originY };
  const t = floating.transform;
  const corners = [
    transformPoint(b, o.originX, o.originY, t, 0, 0),
    transformPoint(b, o.originX, o.originY, t, b.width, 0),
    transformPoint(b, o.originX, o.originY, t, b.width, b.height),
    transformPoint(b, o.originX, o.originY, t, 0, b.height),
  ];
  const center = transformPoint(b, o.originX, o.originY, t, b.width / 2, b.height / 2);
  const topCenter = transformPoint(b, o.originX, o.originY, t, b.width / 2, 0);
  const dx = topCenter.x - center.x;
  const dy = topCenter.y - center.y;
  const len = Math.hypot(dx, dy) || 1;
  const rotate = {
    x: topCenter.x + (dx / len) * rotateDistanceDoc,
    y: topCenter.y + (dy / len) * rotateDistanceDoc,
  };
  return { corners, topCenter, center, rotate };
}

export interface EditorControllerOptions {
  controller: DocumentController;
  repo: ArtworkRepository;
  codec: ImageCodec;
  recovered?: boolean;
}

export class EditorController {
  readonly controller: DocumentController;
  readonly repo: ArtworkRepository;
  readonly codec: ImageCodec;

  instrumentId = 'graphite';
  settingsByInstrument: Record<string, InstrumentSettings> = {};
  colorsByInstrument: Record<string, string> = {};
  paletteByInstrument: Record<string, string> = {};

  tool: ToolId = 'draw';
  shapeType: ShapeType = 'line';
  shapeFill = false;
  shapeSides = 5;
  smudgeSize = 28;
  smudgeStrength = 0.7;
  fillTolerance = 36;
  fillGlobal = false;
  selectionTool: SelectionTool = 'rect';
  panel: PanelId = 'none';

  selection: Selection | null = null;
  lassoOutline: Vec2[] | null = null;
  floating: FloatingInfo | null = null;
  private floatingTx: Transaction | null = null;
  clipboard: PixelBuffer | null = null;

  shapePreview: ShapePreview | null = null;
  selectPreview: SelectPreview | null = null;
  guidePreview: GuidePreview | null = null;
  hover: { x: number; y: number; type: PointerType } | null = null;
  spaceDown = false;
  hintVisible = false;
  recovered: boolean;
  revision = 0;

  private viewportValue: Viewport = { scale: 1, offsetX: 0, offsetY: 0, width: 800, height: 600, dpr: 1 };
  private fitted = false;
  private pointers = new Map<number, { x: number; y: number; type: string }>();
  private gesture: Gesture | null = null;
  private activePenId: number | null = null;
  private scratch = new Uint8ClampedArray(4);

  private autosave: AutosaveScheduler;
  private saveError: string | null = null;
  private cachedThumb: string | null = null;
  private lastThumbAt = 0;
  private savedOnce = false;

  private userPresets: UserPreset[] = [];
  private toasts: ToastItem[] = [];
  private toastCounter = 0;
  private toastTimers = new Set<ReturnType<typeof setTimeout>>();

  private stateListeners = new Set<() => void>();
  private canvasListeners = new Set<() => void>();
  private snapshot: UiSnapshot;
  private disposed = false;
  private unsubscribeDoc: () => void;
  private boundPageHide: () => void;
  private boundVisibility: () => void;

  constructor(opts: EditorControllerOptions) {
    this.controller = opts.controller;
    this.repo = opts.repo;
    this.codec = opts.codec;
    this.recovered = opts.recovered === true;
    const def = getInstrument(this.instrumentId);
    this.settingsByInstrument[this.instrumentId] = defaultSettings(def);
    this.colorsByInstrument[this.instrumentId] = def.defaultColor;
    this.hintVisible = this.isDocumentBlank();

    this.autosave = new AutosaveScheduler({
      save: async () => {
        try {
          await this.saveNow();
          this.saveError = null;
        } catch (error) {
          this.saveError = errorMessage(error, 'Autosave failed — your work is still on screen.');
          throw error;
        }
      },
      delay: 1200,
      maxInterval: 8000,
      isBlocked: () => !!this.floating || this.isStroking(),
      onStatus: () => {
        this.emitState();
      },
    });

    this.unsubscribeDoc = this.controller.onChange((event) => this.onDocChange(event));

    this.boundPageHide = () => this.handlePageHide();
    this.boundVisibility = () => {
      if (document.visibilityState === 'hidden') this.handlePageHide();
    };
    if (typeof window !== 'undefined') window.addEventListener('pagehide', this.boundPageHide);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.boundVisibility);

    void this.repo
      .getSetting<UserPreset[]>('userPresets', [])
      .then((presets) => {
        if (Array.isArray(presets)) {
          this.userPresets = presets.filter((p) => p && typeof p.id === 'string' && typeof p.instrumentId === 'string');
          this.emitState();
        }
      })
      .catch(() => {});

    this.snapshot = this.buildSnapshot();
  }

  // --- React / renderer subscriptions -------------------------------------

  get doc(): DoodleDocument {
    return this.controller.doc;
  }

  getLayer(id: string): Layer | null {
    return this.controller.getLayer(id);
  }

  get viewport(): Viewport {
    return this.viewportValue;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  };

  getSnapshot = (): UiSnapshot => this.snapshot;

  onCanvasInvalidate(listener: () => void): () => void {
    this.canvasListeners.add(listener);
    return () => this.canvasListeners.delete(listener);
  }

  invalidateCanvas(): void {
    for (const listener of this.canvasListeners) listener();
  }

  private emitState(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of [...this.stateListeners]) listener();
  }

  private isStroking(): boolean {
    return this.gesture?.kind === 'stroke' || this.gesture?.kind === 'smudge';
  }

  private isDocumentBlank(): boolean {
    return this.doc.layers.every((l) => l.tiles.tiles.size === 0 || [...l.tiles.tiles.values()].every((t) => t.empty));
  }

  currentSettings(): InstrumentSettings {
    const def = getInstrument(this.instrumentId);
    if (!this.settingsByInstrument[this.instrumentId]) {
      this.settingsByInstrument[this.instrumentId] = defaultSettings(def);
    }
    return this.settingsByInstrument[this.instrumentId];
  }

  currentColor(): string {
    const def = getInstrument(this.instrumentId);
    return this.colorsByInstrument[this.instrumentId] ?? def.defaultColor;
  }

  private buildSnapshot(): UiSnapshot {
    const doc = this.doc;
    const settings = this.currentSettings();
    return {
      instrumentId: this.instrumentId,
      instrumentSettings: { ...settings },
      color: this.currentColor(),
      paletteId: doc.paletteId,
      tool: this.tool,
      shapeType: this.shapeType,
      shapeFill: this.shapeFill,
      shapeSides: this.shapeSides,
      smudgeSize: this.smudgeSize,
      smudgeStrength: this.smudgeStrength,
      fillTolerance: this.fillTolerance,
      fillGlobal: this.fillGlobal,
      selectionTool: this.selectionTool,
      hasSelection: !!this.selection,
      hasFloating: !!this.floating,
      hasClipboard: !!this.clipboard,
      panel: this.panel,
      canUndo: this.controller.history.canUndo && !this.floating,
      canRedo: this.controller.history.canRedo && !this.floating,
      undoLabel: this.controller.history.undoLabel,
      redoLabel: this.controller.history.redoLabel,
      title: doc.title,
      paperId: doc.paperId,
      layers: doc.layers.map((l) => ({
        id: l.id,
        name: l.name,
        visible: l.visible,
        locked: l.locked,
        opacity: l.opacity,
        blendMode: l.blendMode,
        kind: l.kind,
        active: l.id === doc.activeLayerId,
      })),
      activeLayerId: doc.activeLayerId,
      symmetryMode: doc.symmetry.mode,
      symmetrySegments: doc.symmetry.segments,
      guideCount: doc.guides.length,
      saveStatus: this.autosave.currentStatus,
      saveError: this.saveError,
      recovered: this.recovered,
      toasts: [...this.toasts],
      zoomPercent: Math.round(this.viewportValue.scale * 100),
      userPresets: [...this.userPresets],
      recentColors: [...doc.recentColors],
      hintVisible: this.hintVisible,
      spaceDown: this.spaceDown,
      stageWidth: this.viewportValue.width,
      stageHeight: this.viewportValue.height,
      revision: this.revision,
    };
  }

  // --- Autosave -------------------------------------------------------------

  private onDocChange(event: ChangeEvent): void {
    if (this.disposed) return;
    this.revision += 1;
    if (event.kind === 'pixels' || event.kind === 'history') this.hintVisible = false;
    if (event.kind === 'paper') {
      void this.repo.setSetting('lastPaper', this.doc.paperId).catch(() => {});
    }
    this.emitState();
    this.autosave.markDirty();
    this.invalidateCanvas();
  }

  private handlePageHide(): void {
    if (this.floating) this.endFloating();
    if (this.isStroking()) return;
    if (this.autosave.currentStatus === 'dirty') this.autosave.flushBestEffort();
  }

  private async makeThumb(): Promise<string | null> {
    const now = Date.now();
    if (this.cachedThumb && now - this.lastThumbAt < 4000) return this.cachedThumb;
    if (typeof document === 'undefined') return this.cachedThumb;
    try {
      const flat = flattenDocument(this.doc, { includePaper: true });
      const thumb = downscaleImage(flat, 280);
      const canvas = document.createElement('canvas');
      canvas.width = thumb.width;
      canvas.height = thumb.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return this.cachedThumb;
      ctx.putImageData(new ImageData(new Uint8ClampedArray(thumb.data), thumb.width, thumb.height), 0, 0);
      const url = canvas.toDataURL('image/png');
      this.cachedThumb = url;
      this.lastThumbAt = now;
      return url;
    } catch {
      return this.cachedThumb;
    }
  }

  private async saveNow(): Promise<void> {
    if (this.disposed) return;
    const doc = this.doc;
    const thumb = await this.makeThumb();
    const record = await this.repo.saveDocument(doc, { thumb: thumb ?? this.cachedThumb, clearRecovery: false });
    this.cachedThumb = record.thumb;
    await this.repo.driver.setRecovery({
      documentId: doc.id,
      title: doc.title,
      archive: record.archive,
      savedAt: record.updatedAt,
    });
    this.savedOnce = true;
  }

  /** Force an immediate save (used by tests and explicit flows). */
  async flushSave(): Promise<void> {
    if (this.floating) this.endFloating();
    await this.autosave.flush();
  }

  get hasSaved(): boolean {
    return this.savedOnce;
  }

  dispose(): void {
    if (this.disposed) return;
    if (this.floating) this.endFloating();
    this.disposed = true;
    if (typeof window !== 'undefined') window.removeEventListener('pagehide', this.boundPageHide);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.boundVisibility);
    this.unsubscribeDoc();
    this.autosave.flushBestEffort();
    this.autosave.dispose();
    for (const t of this.toastTimers) clearTimeout(t);
    this.toastTimers.clear();
    this.stateListeners.clear();
    this.canvasListeners.clear();
  }

  // --- Toasts / panels --------------------------------------------------------

  toast(text: string): void {
    this.toastCounter += 1;
    const id = this.toastCounter;
    this.toasts = [...this.toasts.slice(-2), { id, text }];
    this.emitState();
    const timer = setTimeout(() => {
      this.toastTimers.delete(timer);
      this.toasts = this.toasts.filter((t) => t.id !== id);
      this.emitState();
    }, 3200);
    this.toastTimers.add(timer);
  }

  openPanel(panel: PanelId): void {
    this.panel = panel;
    this.emitState();
  }

  closePanel(): void {
    if (this.panel === 'none') return;
    this.panel = 'none';
    this.emitState();
  }

  dismissRecovery(): void {
    this.recovered = false;
    this.emitState();
  }

  setSpaceDown(down: boolean): void {
    if (this.spaceDown === down) return;
    this.spaceDown = down;
    this.emitState();
    this.invalidateCanvas();
  }

  // --- Instruments / color / presets ---------------------------------------

  selectInstrument(id: string): void {
    if (this.floating) this.endFloating();
    const def = getInstrument(id);
    this.instrumentId = id;
    if (!this.settingsByInstrument[id]) this.settingsByInstrument[id] = defaultSettings(def);
    if (!this.colorsByInstrument[id]) this.colorsByInstrument[id] = def.defaultColor;
    const paletteId = this.paletteByInstrument[id] ?? paletteForInstrument(id);
    this.paletteByInstrument[id] = paletteId;
    if (this.doc.paletteId !== paletteId) this.controller.setPalette(paletteId);
    if (this.tool !== 'draw') this.tool = 'draw';
    this.panel = 'none';
    this.emitState();
    this.invalidateCanvas();
  }

  setTool(tool: ToolId): void {
    if (this.floating && tool !== 'select') this.endFloating();
    this.tool = tool;
    this.shapePreview = null;
    this.selectPreview = null;
    this.guidePreview = null;
    this.emitState();
    this.invalidateCanvas();
  }

  updateSetting(key: string, value: number): void {
    const def = getInstrument(this.instrumentId);
    const control = def.controls.find((c) => c.key === key);
    const clamped = control ? Math.min(control.max, Math.max(control.min, value)) : value;
    this.settingsByInstrument[this.instrumentId] = { ...this.currentSettings(), [key]: clamped };
    this.emitState();
    this.invalidateCanvas();
  }

  nudgeSize(delta: number): void {
    const size = this.currentSettings().size ?? 4;
    this.updateSetting('size', size + delta);
  }

  setColor(hex: string): void {
    const normalized = /^#[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : null;
    if (!normalized) return;
    this.colorsByInstrument[this.instrumentId] = normalized;
    this.controller.addRecentColor(normalized);
    this.emitState();
    this.invalidateCanvas();
  }

  setPalette(id: string): void {
    this.paletteByInstrument[this.instrumentId] = id;
    if (this.doc.paletteId !== id) this.controller.setPalette(id);
    this.emitState();
  }

  applyBuiltInPresetById(presetId: string): void {
    const def = getInstrument(this.instrumentId);
    const next = applyBuiltInPreset(def, presetId, this.currentSettings());
    if (!next) return;
    this.settingsByInstrument[this.instrumentId] = next;
    this.emitState();
    this.invalidateCanvas();
  }

  applyUserPresetById(presetId: string): void {
    const preset = this.userPresets.find((p) => p.id === presetId);
    if (!preset) return;
    const def = getInstrument(this.instrumentId);
    this.settingsByInstrument[this.instrumentId] = applyUserPreset(def, preset, this.currentSettings());
    if (preset.color && /^#[0-9a-f]{6}$/i.test(preset.color)) {
      this.colorsByInstrument[this.instrumentId] = preset.color.toLowerCase();
    }
    this.emitState();
    this.invalidateCanvas();
  }

  async saveUserPreset(name: string): Promise<void> {
    const preset: UserPreset = {
      id: uid('preset'),
      instrumentId: this.instrumentId,
      name: name.trim().slice(0, 48) || 'My preset',
      settings: { ...this.currentSettings() },
      color: this.currentColor(),
      createdAt: Date.now(),
    };
    this.userPresets = [preset, ...this.userPresets].slice(0, 60);
    try {
      await this.repo.setSetting('userPresets', this.userPresets);
    } catch (error) {
      this.toast(errorMessage(error, 'Could not save that preset.'));
    }
    this.emitState();
  }

  async deleteUserPreset(id: string): Promise<void> {
    this.userPresets = this.userPresets.filter((p) => p.id !== id);
    try {
      await this.repo.setSetting('userPresets', this.userPresets);
    } catch {
      // ignore persistence failure for preset deletion
    }
    this.emitState();
  }

  resetInstrument(): void {
    const def = getInstrument(this.instrumentId);
    this.settingsByInstrument[this.instrumentId] = defaultSettings(def);
    this.colorsByInstrument[this.instrumentId] = def.defaultColor;
    this.emitState();
    this.invalidateCanvas();
  }

  // --- Tool option setters -------------------------------------------------------

  setSelectionTool(mode: SelectionTool): void {
    this.selectionTool = mode;
    this.emitState();
  }
  setShapeType(type: ShapeType): void {
    this.shapeType = type;
    this.emitState();
  }
  setShapeFill(fill: boolean): void {
    this.shapeFill = fill;
    this.emitState();
  }
  setShapeSides(sides: number): void {
    this.shapeSides = Math.max(3, Math.min(12, Math.round(sides)));
    this.emitState();
  }
  setSmudgeSize(size: number): void {
    this.smudgeSize = Math.max(6, Math.min(120, size));
    this.emitState();
  }
  setSmudgeStrength(strength: number): void {
    this.smudgeStrength = Math.max(0.1, Math.min(1, strength));
    this.emitState();
  }
  setFillTolerance(tolerance: number): void {
    this.fillTolerance = Math.max(0, Math.min(200, tolerance));
    this.emitState();
  }
  setFillGlobal(global: boolean): void {
    this.fillGlobal = global;
    this.emitState();
  }

  // --- Document properties via toolbar ----------------------------------------

  setTitle(title: string): void {
    this.controller.setTitle(title);
  }

  setPaper(paperId: string): void {
    this.controller.setPaper(paperId);
  }

  clearGuides(): void {
    for (const guide of [...this.doc.guides]) this.controller.removeGuide(guide.id);
  }

  setSymmetryMode(mode: 'off' | 'vertical' | 'horizontal' | 'radial'): void {
    this.controller.setSymmetry({ mode, segments: this.doc.symmetry.segments });
    this.invalidateCanvas();
  }

  setSymmetrySegments(segments: number): void {
    const n = Math.max(2, Math.min(12, Math.round(segments)));
    this.controller.setSymmetry({ mode: this.doc.symmetry.mode, segments: n });
    this.invalidateCanvas();
  }

  // --- Viewport ---------------------------------------------------------------

  setStageSize(width: number, height: number, dpr: number): void {
    const prev = this.viewportValue;
    const next: Viewport = { scale: prev.scale, offsetX: prev.offsetX, offsetY: prev.offsetY, width, height, dpr };
    if (this.fitted) {
      next.offsetX += (width - prev.width) / 2;
      next.offsetY += (height - prev.height) / 2;
    }
    this.viewportValue = next;
    if (!this.fitted && width > 0 && height > 0) {
      this.fitView(false);
    }
    this.invalidateCanvas();
  }

  fitView(emit = true): void {
    const vp = this.viewportValue;
    if (vp.width <= 0 || vp.height <= 0) return;
    const fit = fitViewport(this.doc.canvas.width, this.doc.canvas.height, vp.width, vp.height, {
      maxScale: 1.5,
    });
    this.viewportValue = { ...vp, ...fit };
    this.fitted = true;
    this.invalidateCanvas();
    if (emit) this.emitState();
  }

  zoomBy(factor: number, screenX?: number, screenY?: number): void {
    const vp = this.viewportValue;
    const cx = screenX ?? vp.width / 2;
    const cy = screenY ?? vp.height / 2;
    const next = zoomAt(vp, factor, cx, cy);
    this.viewportValue = { ...vp, ...next };
    this.invalidateCanvas();
    this.emitState();
  }

  panBy(dx: number, dy: number): void {
    const vp = this.viewportValue;
    this.viewportValue = { ...vp, offsetX: vp.offsetX + dx, offsetY: vp.offsetY + dy };
    this.invalidateCanvas();
  }

  wheel(e: { deltaX: number; deltaY: number; deltaMode: number; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; clientX: number; clientY: number }, rect: DOMRect): void {
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    if (e.ctrlKey || e.metaKey) {
      const factor = Math.exp(-e.deltaY * 0.0022);
      this.zoomBy(factor, localX, localY);
      return;
    }
    // Mouse wheels report chunky integer deltas; trackpads send small pixel deltas.
    const looksLikeMouseWheel =
      e.deltaMode !== 0 || (Math.abs(e.deltaY) >= 40 && Number.isInteger(e.deltaY) && Math.abs(e.deltaX) < 1);
    if (looksLikeMouseWheel && !e.shiftKey) {
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      this.zoomBy(factor, localX, localY);
    } else {
      this.panBy(-e.deltaX - (e.shiftKey ? e.deltaY : 0), e.shiftKey ? 0 : -e.deltaY);
    }
  }

  // --- Pointer input -----------------------------------------------------------

  private localPoint(e: { clientX: number; clientY: number }, rect: DOMRect): { x: number; y: number } {
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private toDoc(e: { clientX: number; clientY: number }, rect: DOMRect): Vec2 {
    const local = this.localPoint(e, rect);
    return screenToDoc(this.viewportValue, local.x, local.y);
  }

  private normalizePointerType(type: string): PointerType {
    return type === 'pen' ? 'pen' : type === 'touch' ? 'touch' : 'mouse';
  }

  private makeInputPoint(e: PointerEvent, docPt: Vec2): InputPoint {
    return {
      x: docPt.x,
      y: docPt.y,
      pressure: pointerPressure(e),
      tiltX: e.pointerType === 'pen' ? e.tiltX ?? 0 : 0,
      tiltY: e.pointerType === 'pen' ? e.tiltY ?? 0 : 0,
      pointerType: this.normalizePointerType(e.pointerType),
      t: e.timeStamp || performance.now(),
    };
  }

  private snapPoint(point: Vec2): Vec2 {
    if (this.doc.guides.length === 0) return point;
    return snapToGuides(this.doc.guides, point, 16 / this.viewportValue.scale);
  }

  private drawableLayer(): Layer | null {
    const layer = this.controller.activeLayer;
    if (!layer) return null;
    if (layer.locked || layer.kind !== 'paint' || !layer.visible) return null;
    return layer;
  }

  private fillableLayer(): Layer | null {
    const active = this.drawableLayer();
    if (active) return active;
    for (let i = this.doc.layers.length - 1; i >= 0; i--) {
      const l = this.doc.layers[i];
      if (l.visible && !l.locked && l.kind === 'paint') return l;
    }
    return null;
  }

  /** Composite color of all visible layers at a document point. */
  sampleComposite(x: number, y: number): { r: number; g: number; b: number; a: number } {
    this.scratch.fill(0);
    for (const layer of this.doc.layers) {
      if (!layer.visible || layer.opacity <= 0) continue;
      const px = layer.tiles.readPixel(x, y);
      if (px.a <= 0) continue;
      blendPixel(this.scratch, 0, px.r, px.g, px.b, px.a * layer.opacity, layer.blendMode);
    }
    return {
      r: this.scratch[0],
      g: this.scratch[1],
      b: this.scratch[2],
      a: this.scratch[3] / 255,
    };
  }

  pointerDown(e: PointerEvent, rect: DOMRect): void {
    if (this.disposed) return;
    const local = this.localPoint(e, rect);
    if (e.pointerType === 'touch' && this.activePenId !== null) return; // palm rejection
    this.hover = null;
    this.pointers.set(e.pointerId, { x: local.x, y: local.y, type: e.pointerType });

    if (e.button === 1 || this.spaceDown) {
      this.gesture = { kind: 'pan', pointerId: e.pointerId, lastX: local.x, lastY: local.y };
      return;
    }

    if (this.pointers.size >= 2) {
      this.cancelGesture();
      const pts = [...this.pointers.values()];
      const [a, b] = pts;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      this.gesture = {
        kind: 'pinch',
        initialDist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
        initialScale: this.viewportValue.scale,
        docAtStart: screenToDoc(this.viewportValue, mid.x, mid.y),
      };
      return;
    }

    if (e.pointerType === 'pen') this.activePenId = e.pointerId;
    const docPt = this.toDoc(e, rect);

    if (this.floating) {
      const hit = this.hitFloating(docPt);
      if (hit) {
        this.startFloatGesture(e.pointerId, hit, docPt);
        return;
      }
      this.endFloating();
    }

    switch (this.tool) {
      case 'draw': {
        const layer = this.drawableLayer();
        if (!layer) {
          this.toast(
            this.controller.activeLayer?.kind === 'lineart'
              ? 'The line-art layer is locked — pick a color layer to draw.'
              : 'This layer is locked or hidden — choose a paint layer to draw.',
          );
          return;
        }
        const tx = this.controller.beginTransaction('Stroke');
        const def = getInstrument(this.instrumentId);
        const settings = this.currentSettings();
        const env: InstrumentEnv = {
          layer: layer.tiles,
          paper: getPaper(this.doc.paperId),
          color: hexToRgb(this.currentColor()),
          settings,
          docWidth: this.doc.canvas.width,
          docHeight: this.doc.canvas.height,
          infinite: this.doc.canvas.kind === 'infinite',
          touch: (tX, tY) => tx.touchTile(layer.id, tX, tY),
        };
        const session = createStrokeSession({
          env,
          instrumentId: def.id,
          settings,
          symmetry: this.doc.symmetry,
        });
        session.addPoint(this.makeInputPoint(e, this.snapPoint(docPt)));
        this.gesture = { kind: 'stroke', pointerId: e.pointerId, tx, session, layerId: layer.id };
        this.hintVisible = false;
        this.invalidateCanvas();
        return;
      }
      case 'smudge': {
        const layer = this.drawableLayer();
        if (!layer) {
          this.toast('This layer is locked — pick a paint layer to smudge.');
          return;
        }
        const tx = this.controller.beginTransaction('Smudge');
        const session = new SmudgeSession({
          layer: layer.tiles,
          size: this.smudgeSize,
          strength: this.smudgeStrength,
          touch: (tX, tY) => tx.touchTile(layer.id, tX, tY),
        });
        session.addPoint(docPt.x, docPt.y);
        this.gesture = { kind: 'smudge', pointerId: e.pointerId, tx, session, layerId: layer.id };
        this.hintVisible = false;
        return;
      }
      case 'fill': {
        const layer = this.fillableLayer();
        if (!layer) {
          this.toast('Unlock a paint layer to fill it with color.');
          return;
        }
        const tx = this.controller.beginTransaction('Fill');
        const result = floodFill({
          layer: layer.tiles,
          getSource: (x, y) => this.compositeAsRgba(x, y),
          x: Math.floor(docPt.x),
          y: Math.floor(docPt.y),
          color: hexToRgb(this.currentColor()),
          tolerance: this.fillTolerance,
          contiguous: !this.fillGlobal,
          expand: 1,
          bounds:
            this.doc.canvas.kind === 'infinite'
              ? { x: Math.floor(docPt.x) - 1500, y: Math.floor(docPt.y) - 1500, width: 3000, height: 3000 }
              : undefined,
          touch: (tX, tY) => tx.touchTile(layer.id, tX, tY),
        });
        const committed = result.changed ? tx.commit('tool', 'pixels') : tx.cancel() ?? false;
        if (!committed) this.toast('Nothing to fill here.');
        if (layer.id !== this.doc.activeLayerId) {
          this.controller.setActiveLayer(layer.id);
        }
        this.hintVisible = false;
        return;
      }
      case 'eyedropper': {
        const px = this.sampleComposite(docPt.x, docPt.y);
        if (px.a > 0.02) {
          this.setColor(rgbToHex({ r: px.r, g: px.g, b: px.b }));
          this.setTool('draw');
        } else {
          this.toast('Nothing to pick up here yet.');
        }
        return;
      }
      case 'shape': {
        this.gesture = { kind: 'shape', pointerId: e.pointerId, start: docPt, end: docPt };
        this.shapePreview = { start: docPt, end: docPt };
        this.invalidateCanvas();
        return;
      }
      case 'select': {
        if (this.selection && !this.floating && selectionContains(this.selection, docPt.x, docPt.y)) {
          this.liftSelectionForTransform();
          if (this.floating) {
            this.startFloatGesture(e.pointerId, 'inside', docPt);
            return;
          }
        }
        this.gesture = {
          kind: 'select-drag',
          pointerId: e.pointerId,
          mode: this.selectionTool,
          start: docPt,
          end: docPt,
          points: [docPt],
        };
        this.selectPreview = { mode: this.selectionTool, start: docPt, end: docPt, points: [docPt] };
        this.invalidateCanvas();
        return;
      }
      case 'ruler':
      case 'stencil': {
        const guideKind = this.tool === 'ruler' ? 'ruler' : 'circle';
        this.gesture = { kind: 'guide', pointerId: e.pointerId, guideKind, start: docPt, end: docPt };
        this.guidePreview = { kind: guideKind, start: docPt, end: docPt };
        this.invalidateCanvas();
        return;
      }
    }
  }

  private compositeAsRgba(x: number, y: number) {
    const px = this.sampleComposite(x, y);
    return { r: px.r, g: px.g, b: px.b, a: px.a };
  }

  pointerMove(e: PointerEvent, rect: DOMRect): void {
    if (this.disposed) return;
    const local = this.localPoint(e, rect);
    const tracked = this.pointers.get(e.pointerId);
    if (tracked) {
      tracked.x = local.x;
      tracked.y = local.y;
    }
    const g = this.gesture;
    if (g?.kind === 'pinch') {
      if (this.pointers.size < 2) return;
      const pts = [...this.pointers.values()];
      const [a, b] = pts;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const d = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const scale = Math.min(16, Math.max(0.04, g.initialScale * (d / g.initialDist)));
      this.viewportValue = {
        ...this.viewportValue,
        scale,
        offsetX: mid.x - g.docAtStart.x * scale,
        offsetY: mid.y - g.docAtStart.y * scale,
      };
      this.invalidateCanvas();
      return;
    }
    if (g?.kind === 'pan') {
      if (g.pointerId !== e.pointerId) return;
      this.panBy(local.x - g.lastX, local.y - g.lastY);
      g.lastX = local.x;
      g.lastY = local.y;
      return;
    }
    const docPt = this.toDoc(e, rect);
    if (!g) {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
        this.hover = { x: docPt.x, y: docPt.y, type: this.normalizePointerType(e.pointerType) };
        if (this.tool === 'draw') this.invalidateCanvas();
      }
      return;
    }
    if (g.pointerId !== e.pointerId) return;

    switch (g.kind) {
      case 'stroke': {
        const events: PointerEvent[] =
          typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
        const list = events.length > 0 ? events : [e];
        for (const ce of list) {
          const pt = this.snapPoint(this.toDoc(ce, rect));
          g.session.addPoint(this.makeInputPoint(ce, pt));
        }
        this.invalidateCanvas();
        return;
      }
      case 'smudge': {
        g.session.addPoint(docPt.x, docPt.y);
        this.invalidateCanvas();
        return;
      }
      case 'shape': {
        g.end = docPt;
        this.shapePreview = { start: g.start, end: docPt };
        this.invalidateCanvas();
        return;
      }
      case 'select-drag': {
        g.end = docPt;
        if (g.mode === 'lasso') {
          const last = g.points[g.points.length - 1];
          if (Math.hypot(docPt.x - last.x, docPt.y - last.y) > 3 / this.viewportValue.scale) {
            g.points.push(docPt);
          }
        }
        this.selectPreview = { mode: g.mode, start: g.start, end: g.end, points: g.points };
        this.invalidateCanvas();
        return;
      }
      case 'float': {
        if (!this.floating) return;
        const t = this.floating.transform;
        if (g.mode === 'move') {
          t.dx = g.startTransform.dx + (docPt.x - g.startDoc.x);
          t.dy = g.startTransform.dy + (docPt.y - g.startDoc.y);
        } else if (g.mode === 'scale') {
          const distNow = Math.max(1, Math.hypot(docPt.x - g.centerDoc.x, docPt.y - g.centerDoc.y));
          const ratio = distNow / g.startDist;
          const sx = Math.min(12, Math.max(0.05, g.startTransform.scaleX * ratio));
          const sy = Math.min(12, Math.max(0.05, g.startTransform.scaleY * ratio));
          t.scaleX = sx;
          t.scaleY = sy;
        } else {
          const angle = Math.atan2(docPt.y - g.centerDoc.y, docPt.x - g.centerDoc.x);
          t.rotation = g.startTransform.rotation + (angle - g.startAngle);
        }
        this.invalidateCanvas();
        return;
      }
      case 'guide': {
        g.end = docPt;
        this.guidePreview = { kind: g.guideKind, start: g.start, end: docPt };
        this.invalidateCanvas();
        return;
      }
    }
  }

  pointerUp(e: PointerEvent, rect: DOMRect): void {
    if (this.disposed) return;
    this.pointers.delete(e.pointerId);
    if (this.activePenId === e.pointerId) this.activePenId = null;
    const g = this.gesture;
    if (!g) return;
    if (g.kind === 'pinch') {
      if (this.pointers.size < 2) {
        this.gesture = null;
        this.emitState();
      }
      return;
    }
    if (g.pointerId !== e.pointerId) return;
    this.gesture = null;
    switch (g.kind) {
      case 'stroke': {
        try {
          g.session.end();
          g.tx.commit('stroke', 'pixels');
        } catch (error) {
          g.tx.cancel();
          this.toast(errorMessage(error, 'That stroke could not be completed.'));
        }
        this.invalidateCanvas();
        return;
      }
      case 'smudge': {
        g.tx.commit('tool', 'pixels');
        this.invalidateCanvas();
        return;
      }
      case 'pan':
        return;
      case 'shape': {
        const end = this.toDoc(e, rect);
        this.shapePreview = null;
        if (Math.hypot(end.x - g.start.x, end.y - g.start.y) >= 3) {
          this.commitShape(g.start, end);
        }
        this.invalidateCanvas();
        return;
      }
      case 'select-drag': {
        const end = this.toDoc(e, rect);
        this.selectPreview = null;
        let sel: Selection | null = null;
        if (g.mode === 'rect') {
          if (Math.hypot(end.x - g.start.x, end.y - g.start.y) >= 2) {
            sel = createRectSelection(g.start, end, this.doc.canvas.width, this.doc.canvas.height, this.doc.canvas.kind === 'infinite');
          }
        } else {
          const pts = g.points.length > 2 ? g.points : [...g.points, end];
          sel = createLassoSelection(pts, this.doc.canvas.width, this.doc.canvas.height, this.doc.canvas.kind === 'infinite');
        }
        this.selection = sel;
        this.lassoOutline = sel && g.mode === 'lasso' ? g.points : null;
        this.emitState();
        this.invalidateCanvas();
        return;
      }
      case 'float': {
        this.emitState();
        this.invalidateCanvas();
        return;
      }
      case 'guide': {
        const end = this.toDoc(e, rect);
        this.guidePreview = null;
        if (Math.hypot(end.x - g.start.x, end.y - g.start.y) >= 12) {
          if (g.guideKind === 'ruler') {
            this.controller.addGuide({ id: uid('guide'), kind: 'ruler', a: g.start, b: end });
            this.toast('Ruler placed — draw near it to snap along the edge.');
          } else {
            const rx = Math.abs(end.x - g.start.x) / 2;
            const ry = Math.abs(end.y - g.start.y) / 2;
            if (rx >= 4 && ry >= 4) {
              this.controller.addGuide({
                id: uid('guide'),
                kind: 'circle',
                center: { x: (g.start.x + end.x) / 2, y: (g.start.y + end.y) / 2 },
                rx,
                ry,
              });
              this.toast('Stencil placed — draw near its outline to follow the curve.');
            }
          }
          this.setTool('draw');
        }
        this.invalidateCanvas();
        return;
      }
    }
  }

  pointerCancel(e: PointerEvent, _rect?: DOMRect): void {
    if (this.disposed) return;
    this.pointers.delete(e.pointerId);
    if (this.activePenId === e.pointerId) this.activePenId = null;
    const g = this.gesture;
    if (g && 'pointerId' in g && g.pointerId !== e.pointerId) return;
    this.cancelGesture();
    this.gesture = null;
    this.emitState();
    this.invalidateCanvas();
  }

  pointerLeave(): void {
    if (this.hover) {
      this.hover = null;
      this.invalidateCanvas();
    }
  }

  private cancelGesture(): void {
    const g = this.gesture;
    if (!g) return;
    this.gesture = null;
    if (g.kind === 'stroke') {
      g.session.cancel();
      g.tx.cancel();
    } else if (g.kind === 'smudge') {
      g.tx.cancel();
    } else if (g.kind === 'shape') {
      this.shapePreview = null;
    } else if (g.kind === 'select-drag') {
      this.selectPreview = null;
    } else if (g.kind === 'guide') {
      this.guidePreview = null;
    }
    this.pointers.clear();
    this.activePenId = null;
  }

  // --- Shapes -----------------------------------------------------------------

  private commitShape(start: Vec2, end: Vec2): void {
    const layer = this.drawableLayer();
    if (!layer) {
      this.toast('This layer is locked — pick a paint layer to draw shapes.');
      return;
    }
    const tx = this.controller.beginTransaction('Shape');
    const def = getInstrument(this.instrumentId);
    const color = hexToRgb(this.currentColor());
    drawShape({
      layer: layer.tiles,
      width: this.doc.canvas.width,
      height: this.doc.canvas.height,
      infinite: this.doc.canvas.kind === 'infinite',
      paperId: this.doc.paperId,
      shape: { type: this.shapeType, start, end, sides: this.shapeSides },
      fill: this.shapeFill ? { color, alpha: 1 } : undefined,
      stroke:
        def.family === 'eraser'
          ? undefined
          : { instrumentId: def.id, settings: this.currentSettings(), color, symmetry: this.doc.symmetry },
      touch: (tX, tY) => tx.touchTile(layer.id, tX, tY),
    });
    const committed = tx.commit('tool', 'pixels');
    if (!committed) tx.cancel();
    this.hintVisible = false;
  }

  // --- Selection / floating transform -----------------------------------------

  private hitFloating(docPt: Vec2): 'inside' | 'corner' | 'rotate' | null {
    if (!this.floating) return null;
    const handles = floatingHandles(this.floating, 30 / this.viewportValue.scale);
    const tol = 16 / this.viewportValue.scale;
    if (Math.hypot(docPt.x - handles.rotate.x, docPt.y - handles.rotate.y) <= tol) return 'rotate';
    for (const c of handles.corners) {
      if (Math.hypot(docPt.x - c.x, docPt.y - c.y) <= tol) return 'corner';
    }
    // inside polygon of the four corners
    let s = 0;
    const sign = (a: Vec2, b: Vec2, p: Vec2) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    const corners = handles.corners;
    let pos = 0;
    let neg = 0;
    for (let i = 0; i < 4; i++) {
      const sv = sign(corners[i], corners[(i + 1) % 4], docPt);
      if (sv > 0) pos++;
      else if (sv < 0) neg++;
      s += sv;
    }
    if (pos === 4 || neg === 4) return 'inside';
    void s;
    return null;
  }

  private startFloatGesture(pointerId: number, hit: 'inside' | 'corner' | 'rotate', docPt: Vec2): void {
    if (!this.floating) return;
    const handles = floatingHandles(this.floating, 30 / this.viewportValue.scale);
    const centerDoc = handles.center;
    this.gesture = {
      kind: 'float',
      pointerId,
      mode: hit === 'inside' ? 'move' : hit === 'corner' ? 'scale' : 'rotate',
      startDoc: { x: docPt.x, y: docPt.y },
      startTransform: { ...this.floating.transform },
      centerDoc,
      startDist: Math.max(1, Math.hypot(docPt.x - centerDoc.x, docPt.y - centerDoc.y)),
      startAngle: Math.atan2(docPt.y - centerDoc.y, docPt.x - centerDoc.x),
    };
    this.emitState();
    this.invalidateCanvas();
  }

  liftSelectionForTransform(): boolean {
    if (this.floating) return true;
    if (!this.selection) return false;
    const layer = this.drawableLayer();
    if (!layer) {
      this.toast('Unlock a paint layer to move this selection.');
      return false;
    }
    const tx = this.controller.beginTransaction('Transform selection');
    const buffer = liftSelection(layer.tiles, this.selection, (tX, tY) => tx.touchTile(layer.id, tX, tY));
    this.floating = {
      buffer,
      originX: this.selection.x,
      originY: this.selection.y,
      transform: { dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotation: 0 },
      layerId: layer.id,
      pasted: false,
    };
    this.floatingTx = tx;
    this.emitState();
    this.invalidateCanvas();
    return true;
  }

  /** Stamp the floating selection back onto its layer and commit history. */
  endFloating(): void {
    if (!this.floating) return;
    const f = this.floating;
    const tx = this.floatingTx;
    const layer = this.controller.getLayer(f.layerId);
    this.floating = null;
    this.floatingTx = null;
    this.selection = null;
    this.lassoOutline = null;
    if (tx) {
      if (layer && layer.kind === 'paint') {
        stampBuffer(layer.tiles, f.buffer, f.originX, f.originY, f.transform, (tX, tY) => tx.touchTile(layer.id, tX, tY));
      }
      const committed = tx.commit('tool', 'pixels');
      if (!committed) tx.cancel();
    }
    this.emitState();
    this.invalidateCanvas();
  }

  private restoreFloating(): void {
    if (!this.floating) return;
    const f = this.floating;
    const tx = this.floatingTx;
    this.floating = null;
    this.floatingTx = null;
    this.selection = null;
    this.lassoOutline = null;
    if (tx) {
      if (f.pasted) {
        tx.cancel();
      } else {
        const layer = this.controller.getLayer(f.layerId);
        if (layer) {
          stampBuffer(
            layer.tiles,
            f.buffer,
            f.originX,
            f.originY,
            { dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotation: 0 },
            (tX, tY) => tx.touchTile(layer.id, tX, tY),
          );
        }
        const committed = tx.commit('tool', 'pixels');
        if (!committed) tx.cancel();
      }
    }
    this.emitState();
    this.invalidateCanvas();
  }

  private cloneBuffer(buffer: PixelBuffer): PixelBuffer {
    return {
      width: buffer.width,
      height: buffer.height,
      data: new Uint8ClampedArray(buffer.data),
      mask: new Uint8Array(buffer.mask),
    };
  }

  copyToClipboard(): void {
    if (this.floating) {
      this.clipboard = this.cloneBuffer(this.floating.buffer);
    } else if (this.selection) {
      const layer = this.controller.activeLayer;
      if (!layer) return;
      this.clipboard = copySelection(layer.tiles, this.selection);
    } else return;
    this.toast('Copied selection.');
    this.emitState();
  }

  cutToClipboard(): void {
    if (this.floating) {
      this.clipboard = this.cloneBuffer(this.floating.buffer);
      const f = this.floating;
      const tx = this.floatingTx;
      this.floating = null;
      this.floatingTx = null;
      this.selection = null;
      this.lassoOutline = null;
      if (tx) {
        if (f.pasted) tx.cancel();
        else {
          const committed = tx.commit('tool', 'pixels');
          if (!committed) tx.cancel();
        }
      }
      this.toast('Cut selection.');
      this.emitState();
      this.invalidateCanvas();
      return;
    }
    if (!this.selection) return;
    const layer = this.drawableLayer();
    if (!layer) {
      this.toast('Unlock a paint layer to cut from it.');
      return;
    }
    const tx = this.controller.beginTransaction('Cut selection');
    const buffer = copySelection(layer.tiles, this.selection);
    clearSelection(layer.tiles, this.selection, (tX, tY) => tx.touchTile(layer.id, tX, tY));
    const committed = tx.commit('tool', 'pixels');
    if (!committed) tx.cancel();
    this.clipboard = buffer;
    this.selection = null;
    this.lassoOutline = null;
    this.toast('Cut selection.');
    this.emitState();
    this.invalidateCanvas();
  }

  pasteFromClipboard(): void {
    if (!this.clipboard) return;
    if (this.floating) this.endFloating();
    const layer = this.drawableLayer();
    if (!layer) {
      this.toast('Unlock a paint layer to paste onto it.');
      return;
    }
    const tx = this.controller.beginTransaction('Paste');
    const buffer = this.cloneBuffer(this.clipboard);
    const docCenter = screenToDoc(this.viewportValue, this.viewportValue.width / 2, this.viewportValue.height / 2);
    const originX = Math.round(docCenter.x - buffer.width / 2);
    const originY = Math.round(docCenter.y - buffer.height / 2);
    this.selection = { x: originX, y: originY, width: buffer.width, height: buffer.height, mask: new Uint8Array(buffer.mask) };
    this.lassoOutline = null;
    this.floating = {
      buffer,
      originX,
      originY,
      transform: { dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotation: 0 },
      layerId: layer.id,
      pasted: true,
    };
    this.floatingTx = tx;
    this.emitState();
    this.invalidateCanvas();
  }

  deleteSelection(): void {
    if (this.floating) {
      const f = this.floating;
      const tx = this.floatingTx;
      this.floating = null;
      this.floatingTx = null;
      this.selection = null;
      this.lassoOutline = null;
      if (tx) {
        if (f.pasted) tx.cancel();
        else {
          const committed = tx.commit('tool', 'pixels');
          if (!committed) tx.cancel();
        }
      }
      this.emitState();
      this.invalidateCanvas();
      return;
    }
    if (!this.selection) return;
    const layer = this.drawableLayer();
    if (!layer) {
      this.toast('Unlock a paint layer to clear part of it.');
      return;
    }
    const tx = this.controller.beginTransaction('Clear selection');
    const cleared = clearSelection(layer.tiles, this.selection, (tX, tY) => tx.touchTile(layer.id, tX, tY));
    const committed = cleared > 0 ? tx.commit('tool', 'pixels') : (tx.cancel() ?? false);
    if (!committed) tx.cancel();
    this.emitState();
    this.invalidateCanvas();
  }

  flipSelection(axis: 'x' | 'y'): void {
    if (this.floating) {
      if (axis === 'x') this.floating.transform.flipX = !this.floating.transform.flipX;
      else this.floating.transform.flipY = !this.floating.transform.flipY;
      this.emitState();
      this.invalidateCanvas();
      return;
    }
    if (!this.selection) return;
    if (!this.liftSelectionForTransform()) return;
    const lifted = this.currentFloating();
    if (lifted) {
      if (axis === 'x') lifted.transform.flipX = true;
      else lifted.transform.flipY = true;
      this.emitState();
      this.invalidateCanvas();
    }
  }

  private currentFloating(): FloatingInfo | null {
    return this.floating;
  }

  deselect(): void {
    if (this.floating) {
      this.endFloating();
      return;
    }
    if (this.selection) {
      this.selection = null;
      this.lassoOutline = null;
      this.emitState();
      this.invalidateCanvas();
    }
  }

  handleEscape(): void {
    if (this.gesture) {
      this.cancelGesture();
      this.emitState();
      this.invalidateCanvas();
      return;
    }
    if (this.floating) {
      this.restoreFloating();
      return;
    }
    if (this.selection) {
      this.selection = null;
      this.lassoOutline = null;
      this.emitState();
      this.invalidateCanvas();
      return;
    }
    if (this.tool !== 'draw') this.setTool('draw');
  }

  // --- Layer helpers for UI (thin pass-throughs) -------------------------------

  addLayer(): void {
    if (this.floating) this.endFloating();
    this.controller.addLayer({ name: `Layer ${this.doc.layers.length + 1}` });
  }
  removeLayer(id: string): void {
    this.controller.removeLayer(id);
  }
  duplicateLayer(id: string): void {
    this.controller.duplicateLayer(id);
  }
  moveLayer(id: string, toIndex: number): void {
    this.controller.moveLayer(id, toIndex);
  }
  setLayerProps(id: string, props: Partial<Pick<Layer, 'name' | 'visible' | 'locked' | 'opacity' | 'blendMode'>>): void {
    this.controller.setLayerProps(id, props);
  }
  setActiveLayer(id: string): void {
    this.controller.setActiveLayer(id);
  }
  mergeDown(id: string): void {
    this.controller.mergeDown(id);
  }
  clearLayer(id: string): void {
    this.controller.clearLayer(id);
  }
  undo(): void {
    if (this.floating) {
      this.toast('Finish placing or press Escape before undoing.');
      return;
    }
    this.controller.undo();
  }
  redo(): void {
    if (this.floating) return;
    this.controller.redo();
  }

  // --- Exports ------------------------------------------------------------------

  /** Trigger a browser download for generated bytes. */
  downloadBytes(bytes: Uint8Array, filename: string, mime: string): void {
    if (typeof document === 'undefined') return;
    const blob = new Blob([new Uint8Array(bytes)], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  private safeFilename(ext: string): string {
    const base = (this.doc.title || 'opendoodle').replace(/[\\/:*?"<>|]+/g, '').trim() || 'opendoodle';
    return `${base}.${ext}`;
  }

  async exportPng(includePaper: boolean): Promise<void> {
    try {
      const bytes = await exportPngBytes(this.doc, { includePaper, codec: this.codec });
      this.downloadBytes(bytes, this.safeFilename('png'), 'image/png');
      this.toast(includePaper ? 'PNG saved.' : 'Transparent PNG saved.');
    } catch (error) {
      this.toast(errorMessage(error, 'Could not export that PNG.'));
    }
  }

  async exportDoodle(): Promise<void> {
    try {
      const preview = await this.makePreviewPng();
      const bytes = await serializeDoodle(this.doc, { codec: this.codec, preview });
      this.downloadBytes(bytes, this.safeFilename('doodle'), 'application/vnd.opendoodle.document');
      this.toast('OpenDoodle artwork saved.');
    } catch (error) {
      this.toast(errorMessage(error, 'Could not save that artwork.'));
    }
  }

  private async makePreviewPng(): Promise<Uint8Array | null> {
    try {
      const flat = flattenDocument(this.doc, { includePaper: true });
      const thumb = downscaleImage(flat, 360);
      return await this.codec.encode(thumb);
    } catch {
      return null;
    }
  }

  getPaletteForColorPanel() {
    return getPalette(this.doc.paletteId);
  }
}

export { getPaperDef, docToScreen, screenToDoc };
