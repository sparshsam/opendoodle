import {
  symmetryTransforms,
  type Dab,
  type InputPoint,
  type InstrumentDefinition,
  type InstrumentEnv,
  type InstrumentSettings,
  type StrokeRenderer,
} from './types';
import type { SymmetrySetting } from '../document/document';

export interface StrokeSessionOptions {
  def: InstrumentDefinition;
  env: InstrumentEnv;
  settings: InstrumentSettings;
  symmetry: SymmetrySetting;
  /** Factory selected by instrument family. */
  createRenderer: (env: InstrumentEnv, def: InstrumentDefinition) => StrokeRenderer;
  /** Seed for deterministic jitter (defaults to 1). */
  seed?: number;
}

const MIN_SPEED_SAMPLE_MS = 1;

/**
 * Turns a stream of pointer points into interpolated, smoothed dabs and feeds them to a
 * family renderer, applying symmetry transforms around the page centre.
 */
export class StrokeSession {
  private readonly renderer: StrokeRenderer;
  private readonly env: InstrumentEnv;
  private readonly symmetry: SymmetrySetting;
  private last: InputPoint | null = null;
  private smoothX = 0;
  private smoothY = 0;
  private smoothPressure = 0.5;
  private smoothSpeed = 0;
  private smoothTiltX = 0;
  private smoothTiltY = 0;
  private dirX = 1;
  private dirY = 0;
  private dist = 0;
  private residual = 0;
  private dabIndex = 0;
  private ended = false;

  constructor(opts: StrokeSessionOptions) {
    this.env = opts.env;
    this.symmetry = opts.symmetry;
    this.renderer = opts.createRenderer(opts.env, opts.def);
  }

  get isActive(): boolean {
    return !this.ended;
  }

  get lastDab(): Dab | null {
    return this.lastDabValue;
  }

  private lastDabValue: Dab | null = null;

  addPoint(point: InputPoint): void {
    if (this.ended) return;
    const p: InputPoint = {
      ...point,
      pressure: Math.max(0, Math.min(1, point.pressure)),
    };
    if (!this.last) {
      this.last = p;
      this.smoothX = p.x;
      this.smoothY = p.y;
      this.smoothPressure = p.pressure;
      this.smoothTiltX = p.tiltX;
      this.smoothTiltY = p.tiltY;
      this.smoothSpeed = 0;
      // initial dab
      const dab: Dab = {
        x: p.x,
        y: p.y,
        pressure: p.pressure,
        speed: 0,
        tiltX: p.tiltX,
        tiltY: p.tiltY,
        dirX: 1,
        dirY: 0,
        dist: 0,
        index: this.dabIndex++,
        isFirst: true,
      };
      this.emitDab(dab);
      return;
    }

    const dt = Math.max(MIN_SPEED_SAMPLE_MS, p.t - this.last.t);
    const segDx = p.x - this.last.x;
    const segDy = p.y - this.last.y;
    const segLen = Math.hypot(segDx, segDy);

    // smoothed position (light lag: 0.7 new)
    this.smoothX += (p.x - this.smoothX) * 0.75;
    this.smoothY += (p.y - this.smoothY) * 0.75;
    this.smoothPressure += (p.pressure - this.smoothPressure) * 0.45;
    this.smoothTiltX += (p.tiltX - this.smoothTiltX) * 0.35;
    this.smoothTiltY += (p.tiltY - this.smoothTiltY) * 0.35;

    const instSpeed = segLen / dt;
    this.smoothSpeed += (instSpeed - this.smoothSpeed) * 0.3;

    const prevX = this.lastDabValue ? this.lastDabValue.x : this.smoothX;
    const prevY = this.lastDabValue ? this.lastDabValue.y : this.smoothY;
    const pathDx = this.smoothX - prevX;
    const pathDy = this.smoothY - prevY;
    const pathLen = Math.hypot(pathDx, pathDy);
    if (pathLen > 1e-4) {
      this.dirX = pathDx / pathLen;
      this.dirY = pathDy / pathLen;
    }

    this.last = p;
    if (pathLen < 1e-4) return;

    // interpolate dabs along the smoothed path
    const spacing = Math.max(0.6, this.renderer.spacing(this.env.settings));
    let travelled = 0;
    let budget = spacing - this.residual;
    while (budget <= pathLen) {
      travelled = budget;
      const t = travelled / pathLen;
      this.dist += budget;
      const dab = this.makeDab(
        prevX + pathDx * t,
        prevY + pathDy * t,
        this.interp(this.lastDabValue ? this.lastDabValue.pressure : this.smoothPressure, this.smoothPressure, t),
        this.smoothSpeed,
        this.smoothTiltX,
        this.smoothTiltY,
        false,
      );
      this.emitDab(dab);
      budget += spacing;
    }
    this.residual = pathLen - (budget - spacing);
    if (this.residual < 0) this.residual = 0;
  }

  end(): Dab | null {
    if (this.ended) return null;
    this.ended = true;
    const last = this.lastDabValue;
    if (last) {
      const lastPoint = this.last;
      // emit a final dab at the exact end position if we moved
      if (lastPoint) {
        const dx = lastPoint.x - last.x;
        const dy = lastPoint.y - last.y;
        const len = Math.hypot(dx, dy);
        if (len > 0.5) {
          const finalDab = this.makeDab(
            lastPoint.x,
            lastPoint.y,
            Math.max(0, Math.min(1, lastPoint.pressure)),
            this.smoothSpeed,
            lastPoint.tiltX,
            lastPoint.tiltY,
            false,
          );
          this.emitDab(finalDab);
        }
      }
    }
    const endDab = this.lastDabValue;
    if (endDab) {
      this.forEachSymmetric(
        endDab,
        (x, y, dirX, dirY) => {
          this.renderer.onEnd?.({ ...endDab, x, y, dirX, dirY });
        },
      );
    }
    return endDab;
  }

  cancel(): void {
    if (this.ended) return;
    this.ended = true;
    this.renderer.onCancel?.();
  }

  private interp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
  }

  private makeDab(
    x: number,
    y: number,
    pressure: number,
    speed: number,
    tiltX: number,
    tiltY: number,
    isFirst: boolean,
  ): Dab {
    return {
      x,
      y,
      pressure,
      speed,
      tiltX,
      tiltY,
      dirX: this.dirX,
      dirY: this.dirY,
      dist: this.dist,
      index: this.dabIndex++,
      isFirst,
    };
  }

  private forEachSymmetric(
    dab: Dab,
    fn: (x: number, y: number, dirX: number, dirY: number) => void,
  ): void {
    const transforms = symmetryTransforms(
      this.symmetry,
      this.env.docWidth,
      this.env.docHeight,
      dab.x,
      dab.y,
      dab.dirX,
      dab.dirY,
    );
    for (const t of transforms) fn(t.x, t.y, t.dirX, t.dirY);
  }

  private emitDab(dab: Dab): void {
    this.lastDabValue = dab;
    this.forEachSymmetric(dab, (x, y, dirX, dirY) => {
      this.renderer.onDab({ ...dab, x, y, dirX, dirY });
    });
  }
}
