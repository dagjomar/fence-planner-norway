import { useCallback, useEffect, useState } from "react";
import type { TempFeature } from "@/types";

const KEY = "gjerdeplan.temp.v1";
const HISTORY_LIMIT = 30;

interface State {
  present: TempFeature[];
  past: TempFeature[][];
  future: TempFeature[][];
}

const initial: State = { present: [], past: [], future: [] };

export function useTempLayer() {
  const [state, setState] = useState<State>(initial);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as TempFeature[];
        if (Array.isArray(parsed)) setState({ present: parsed, past: [], future: [] });
      }
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  const commit = useCallback((next: TempFeature[]) => {
    setState((s) => ({
      present: next,
      past: [...s.past.slice(-HISTORY_LIMIT), s.present],
      future: [],
    }));
  }, []);

  const persist = useCallback(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state.present));
    } catch {
      // ignore
    }
  }, [state.present]);

  const add = useCallback((f: TempFeature) => commit([...state.present, f]), [commit, state.present]);
  const update = useCallback(
    (id: string, patch: Partial<TempFeature["properties"]>) =>
      commit(
        state.present.map((f) =>
          f.id === id ? { ...f, properties: { ...f.properties, ...patch } } : f,
        ),
      ),
    [commit, state.present],
  );
  const updateGeometry = useCallback(
    (id: string, geometry: TempFeature["geometry"]) =>
      commit(state.present.map((f) => (f.id === id ? { ...f, geometry } : f))),
    [commit, state.present],
  );
  const remove = useCallback((id: string) => commit(state.present.filter((f) => f.id !== id)), [commit, state.present]);
  const clear = useCallback(() => commit([]), [commit]);
  const importMany = useCallback((fs: TempFeature[]) => commit([...state.present, ...fs]), [commit, state.present]);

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

  return {
    features: state.present,
    hydrated,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    add,
    update,
    updateGeometry,
    remove,
    clear,
    importMany,
    undo,
    redo,
    persist,
  };
}
