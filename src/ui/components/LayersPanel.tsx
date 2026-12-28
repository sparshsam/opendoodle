import { useEffect, useState } from 'react';
import { LAYER_BLEND_MODES, type LayerBlendMode } from '../../engine/surface/pixels';
import { Glyph } from '../icons/Glyphs';
import { Sheet } from './Sheet';
import { Slider } from './Slider';
import { LayerThumb } from './LayerThumb';
import type { EditorController, LayerSummary, UiSnapshot } from '../editor/editor-controller';

function LayerRow({
  layer,
  controller,
  revision,
}: {
  layer: LayerSummary;
  controller: EditorController;
  revision: number;
}) {
  const [name, setName] = useState(layer.name);
  useEffect(() => {
    setName(layer.name);
  }, [layer.name]);
  const commitName = () => {
    const next = name.trim() || layer.name;
    if (next !== layer.name) controller.setLayerProps(layer.id, { name: next.slice(0, 80) });
    setName(next);
  };
  return (
    <li className={`layer-row${layer.active ? ' is-active' : ''}`}>
      <button
        type="button"
        className="layer-row__select"
        onClick={() => controller.setActiveLayer(layer.id)}
        aria-label={`Make ${layer.name} the active layer`}
        aria-pressed={layer.active}
      >
        <LayerThumb controller={controller} layerId={layer.id} revision={revision} />
      </button>
      <div className="layer-row__main">
        <label className="visually-hidden" htmlFor={`layer-name-${layer.id}`}>
          Layer name
        </label>
        <input
          id={`layer-name-${layer.id}`}
          className="layer-name"
          value={name}
          maxLength={80}
          onFocus={() => controller.setActiveLayer(layer.id)}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') {
              setName(layer.name);
              e.currentTarget.blur();
            }
          }}
        />
        <span className="layer-row__meta">
          {layer.kind === 'lineart' ? 'Line art' : 'Paint'}
          {layer.active ? ' · active' : ''}
          {layer.opacity < 1 ? ` · ${Math.round(layer.opacity * 100)}%` : ''}
        </span>
      </div>
      <button
        type="button"
        className="icon-button icon-button--small"
        onClick={() => controller.setLayerProps(layer.id, { visible: !layer.visible })}
        aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
        aria-pressed={!layer.visible}
        title={layer.visible ? 'Hide layer' : 'Show layer'}
      >
        <Glyph name={layer.visible ? 'eye' : 'eye-off'} size={17} />
      </button>
      <button
        type="button"
        className={`icon-button icon-button--small${layer.locked ? ' is-active' : ''}`}
        onClick={() => controller.setLayerProps(layer.id, { locked: !layer.locked })}
        aria-label={layer.locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`}
        aria-pressed={layer.locked}
        title={layer.locked ? 'Unlock layer' : 'Lock layer'}
      >
        <Glyph name={layer.locked ? 'lock' : 'unlock'} size={17} />
      </button>
    </li>
  );
}

export function LayersPanel({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  const topDown = [...snap.layers].reverse();
  const activeIndex = controller.doc.layers.findIndex((l) => l.id === snap.activeLayerId);
  const active = snap.layers.find((l) => l.id === snap.activeLayerId);
  const total = snap.layers.length;
  return (
    <Sheet open={snap.panel === 'layers'} title="Layers" onClose={() => controller.closePanel()} variant="side" id="layers-panel">
      <div className="layers-actions">
        <button type="button" className="btn btn--primary btn--small" onClick={() => controller.addLayer()}>
          <Glyph name="plus" size={15} /> Add layer
        </button>
        <button
          type="button"
          className="btn btn--secondary btn--small"
          onClick={() => controller.duplicateLayer(snap.activeLayerId)}
        >
          <Glyph name="duplicate" size={15} /> Duplicate
        </button>
        <button
          type="button"
          className="btn btn--secondary btn--small"
          onClick={() => controller.mergeDown(snap.activeLayerId)}
          disabled={!active || activeIndex <= 0 || active.locked}
          title="Merge this layer into the one below"
        >
          <Glyph name="merge" size={15} /> Merge down
        </button>
        <button
          type="button"
          className="btn btn--secondary btn--small"
          onClick={() => controller.clearLayer(snap.activeLayerId)}
          disabled={!active || active.locked || active.kind === 'lineart'}
          title="Clear all pixels on the active layer"
        >
          <Glyph name="trash-selection" size={15} /> Clear
        </button>
        <button
          type="button"
          className="btn btn--danger btn--small"
          onClick={() => controller.removeLayer(snap.activeLayerId)}
          disabled={total <= 1 || !active || active.locked}
        >
          <Glyph name="trash" size={15} /> Delete
        </button>
      </div>

      <ul className="layer-list" aria-label="Layers, top first">
        {topDown.map((layer) => (
          <LayerRow key={layer.id} layer={layer} controller={controller} revision={snap.revision} />
        ))}
      </ul>

      {active ? (
        <div className="panel-section">
          <h3 className="panel-heading">Active layer · {active.name}</h3>
          <div className="chip-row">
            <button
              type="button"
              className="btn btn--secondary btn--small"
              onClick={() => controller.moveLayer(active.id, activeIndex + 1)}
              disabled={activeIndex >= total - 1}
              aria-label="Move active layer up"
            >
              <Glyph name="arrow-up" size={15} /> Move up
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--small"
              onClick={() => controller.moveLayer(active.id, activeIndex - 1)}
              disabled={activeIndex <= 0}
              aria-label="Move active layer down"
            >
              <Glyph name="arrow-down" size={15} /> Move down
            </button>
          </div>
          <Slider
            id="layer-opacity"
            label="Opacity"
            value={active.opacity}
            min={0}
            max={1}
            step={0.05}
            unit="%"
            onChange={(v) => controller.setLayerProps(active.id, { opacity: v })}
          />
          <label className="field">
            <span className="field__label">Blend mode</span>
            <select
              className="input"
              value={active.blendMode}
              onChange={(e) => controller.setLayerProps(active.id, { blendMode: e.target.value as LayerBlendMode })}
            >
              {LAYER_BLEND_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          {active.locked ? <p className="panel-note">This layer is locked. Unlock it to draw or edit.</p> : null}
        </div>
      ) : null}
    </Sheet>
  );
}
