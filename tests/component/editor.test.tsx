// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/ui/app/App';
import { MemoryDriver } from '../../src/engine/storage/memory';
import { ArtworkRepository } from '../../src/engine/storage/repository';
import { PwaController } from '../../src/ui/app/pwa';
import { pureImageCodec } from '../../src/engine/format/doodle';
import { createDocument } from '../../src/engine/document/document';
import { blendPixel } from '../../src/engine/surface/pixels';
import type { Services } from '../../src/ui/app/services';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

function makeServices(clock: () => number = () => Date.now()): Services & { driver: MemoryDriver } {
  const driver = new MemoryDriver();
  return {
    driver,
    repo: new ArtworkRepository(driver, pureImageCodec, clock),
    pwa: new PwaController(),
    codec: pureImageCodec,
  };
}

async function openEditor(services: Services, title = 'Studio page') {
  const doc = createDocument({ title, width: 800, height: 600 });
  await services.repo.saveDocument(doc);
  window.history.replaceState({}, '', `/draw/${doc.id}`);
  render(<App services={services} />);
  await screen.findByLabelText('Page title');
  return doc;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('Editor chrome and supplies', () => {
  it('opens the pencil case and switches supplies with their own color and settings', async () => {
    const user = userEvent.setup();
    const services = makeServices();
    await openEditor(services);

    expect(screen.getByRole('button', { name: /Current supply: Graphite Pencil/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Current supply: Graphite Pencil/i }));
    const sheet = await screen.findByRole('dialog', { name: 'The pencil case' });
    // 6 families, 22 supplies across them
    expect(within(sheet).getAllByRole('tab')).toHaveLength(6);
    await user.click(within(sheet).getByRole('tab', { name: /Wet Paint/i }));
    expect(within(sheet).getAllByRole('option')).toHaveLength(3);
    await user.click(within(sheet).getByRole('option', { name: /Watercolor/ }));

    expect(await screen.findByRole('button', { name: /Current supply: Watercolor/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Color #2f5d9e/i })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'The pencil case' })).not.toBeInTheDocument();

    // each family exposes its instruments
    await user.click(screen.getByRole('button', { name: /Current supply: Watercolor/i }));
    const sheet2 = await screen.findByRole('dialog', { name: 'The pencil case' });
    await user.click(within(sheet2).getByRole('tab', { name: /Dry Media/i }));
    expect(within(sheet2).getAllByRole('option')).toHaveLength(7);
    await user.click(within(sheet2).getByRole('tab', { name: /Erasers/i }));
    expect(within(sheet2).getAllByRole('option')).toHaveLength(3);
    await user.click(within(sheet2).getByRole('tab', { name: /Ink & Pen/i }));
    expect(within(sheet2).getAllByRole('option')).toHaveLength(6);
    await user.click(within(sheet2).getByRole('tab', { name: /Markers/i }));
    expect(within(sheet2).getAllByRole('option')).toHaveLength(2);
    await user.click(within(sheet2).getByRole('tab', { name: /Airbrush/i }));
    expect(within(sheet2).getAllByRole('option')).toHaveLength(1);
    await user.click(within(sheet2).getByRole('option', { name: /Airbrush/ }));
    expect(await screen.findByRole('button', { name: /Current supply: Airbrush/i })).toBeInTheDocument();
  });

  it('picks colors from the color tray, switch palettes and uses the mix well', async () => {
    const user = userEvent.setup();
    const services = makeServices();
    await openEditor(services);

    await user.click(screen.getByRole('button', { name: /Color #3b3b3b/i }));
    const panel = await screen.findByRole('dialog', { name: 'Color tray' });
    await user.click(within(panel).getByRole('button', { name: /Ballpoint Blue #1d3a8a/i }));
    expect(await screen.findByRole('button', { name: /^Color #1d3a8a\. Open color tray$/i })).toBeInTheDocument();

    // custom hex
    const hexInput = within(panel).getByLabelText('Hex color value');
    await user.clear(hexInput);
    await user.type(hexInput, '#123456{enter}');
    expect(await screen.findByRole('button', { name: /^Color #123456\. Open color tray$/i })).toBeInTheDocument();

    // switch palette
    await user.selectOptions(within(panel).getByLabelText('Palette'), 'highlighter');
    expect(within(panel).getByRole('button', { name: /Neon Green #7ef07a/i })).toBeInTheDocument();

    // mix well produces a mixed color and applies it
    await user.selectOptions(within(panel).getByLabelText('Pigment A'), '#f5e642');
    await user.selectOptions(within(panel).getByLabelText('Pigment B'), '#7ef07a');
    await user.click(within(panel).getByRole('button', { name: /Use mixed color/i }));
    const after = screen.getByRole('button', { name: /^Color #.*Open color tray$/i });
    expect(after.getAttribute('aria-label')).not.toMatch(/f5e642|7ef07a/i);
  });

  it('adjusts size via the size panel and quick sizes', async () => {
    const user = userEvent.setup();
    const services = makeServices();
    await openEditor(services);
    await user.click(screen.getByRole('button', { name: /Size 4 pixels/i }));
    const panel = await screen.findByRole('dialog', { name: 'Size' });
    await user.click(within(panel).getByRole('button', { name: '16' }));
    expect(await screen.findByRole('button', { name: /Size 16 pixels/i })).toBeInTheDocument();
  });

  it('edits instrument settings, applies built-in presets and saves a user preset', async () => {
    const user = userEvent.setup();
    const services = makeServices();
    await openEditor(services);

    await user.click(screen.getByRole('button', { name: /Instrument settings and presets/i }));
    const panel = await screen.findByRole('dialog', { name: 'Graphite Pencil' });
    const sizeSlider = within(panel).getByLabelText('Size') as HTMLInputElement;
    expect(sizeSlider.value).toBe('4');
    await user.click(within(panel).getByRole('button', { name: 'Soft 2B' }));
    expect(sizeSlider.value).toBe('6');
    expect(screen.getByRole('button', { name: /Size 6 pixels/i })).toBeInTheDocument();

    await user.type(within(panel).getByLabelText('Preset name'), 'My soft pencil');
    await user.click(within(panel).getByRole('button', { name: 'Save preset' }));
    const saved = await within(panel).findByRole('button', { name: 'My soft pencil' });
    expect(saved).toBeInTheDocument();
    const presets = await services.repo.getSetting<unknown[]>('userPresets', []);
    expect(presets).toHaveLength(1);

    await user.click(within(panel).getByRole('button', { name: 'Reset to defaults' }));
    expect(screen.getByRole('button', { name: /Size 4 pixels/i })).toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: /Delete preset My soft pencil/ }));
    expect(within(panel).queryByRole('button', { name: 'My soft pencil' })).not.toBeInTheDocument();
  });
});

describe('Editor layers, paper, symmetry and history', () => {
  it('adds, hides and undoes layers from the layers panel', async () => {
    const user = userEvent.setup();
    const services = makeServices();
    await openEditor(services);

    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /Layers, 1 total/i }));
    const panel = await screen.findByRole('dialog', { name: 'Layers' });
    await user.click(within(panel).getByRole('button', { name: /Add layer/i }));
    expect(screen.getByRole('button', { name: /Layers, 2 total/i })).toBeInTheDocument();
    // top-down list: Layer 2 is the active top layer
    expect(within(panel).getByDisplayValue('Layer 2')).toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: 'Hide Layer 2' }));
    expect(within(panel).getByRole('button', { name: 'Show Layer 2' })).toBeInTheDocument();

    // duplicate / merge / delete enabled behaviour
    await user.click(within(panel).getByRole('button', { name: /Delete Layer 2|^Delete$/i }));
    expect(await screen.findByRole('button', { name: /Layers, 1 total/i })).toBeInTheDocument();
    // undo via topbar
    await user.click(screen.getByRole('button', { name: /Undo/i }));
    expect(await screen.findByRole('button', { name: /Layers, 2 total/i })).toBeInTheDocument();
  });

  it('changes paper, title and symmetry mode', async () => {
    const user = userEvent.setup();
    const services = makeServices();
    await openEditor(services, 'Old title');

    const title = screen.getByLabelText('Page title');
    await user.clear(title);
    await user.type(title, 'New title{enter}');
    await waitFor(
      async () => {
        expect((await services.repo.listDocuments())[0].title).toBe('New title');
      },
      { timeout: 5000 },
    );

    await user.click(screen.getByRole('button', { name: 'More actions' }));
    await user.click(await screen.findByRole('button', { name: /Change paper/i }));
    const paperPanel = await screen.findByRole('dialog', { name: 'Paper' });
    await user.click(within(paperPanel).getByRole('button', { name: /Cold Press/ }));
    expect(within(paperPanel).getByRole('button', { name: /Cold Press/ })).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: /Symmetry/ }));
    const sym = await screen.findByRole('dialog', { name: 'Symmetry' });
    await user.click(within(sym).getByRole('button', { name: /Radial/ }));
    const segments = within(sym).getByLabelText('Segments') as HTMLInputElement;
    expect(segments.value).toBe('6');
    fireEvent.change(segments, { target: { value: '9' } });
    expect(segments.value).toBe('9');
  });

  it('shows tool options for shapes, fill and smudge, and opens help with ?', async () => {
    const user = userEvent.setup();
    const services = makeServices();
    await openEditor(services);

    await user.click(screen.getByRole('button', { name: /Shapes \(U\)/i }));
    const shapeOpts = screen.getByRole('toolbar', { name: 'Shape options' });
    expect(within(shapeOpts).getByRole('button', { name: 'Rectangle' })).toBeInTheDocument();
    await user.click(within(shapeOpts).getByRole('button', { name: 'Polygon' }));
    expect(within(shapeOpts).getByText('5 sides')).toBeInTheDocument();
    await user.click(within(shapeOpts).getByRole('button', { name: /Fill/i }));
    expect(within(shapeOpts).getByRole('button', { name: /Fill/i })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: /Fill with color \(G\)/i }));
    expect(screen.getByRole('toolbar', { name: 'Fill options' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Select & transform \(V\)/i }));
    expect(screen.getByRole('toolbar', { name: 'Selection options' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: '?' });
    const help = await screen.findByRole('dialog', { name: 'Help & shortcuts' });
    expect(within(help).getByText(/Rulers, stencils/)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Help & shortcuts' })).not.toBeInTheDocument();
  });

  it('opens the more panel with export actions', async () => {
    const user = userEvent.setup();
    const services = makeServices();
    await openEditor(services);
    await user.click(screen.getByRole('button', { name: 'More actions' }));
    const panel = await screen.findByRole('dialog', { name: 'This page' });
    expect(within(panel).getByRole('button', { name: /Export PNG/ })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /Export transparent PNG/ })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /Save \.doodle artwork/ })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /Help & shortcuts/ })).toBeInTheDocument();
  });
});

describe('Recovery', () => {
  it('recovers a newer local session and lets the user dismiss the notice', async () => {
    const user = userEvent.setup();
    let now = 1000;
    const services = makeServices(() => now);
    const doc = createDocument({ title: 'Before crash', width: 64, height: 64, now: 1 });
    await services.repo.saveDocument(doc);

    now = 2000;
    doc.title = 'Recovered title';
    // simulate an interrupted session by writing a recovery journal directly
    await services.driver.setRecovery({
      documentId: doc.id,
      title: doc.title,
      archive: await (await import('../../src/engine/format/doodle')).serializeDoodle(doc),
      savedAt: 2000,
    });
    window.history.replaceState({}, '', `/draw/${doc.id}`);
    render(<App services={services} />);
    expect(await screen.findByLabelText('Page title')).toHaveValue('Recovered title');
    expect(screen.getByText(/Recovered your last session/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByText(/Recovered your last session/i)).not.toBeInTheDocument();
  });

  it('shows a friendly error for a missing page', async () => {
    const services = makeServices();
    window.history.replaceState({}, '', '/draw/does-not-exist');
    render(<App services={services} />);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /couldn't open that page/i })).toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: /Back to the desk/i })).toBeInTheDocument();
  });
});

describe('Editor autosave wiring', () => {
  it('saves document changes to the repository after edits', async () => {
    const user = userEvent.setup();
    const services = makeServices();
    await openEditor(services, 'Autosave me');
    await user.click(screen.getByRole('button', { name: /Layers, 1 total/i }));
    await user.click(await screen.findByRole('button', { name: /Add layer/i }));
    // autosave debounce is 1.2s
    await waitFor(
      async () => {
        const loaded = await services.repo.loadDocument((await services.repo.listDocuments())[0].id);
        expect(loaded?.document.layers).toHaveLength(2);
      },
      { timeout: 5000 },
    );
  });
});

// helper used in another test to ensure blendPixel import stays exercised
it('blend helper sanity', () => {
  const data = new Uint8ClampedArray(4);
  blendPixel(data, 0, 255, 0, 0, 1, 'normal');
  expect(data[0]).toBe(255);
});
