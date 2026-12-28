export const TILE_SIZE = 256;

/** One 256×256 RGBA tile (straight alpha). Pure data — display surfaces live in the UI adapter. */
export class Tile {
  readonly size: number;
  readonly data: Uint8ClampedArray;
  /** Bumped on every mutation so renderers can lazily re-upload. */
  version = 0;
  /** True when every pixel is transparent. */
  empty = true;

  constructor(size = TILE_SIZE, data?: Uint8ClampedArray) {
    this.size = size;
    this.data = data ?? new Uint8ClampedArray(size * size * 4);
    if (data) {
      this.empty = !hasAnyAlpha(data);
    }
  }

  touch(): void {
    this.version += 1;
    this.empty = false;
  }

  recomputeEmpty(): void {
    this.empty = !hasAnyAlpha(this.data);
    this.version += 1;
  }

  clear(): void {
    this.data.fill(0);
    this.empty = true;
    this.version += 1;
  }

  clone(): Tile {
    const copy = new Tile(this.size, new Uint8ClampedArray(this.data));
    copy.empty = this.empty;
    copy.version = this.version;
    return copy;
  }
}

export function hasAnyAlpha(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] !== 0) return true;
  }
  return false;
}
