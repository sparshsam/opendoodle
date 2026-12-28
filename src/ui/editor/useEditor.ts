import { useSyncExternalStore } from 'react';
import type { EditorController, UiSnapshot } from './editor-controller';

export function useEditorSnapshot(controller: EditorController): UiSnapshot {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
}
