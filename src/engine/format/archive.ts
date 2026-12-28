import { APP_VERSION, DoodleFormatError } from './doodle';
import { zipRead, zipWrite, ZipError } from './zip';

export const ARCHIVE_SCHEMA_VERSION = 1;

export interface ArchiveSketchbook {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface ArchiveDocumentMeta {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  sketchbookId: string | null;
  file: string;
}

export interface SketchbookArchiveData {
  schemaVersion: number;
  app: string;
  appVersion: string;
  exportedAt: string;
  sketchbooks: ArchiveSketchbook[];
  documents: ArchiveDocumentMeta[];
}

export interface ArchiveDocumentPayload {
  meta: ArchiveDocumentMeta;
  doodle: Uint8Array;
}

export interface ExportArchiveInput {
  sketchbooks: ArchiveSketchbook[];
  documents: { id: string; title: string; createdAt: number; updatedAt: number; sketchbookId: string | null; doodle: Uint8Array }[];
  date?: Date;
}

export class ArchiveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ArchiveError';
  }
}

function dateStamp(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Export the whole library as an open directory-style ZIP per the Kovina Data Storage Standard. */
export async function exportSketchbookArchive(input: ExportArchiveInput): Promise<Uint8Array> {
  const date = input.date ?? new Date();
  const folder = `export-opendoodle-${dateStamp(date)}`;
  const documentsMeta: ArchiveDocumentMeta[] = [];
  const entries: { name: string; data: Uint8Array; compress?: boolean }[] = [];

  for (const doc of input.documents) {
    const file = `assets/${doc.id}.doodle`;
    documentsMeta.push({
      id: doc.id,
      title: doc.title,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      sketchbookId: doc.sketchbookId,
      file,
    });
    entries.push({ name: `${folder}/${file}`, data: doc.doodle });
  }
  const data: SketchbookArchiveData = {
    schemaVersion: ARCHIVE_SCHEMA_VERSION,
    app: 'OpenDoodle',
    appVersion: APP_VERSION,
    exportedAt: date.toISOString(),
    sketchbooks: input.sketchbooks,
    documents: documentsMeta,
  };
  const readme = `# OpenDoodle export

Exported ${date.toISOString()} by OpenDoodle ${APP_VERSION}.

- \`data.json\` — sketchbooks and artwork metadata (schemaVersion ${ARCHIVE_SCHEMA_VERSION}).
- \`assets/*.doodle\` — each artwork in the open OpenDoodle format (a ZIP containing manifest.json and layer PNGs).

Import this folder back into OpenDoodle (Desk → Import) to restore everything.
`.trim();
  entries.unshift(
    { name: `${folder}/data.json`, data: new TextEncoder().encode(JSON.stringify(data, null, 2)), compress: true },
    { name: `${folder}/EXPORT.md`, data: new TextEncoder().encode(readme), compress: true },
  );
  return zipWrite(entries, { date });
}

export interface ParsedArchive {
  data: SketchbookArchiveData;
  documents: ArchiveDocumentPayload[];
}

/** Parse and validate an OpenDoodle export archive. */
export async function importSketchbookArchive(bytes: Uint8Array): Promise<ParsedArchive> {
  let entries: Map<string, Uint8Array>;
  try {
    entries = await zipRead(bytes);
  } catch (error) {
    throw new ArchiveError(
      `This file could not be opened as an OpenDoodle export${error instanceof ZipError ? ` (${error.message})` : ''}.`,
    );
  }
  const dataEntry = [...entries.keys()].find((name) => /(^|\/)data\.json$/.test(name));
  if (!dataEntry) throw new ArchiveError('This ZIP is not an OpenDoodle export (missing data.json).');
  let data: SketchbookArchiveData;
  try {
    data = JSON.parse(new TextDecoder().decode(entries.get(dataEntry)!));
  } catch {
    throw new ArchiveError('The export data.json is damaged.');
  }
  if (!data || typeof data !== 'object' || data.schemaVersion !== ARCHIVE_SCHEMA_VERSION) {
    throw new ArchiveError('This export uses an unsupported data.json version.');
  }
  if (!Array.isArray(data.documents)) throw new ArchiveError('The export has no document list.');
  const root = dataEntry.slice(0, dataEntry.length - 'data.json'.length);
  const documents: ArchiveDocumentPayload[] = [];
  for (const meta of data.documents) {
    if (!meta || typeof meta.id !== 'string' || typeof meta.file !== 'string') continue;
    const doodle = entries.get(`${root}${meta.file}`);
    if (!doodle) throw new ArchiveError(`The export is missing the artwork file for “${meta.title ?? meta.id}”.`);
    documents.push({ meta, doodle });
  }
  return { data, documents };
}

export { DoodleFormatError };
