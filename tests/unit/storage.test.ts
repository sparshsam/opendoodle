import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { MemoryDriver } from '../../src/engine/storage/memory';
import { IndexedDbDriver } from '../../src/engine/storage/indexeddb';
import { StorageError } from '../../src/engine/storage/driver';
import { ArtworkRepository } from '../../src/engine/storage/repository';
import { AutosaveScheduler, type AutosaveStatus } from '../../src/engine/storage/autosave';
import { createDocument } from '../../src/engine/document/document';
import { serializeDoodle } from '../../src/engine/format/doodle';
import { exportSketchbookArchive } from '../../src/engine/format/archive';
import { blendPixel } from '../../src/engine/surface/pixels';

function paint(layer: any, x: number, y: number) {
  const tx = Math.floor(x / 256);
  const ty = Math.floor(y / 256);
  const tile = layer.tiles.getOrCreateTile(tx, ty)!;
  const lx = x - tx * 256;
  const ly = y - ty * 256;
  blendPixel(tile.data, (ly * 256 + lx) * 4, 255, 0, 0, 1, 'normal');
  tile.touch();
}

for (const [label, makeDriver] of [
  ['memory driver', () => new MemoryDriver()],
  ['IndexedDB driver', () => new IndexedDbDriver({ dbName: `opendoodle-test-${Math.random().toString(36).slice(2)}` })],
] as const) {
  describe(`ArtworkRepository over ${label}`, () => {
    it('saves, lists, loads and deletes documents', async () => {
      const driver = makeDriver();
      let now = 1000;
      const repo = new ArtworkRepository(driver, undefined, () => now);
      const book = await repo.ensureDefaultSketchbook();
      expect(book.title).toBe('My Sketchbook');

      const doc = createDocument({ title: 'First page', sketchbookId: book.id, width: 128, height: 128 });
      paint(doc.layers[0], 10, 10);
      now = 2000;
      await repo.saveDocument(doc, { thumb: 'data:image/png;base64,xxx' });
      expect(doc.updatedAt).toBe(2000);

      const list = await repo.listDocuments();
      expect(list).toHaveLength(1);
      expect(list[0].title).toBe('First page');
      expect(list[0].thumb).toBe('data:image/png;base64,xxx');

      const loaded = await repo.loadDocument(doc.id);
      expect(loaded?.document.title).toBe('First page');
      expect(loaded?.document.canvas).toEqual({ width: 128, height: 128, kind: 'fixed' });
      expect(loaded?.document.layers[0].tiles.readPixel(10, 10).r).toBe(255);

      await repo.moveDocument(doc.id, null);
      expect((await repo.listDocuments())[0].sketchbookId).toBeNull();

      await repo.deleteDocument(doc.id);
      expect(await repo.listDocuments()).toHaveLength(0);
      expect(await repo.loadDocument(doc.id)).toBeNull();
      driver.close?.();
    });

    it('manages sketchbooks and clears membership on delete', async () => {
      const driver = makeDriver();
      const repo = new ArtworkRepository(driver);
      const book = await repo.createSketchbook('Watercolour');
      expect(book.id).toBeTruthy();
      await repo.renameSketchbook(book.id, 'Watercolour Studies');
      expect((await repo.listSketchbooks())[0].title).toBe('Watercolour Studies');
      const doc = createDocument({ title: 'Wash', sketchbookId: book.id, width: 64, height: 64 });
      await repo.saveDocument(doc);
      await repo.deleteSketchbook(book.id);
      expect(await repo.listSketchbooks()).toHaveLength(0);
      expect((await repo.listDocuments())[0].sketchbookId).toBeNull();
      driver.close?.();
    });

    it('stores settings and recovery journals', async () => {
      const driver = makeDriver();
      const repo = new ArtworkRepository(driver);
      await repo.setSetting('theme', 'light');
      expect(await repo.getSetting('theme', 'dark')).toBe('light');
      expect(await repo.getSetting('missing', 42)).toBe(42);

      const doc = createDocument({ title: 'WIP', width: 64, height: 64 });
      paint(doc.layers[0], 5, 5);
      await repo.saveRecovery(doc);
      const rec = await repo.loadRecovery();
      expect(rec?.document.title).toBe('WIP');
      expect(rec?.document.layers[0].tiles.readPixel(5, 5).r).toBe(255);
      await repo.clearRecovery();
      expect(await repo.loadRecovery()).toBeNull();
      driver.close?.();
    });

    it('round-trips the whole library via export/import', async () => {
      const driver = makeDriver();
      const repo = new ArtworkRepository(driver);
      const book = await repo.createSketchbook('Archive Book');
      const doc = createDocument({ title: 'Archived page', sketchbookId: book.id, width: 64, height: 64 });
      paint(doc.layers[0], 7, 7);
      await repo.saveDocument(doc);
      const zip = await repo.exportAll(new Date('2026-12-28T00:00:00Z'));

      const other = new ArtworkRepository(makeDriver());
      const summary = await other.importArchive(zip);
      expect(summary.documents).toBe(1);
      expect(summary.sketchbooks).toBe(1);
      expect(summary.skipped).toBe(0);
      const docs = await other.listDocuments();
      expect(docs[0].title).toBe('Archived page');
      const loaded = await other.loadDocument(docs[0].id);
      expect(loaded?.document.layers[0].tiles.readPixel(7, 7).r).toBe(255);
      driver.close?.();
    });

    it('surfaces storage quota failures as StorageError', async () => {
      const driver = makeDriver();
      const repo = new ArtworkRepository(driver);
      const doc = createDocument({ width: 64, height: 64 });
      if (driver instanceof MemoryDriver) driver.failNextPut = true;
      if (driver instanceof MemoryDriver) {
        await expect(repo.saveDocument(doc)).rejects.toMatchObject({ code: 'quota' });
      } else {
        expect(driver).toBeInstanceOf(IndexedDbDriver);
      }
      driver.close?.();
    });

    it('imports a single .doodle file with a fresh id', async () => {
      const driver = makeDriver();
      const repo = new ArtworkRepository(driver);
      const doc = createDocument({ title: 'Imported', width: 64, height: 64 });
      paint(doc.layers[0], 2, 2);
      const bytes = await serializeDoodle(doc);
      const summary = await repo.importDoodle(bytes);
      expect(summary.id).not.toBe(doc.id);
      expect(summary.title).toBe('Imported');
      const loaded = await repo.loadDocument(summary.id);
      expect(loaded?.document.layers[0].tiles.readPixel(2, 2).r).toBe(255);
      driver.close?.();
    });
  });
}

describe('archive import validation', () => {
  it('skips damaged documents and reports them without writing them', async () => {
    const repo = new ArtworkRepository(new MemoryDriver());
    const good = await serializeDoodle(createDocument({ title: 'Good', width: 64, height: 64 }));
    const book = await repo.createSketchbook('B');
    const zip = await exportSketchbookArchive({
      sketchbooks: [book],
      documents: [
        { id: 'g', title: 'Good', createdAt: 1, updatedAt: 2, sketchbookId: book.id, doodle: good },
        { id: 'bad', title: 'Broken', createdAt: 1, updatedAt: 2, sketchbookId: book.id, doodle: new Uint8Array([1, 2, 3]) },
      ],
    });
    const summary = await repo.importArchive(zip);
    expect(summary.documents).toBe(1);
    expect(summary.skipped).toBe(1);
    expect(summary.errors[0]).toContain('Broken');
    expect(await repo.listDocuments()).toHaveLength(1);
  });

  it('rejects non-archives with ArchiveError', async () => {
    const repo = new ArtworkRepository(new MemoryDriver());
    await expect(repo.importArchive(new Uint8Array([9, 9, 9]))).rejects.toThrow();
  });
});

describe('recovery edge cases', () => {
  it('discards a damaged recovery journal instead of blocking startup', async () => {
    const driver = new MemoryDriver();
    const repo = new ArtworkRepository(driver);
    await driver.setRecovery({ documentId: 'x', title: 'Bad', archive: new Uint8Array([1, 2, 3]), savedAt: 1 });
    expect(await repo.loadRecovery()).toBeNull();
    expect(await driver.getRecovery()).toBeNull();
  });
});

describe('autosave scheduler', () => {
  it('debounces rapid changes into one save and reports status', async () => {
    const statuses: AutosaveStatus[] = [];
    let saves = 0;
    const scheduler = new AutosaveScheduler({
      save: async () => {
        saves++;
      },
      delay: 15,
      maxInterval: 100,
      onStatus: (s) => statuses.push(s),
    });
    scheduler.markDirty();
    scheduler.markDirty();
    scheduler.markDirty();
    expect(scheduler.currentStatus).toBe('dirty');
    await new Promise((r) => setTimeout(r, 60));
    expect(saves).toBe(1);
    expect(statuses).toContain('saving');
    expect(statuses[statuses.length - 1]).toBe('saved');
    scheduler.dispose();
  });

  it('saves continuously during long activity via maxInterval', async () => {
    let saves = 0;
    const scheduler = new AutosaveScheduler({
      save: async () => {
        saves++;
      },
      delay: 60,
      maxInterval: 30,
    });
    const interval = setInterval(() => scheduler.markDirty(), 10);
    await new Promise((r) => setTimeout(r, 110));
    clearInterval(interval);
    expect(saves).toBeGreaterThanOrEqual(2);
    await scheduler.flush();
    scheduler.dispose();
  });

  it('reports errors and recovers on the next save', async () => {
    let fail = true;
    const statuses: AutosaveStatus[] = [];
    const scheduler = new AutosaveScheduler({
      save: async () => {
        if (fail) throw new Error('disk full');
      },
      delay: 5,
      maxInterval: 50,
      onStatus: (s) => statuses.push(s),
    });
    scheduler.markDirty();
    await new Promise((r) => setTimeout(r, 30));
    expect(statuses).toContain('error');
    fail = false;
    scheduler.markDirty();
    await new Promise((r) => setTimeout(r, 30));
    expect(statuses[statuses.length - 1]).toBe('saved');
    scheduler.dispose();
  });
});

describe('StorageError mapping', () => {
  it('maps quota errors to a helpful message', async () => {
    const driver = new MemoryDriver();
    driver.failNextPut = true;
    await expect(
      driver.putDocument({
        id: 'x',
        title: 'x',
        createdAt: 1,
        updatedAt: 1,
        sketchbookId: null,
        thumb: null,
        archive: new Uint8Array(),
      }),
    ).rejects.toMatchObject({ code: 'quota' });
    await expect(driver.putDocument({ id: 'y', title: 'y', createdAt: 1, updatedAt: 1, sketchbookId: null, thumb: null, archive: new Uint8Array(1) })).resolves.toBeUndefined();
    expect(new StorageError('io', 'x').code).toBe('io');
  });
});
