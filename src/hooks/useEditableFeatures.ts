import { useCallback, useEffect, useState } from "react";
import type { EditableCollection, EditableFeature } from "@/types";

const HISTORY_LIMIT = 30;

interface State {
  present: EditableFeature[];
  past: EditableFeature[][];
  future: EditableFeature[][];
}

const initial: State = { present: [], past: [], future: [] };

export function toEditableFeatures(collection: EditableCollection): EditableFeature[] {
  return collection.features.map((f) => ({
    type: "Feature" as const,
    id: f.id,
    geometry: f.geometry,
    properties: { ...f.properties },
  }));
}

export function useEditableFeatures(staticData: EditableCollection | null | undefined) {
  const [state, setState] = useState<State>(initial);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!staticData || initialized) return;
    setState({ present: toEditableFeatures(staticData), past: [], future: [] });
    setInitialized(true);
  }, [staticData, initialized]);

  const commit = useCallback((next: EditableFeature[]) => {
    setState((s) => ({
      present: next,
      past: [...s.past.slice(-HISTORY_LIMIT), s.present],
      future: [],
    }));
  }, []);

  const add = useCallback(
    (f: EditableFeature) => commit([...state.present, f]),
    [commit, state.present],
  );

  const updateProperties = useCallback(
    (id: string, patch: Record<string, unknown>) =>
      commit(
        state.present.map((f) =>
          f.id === id ? { ...f, properties: { ...f.properties, ...patch } } : f,
        ),
      ),
    [commit, state.present],
  );

  const updateGeometry = useCallback(
    (id: string, geometry: EditableFeature["geometry"]) =>
      commit(state.present.map((f) => (f.id === id ? { ...f, geometry } : f))),
    [commit, state.present],
  );

  const remove = useCallback(
    (id: string) => commit(state.present.filter((f) => f.id !== id)),
    [commit, state.present],
  );

  const replaceAll = useCallback(
    (features: EditableFeature[]) => commit(features),
    [commit],
  );

  const undo = useCallback(() => {
    setState((s) => {
      if (s.past.length === 0) return s;
      const prev = s.past[s.past.length - 1];
      return { present: prev, past: s.past.slice(0, -1), future: [s.present, ...s.future] };
    });
  }, []);

  const redo = useCallback(() => {
    setState((s) => {
      if (s.future.length === 0) return s;
      const next = s.future[0];
      return { present: next, past: [...s.past, s.present], future: s.future.slice(1) };
    });
  }, []);

  const resetToStatic = useCallback(() => {
    if (!staticData) return;
    commit(toEditableFeatures(staticData));
  }, [staticData, commit]);

  return {
    features: state.present,
    initialized,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    add,
    updateProperties,
    updateGeometry,
    remove,
    replaceAll,
    undo,
    redo,
    resetToStatic,
  };
}
