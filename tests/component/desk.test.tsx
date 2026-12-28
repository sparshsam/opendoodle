// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/ui/app/App';
import { MemoryDriver } from '../../src/engine/storage/memory';
import { ArtworkRepository } from '../../src/engine/storage/repository';
import { PwaController } from '../../src/ui/app/pwa';
import { pureImageCodec } from '../../src/engine/format/doodle';
import { createDocument } from '../../src/engine/document/document';
import type { Services } from '../../src/ui/app/services';

vi.mock('../../src/ui/editor/import', () => ({
  createColoringDocument: async (sheet: { title: string; paletteId: string }, opts: { sketchbookId: string | null }) =>
    createDocument({ title: sheet.title, width: 300, height: 300, sketchbookId: opts.sketchbookId, paletteId: sheet.paletteId }),
  createDocumentFromImageFile: async (file: File, opts: { sketchbookId: string | null }) =>
    createDocument({ title: file.name, width: 100, height: 100, sketchbookId: opts.sketchbookId }),
}));

beforeAll(() => {
  // jsdom has no canvas backend; the app handles a null 2D context gracefully.
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

function makeServices(driver = new MemoryDriver()): Services {
  return {
    repo: new ArtworkRepository(driver, pureImageCodec),
    pwa: new PwaController(),
    codec: pureImageCodec,
  };
}

async function renderAt(path: string, services: Services) {
  window.history.replaceState({}, '', path);
  const utils = render(<App services={services} />);
  return utils;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('Desk page', () => {
  it('shows the first-run hero and opens a fresh page into the editor', async () => {
    const user = userEvent.setup();
    const services = makeServices();
    await renderAt('/', services);
    expect(await screen.findByRole('heading', { name: /A blank page/i })).toBeInTheDocument();
    const hero = screen.getByRole('heading', { name: /A blank page/i }).closest('section')!;
    await user.click(within(hero).getByRole('button', { name: /Open a fresh page/i }));
    await waitFor(() => expect(window.location.pathname).toMatch(/^\/draw\//));
    expect((await services.repo.listDocuments())).toHaveLength(1);
    expect(await screen.findByLabelText('Page title')).toHaveValue('Untitled page');
    expect(await screen.findByRole('button', { name: /Current supply: Graphite Pencil/i })).toBeInTheDocument();
    // sketchbook auto-created
    const books = await services.repo.listSketchbooks();
    expect(books).toHaveLength(1);
  });

  it('lists saved documents and supports opening the page options dialog', async () => {
    const services = makeServices();
    const doc = createDocument({ title: 'Morning Pages', width: 64, height: 64 });
    await services.repo.saveDocument(doc);
    const user = userEvent.setup();
    await renderAt('/', services);
    expect(await screen.findByRole('heading', { name: /Pick up where you left off/i })).toBeInTheDocument();
    expect(await screen.findByText('Morning Pages')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Page options for Morning Pages/i }));
    const dialog = await screen.findByRole('dialog', { name: 'Page settings' });
    const titleInput = within(dialog).getByLabelText(/Title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Evening Pages');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      const docs = await services.repo.listDocuments();
      expect(docs[0].title).toBe('Evening Pages');
    });
  });

  it('creates and renames sketchbooks', async () => {
    const services = makeServices();
    const seeded = await services.repo.ensureDefaultSketchbook();
    await services.repo.saveDocument(createDocument({ title: 'One', sketchbookId: seeded.id, width: 32, height: 32 }));
    const user = userEvent.setup();
    await renderAt('/', services);
    await screen.findByText('One');
    await user.click(screen.getByRole('button', { name: /New sketchbook/i }));
    const dialog = await screen.findByRole('dialog', { name: 'New sketchbook' });
    await user.type(within(dialog).getByLabelText(/Sketchbook name/i), 'Doodles');
    await user.click(within(dialog).getByRole('button', { name: 'Create sketchbook' }));
    expect(await screen.findByRole('tab', { name: 'Doodles' })).toBeInTheDocument();
    expect((await services.repo.listSketchbooks()).map((b) => b.title)).toContain('Doodles');
  });

  it('shows starter pages when the manifest is available', async () => {
    const services = makeServices();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      if (String(input).includes('/starters/manifest.json')) {
        return new Response(
          JSON.stringify([{ id: 's1', title: 'Watercolor Horizon', description: 'Layered washes', file: 's1.doodle' }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('not found', { status: 404 });
    }) as typeof fetch;
    try {
      await renderAt('/', services);
      expect(await screen.findByText('Watercolor Horizon')).toBeInTheDocument();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('routes, static pages and theme', () => {
  it('renders required pages with landmarks and skip links', async () => {
    const services = makeServices();
    await renderAt('/privacy', services);
    expect(await screen.findByRole('heading', { name: /Nothing leaves your device/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Skip to content/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    cleanup();

    await renderAt('/terms', services);
    expect(await screen.findByRole('heading', { name: /Free software/i })).toBeInTheDocument();
    cleanup();

    await renderAt('/about', services);
    expect(await screen.findByRole('heading', { name: /Software you own/i })).toBeInTheDocument();
    cleanup();

    await renderAt('/does-not-exist', services);
    expect(await screen.findByRole('heading', { name: /torn out/i })).toBeInTheDocument();
  });

  it('toggles the theme and persists it', async () => {
    const user = userEvent.setup();
    const services = makeServices();
    await renderAt('/', services);
    await screen.findByRole('heading', { name: /A blank page/i });
    const initial = document.documentElement.getAttribute('data-theme');
    const toggle = screen.getByRole('button', { name: /Switch to (light|dark) mode/i });
    await user.click(toggle);
    const next = document.documentElement.getAttribute('data-theme');
    expect(next).not.toBe(initial);
    expect(localStorage.getItem('opendoodle.theme')).toBe(next);
  });

  it('shows coloring sheets with working open action', async () => {
    const services = makeServices();
    const user = userEvent.setup();
    await renderAt('/sheets', services);
    expect(await screen.findByRole('heading', { name: 'Mandala Bloom' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Color this page' })).toHaveLength(8);
    const buttons = screen.getAllByRole('button', { name: 'Color this page' });
    await user.click(buttons[0]);
    await waitFor(() => expect(window.location.pathname).toMatch(/^\/draw\//));
    const docs = await services.repo.listDocuments();
    expect(docs).toHaveLength(1);
    expect(docs[0].title).toBe('Mandala Bloom');
  });
});
