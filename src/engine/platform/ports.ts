import type { ImageCodec } from '../format/doodle';
import type { StorageDriver } from '../storage/driver';

/**
 * OpenDoodle platform integration contract.
 *
 * The engine (`src/engine/**`) is framework- and platform-agnostic: it operates on plain
 * typed arrays, JSON and `Uint8Array` values and never touches the DOM. Native wrappers
 * (Tauri, Capacitor, a WebView shell or a fully native renderer) satisfy the same
 * contract by providing the capabilities below. See `docs/Platforms.md` and
 * `platforms/<target>/README.md` for concrete integration paths.
 *
 * The web adapter in `src/ui/` is the reference implementation.
 */

export interface PlatformInfo {
  /** Operating system or runtime, e.g. "web", "windows", "macos", "linux", "ios", "android". */
  os: string;
  /** Optional touch/stylus capabilities for choosing input defaults. */
  hasPressurePen?: boolean;
}

/** Image codec used for layer PNGs inside `.doodle` files and library thumbnails. */
export type PlatformImageCodec = ImageCodec;

/**
 * Storage used for the local library. The web build ships `IndexedDbDriver`; a native shell
 * can wrap the file system (Tauri fs / Capacitor Filesystem) or a native SQLite store while
 * preserving the same semantics: documents, sketchbooks, settings and the recovery journal.
 */
export type PlatformStorage = StorageDriver;

export interface PlatformAdapter {
  info: PlatformInfo;
  codec: PlatformImageCodec;
  storage: PlatformStorage;
  /**
   * Optional hook for opening/saving `.doodle` files through the OS file picker or sharesheet.
   * When omitted, the UI falls back to browser downloads and `<input type="file">`.
   */
  openDoodleFile?: () => Promise<{ name: string; bytes: Uint8Array } | null>;
  saveFile?: (name: string, bytes: Uint8Array, mime: string) => Promise<void>;
}

/** The engine's storage schema version for the IndexedDB / driver layout. */
export const STORAGE_SCHEMA_VERSION = 1;
