import { useEffect, useState } from 'react';
import { Header, UpdateBanner } from '../components/Header';
import { Footer } from '../components/Footer';
import { Link } from '../app/router';
import { useServices } from '../app/services';
import { DocumentController } from '../../engine/document/controller';
import type { DoodleDocument } from '../../engine/document/document';
import { EditorController, type ToolId } from '../editor/editor-controller';
import { CanvasStage } from '../editor/CanvasStage';
import { useEditorSnapshot } from '../editor/useEditor';
import { TopBar } from '../components/TopBar';
import { ToolsRail } from '../components/ToolsRail';
import { ToolOptionsBar } from '../components/ToolOptionsBar';
import { InstrumentDock } from '../components/InstrumentDock';
import { ZoomControls } from '../components/ZoomControls';
import { PencilCase } from '../components/PencilCase';
import { InstrumentPanel } from '../components/InstrumentPanel';
import { ColorPanel } from '../components/ColorPanel';
import { SizePanel } from '../components/SizePanel';
import { PaperPanel } from '../components/PaperPanel';
import { SymmetryPanel } from '../components/SymmetryPanel';
import { LayersPanel } from '../components/LayersPanel';
import { MorePanel } from '../components/MorePanel';
import { HelpDialog } from '../components/HelpDialog';
import { errorMessage } from '../errors';
import { Glyph } from '../icons/Glyphs';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; controller: EditorController };

const TOOL_KEYS: Record<string, ToolId> = {
  v: 'select',
  b: 'draw',
  g: 'fill',
  u: 'shape',
  m: 'smudge',
  r: 'ruler',
  o: 'stencil',
  i: 'eyedropper',
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function EditorView({ controller }: { controller: EditorController }) {
  const snap = useEditorSnapshot(controller);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const state = controller.getSnapshot();
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key;

      if (key === 'Escape') {
        if (state.panel !== 'none') controller.closePanel();
        else controller.handleEscape();
        return;
      }
      if (state.panel !== 'none') {
        if (key === '?') controller.closePanel();
        return;
      }
      if (mod && key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) controller.redo();
        else controller.undo();
        return;
      }
      if (mod && key.toLowerCase() === 'y') {
        e.preventDefault();
        controller.redo();
        return;
      }
      if (mod && key.toLowerCase() === 'c') {
        if (state.hasSelection || state.hasFloating) {
          e.preventDefault();
          controller.copyToClipboard();
        }
        return;
      }
      if (mod && key.toLowerCase() === 'x') {
        if (state.hasSelection || state.hasFloating) {
          e.preventDefault();
          controller.cutToClipboard();
        }
        return;
      }
      if (mod && key.toLowerCase() === 'v') {
        if (state.hasClipboard) {
          e.preventDefault();
          controller.pasteFromClipboard();
        }
        return;
      }
      if (mod || e.altKey) return;
      if (key === 'Enter') {
        if (state.hasFloating) {
          e.preventDefault();
          controller.endFloating();
        }
        return;
      }
      if (key === 'Delete' || key === 'Backspace') {
        if (state.hasSelection || state.hasFloating) {
          e.preventDefault();
          controller.deleteSelection();
        }
        return;
      }
      if (key === '[') {
        e.preventDefault();
        controller.nudgeSize(-1);
        return;
      }
      if (key === ']') {
        e.preventDefault();
        controller.nudgeSize(1);
        return;
      }
      if (key === ' ' && !state.spaceDown) {
        e.preventDefault();
        controller.setSpaceDown(true);
        return;
      }
      if (key === '+' || key === '=') {
        e.preventDefault();
        controller.zoomBy(1.2);
        return;
      }
      if (key === '-' || key === '_') {
        e.preventDefault();
        controller.zoomBy(1 / 1.2);
        return;
      }
      if (key === '0') {
        e.preventDefault();
        controller.fitView();
        return;
      }
      if (key === '?') {
        controller.openPanel('help');
        return;
      }
      const tool = TOOL_KEYS[key.toLowerCase()];
      if (tool) controller.setTool(tool);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' && controller.spaceDown) {
        controller.setSpaceDown(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [controller]);

  return (
    <div className="editor-root" data-tool={snap.tool}>
      <TopBar controller={controller} snap={snap} />
      <UpdateBanner />
      <CanvasStage controller={controller} tool={snap.tool} />
      <ToolsRail controller={controller} snap={snap} />
      <ToolOptionsBar controller={controller} snap={snap} />
      <ZoomControls controller={controller} snap={snap} />
      <InstrumentDock controller={controller} snap={snap} />

      {snap.hintVisible ? (
        <div className="canvas-hint" aria-live="polite">
          <Glyph name="sparkle" size={16} />
          <span>Make your first mark — pick a supply below.</span>
        </div>
      ) : null}

      {snap.recovered ? (
        <div className="recovered-banner" role="status">
          <span>Recovered your last session.</span>
          <button type="button" className="btn btn--secondary btn--small" onClick={() => controller.dismissRecovery()}>
            Got it
          </button>
        </div>
      ) : null}

      <div className="editor-toasts" role="status" aria-live="polite">
        {snap.toasts.map((toast) => (
          <div key={toast.id} className="toast">
            {toast.text}
          </div>
        ))}
      </div>

      <PencilCase controller={controller} snap={snap} />
      <InstrumentPanel controller={controller} snap={snap} />
      <ColorPanel controller={controller} snap={snap} />
      <SizePanel controller={controller} snap={snap} />
      <PaperPanel controller={controller} snap={snap} />
      <SymmetryPanel controller={controller} snap={snap} />
      <LayersPanel controller={controller} snap={snap} />
      <MorePanel controller={controller} snap={snap} />
      <HelpDialog controller={controller} snap={snap} />
    </div>
  );
}

export default function EditorPage({ id }: { id: string }) {
  const { repo, codec } = useServices();
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    (async () => {
      try {
        let doc: DoodleDocument | null = null;
        let recovered = false;
        const record = await repo.driver.getDocument(id);
        const recovery = await repo.loadRecovery();
        if (recovery && recovery.document.id === id && (!record || recovery.savedAt > record.updatedAt)) {
          doc = recovery.document;
          recovered = true;
        } else if (record) {
          const loaded = await repo.loadDocument(id);
          doc = loaded?.document ?? null;
        }
        if (cancelled) return;
        if (!doc) {
          setState({
            status: 'error',
            message: 'This page could not be found on this device. It may have been deleted or belongs to another browser.',
          });
          return;
        }
        const controller = new EditorController({
          controller: new DocumentController(doc),
          repo,
          codec,
          recovered,
        });
        setState({ status: 'ready', controller });
      } catch (error) {
        if (!cancelled) {
          setState({ status: 'error', message: errorMessage(error, 'This page could not be opened.') });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, repo, codec]);

  useEffect(() => {
    if (state.status !== 'ready') return;
    const controller = state.controller;
    return () => controller.dispose();
  }, [state]);

  if (state.status === 'loading') {
    return (
      <div className="editor-loading" role="status" aria-live="polite">
        <Glyph name="sparkle" size={22} />
        <p>Opening your page…</p>
        <Link to="/" className="btn btn--secondary btn--small">
          Back to the desk
        </Link>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="page">
        <Header />
        <main id="main" className="prose-page prose-page--center">
          <p className="overline">Something went wrong</p>
          <h1 className="display display--section">We couldn't open that page.</h1>
          <p className="prose-lede">{state.message}</p>
          <div className="prose-actions">
            <Link to="/" className="btn btn--primary btn--large">
              Back to the desk
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return <EditorView controller={state.controller} />;
}
