import { useCallback, useEffect, useState } from "react";
import { logReview, type ProgressState, type Settings } from "@/lib/dutch/progress";
import { createCardState, review, type Grade } from "@/lib/dutch/scheduler";
import { loadProgress, saveProgress } from "@/lib/dutch/storage";

/**
 * Fremgangstilstand lagret i localStorage.
 *
 * Tilstanden er `null` fram til den er hentet i en effekt, slik at server- og
 * klientrenderingen starter likt. Komponenter som bruker hooken må håndtere
 * `null` framfor å anta at det finnes data.
 */
export function useDutchProgress() {
  const [state, setState] = useState<ProgressState | null>(null);

  useEffect(() => {
    setState(loadProgress());
  }, []);

  useEffect(() => {
    if (state) saveProgress(state);
  }, [state]);

  const gradeCard = useCallback((id: string, grade: Grade, seconds: number) => {
    setState((current) => {
      if (!current) return current;
      const existing = current.cards[id];
      const now = new Date();
      const before = existing ?? createCardState(id, now);
      const after = review(before, grade, {
        now,
        departureDate: current.departureDate,
      });
      const logged = logReview(
        { ...current, cards: { ...current.cards, [id]: after } },
        {
          isNew: before.stage === "new",
          correct: grade === "good" || grade === "easy",
          seconds,
        },
        now,
      );
      return logged;
    });
  }, []);

  const toggleTask = useCallback((taskId: string) => {
    setState((current) => {
      if (!current) return current;
      const done = current.tasksDone.includes(taskId);
      return {
        ...current,
        tasksDone: done
          ? current.tasksDone.filter((id) => id !== taskId)
          : [...current.tasksDone, taskId],
      };
    });
  }, []);

  const setDepartureDate = useCallback((departureDate: string) => {
    setState((current) => (current ? { ...current, departureDate } : current));
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((current) =>
      current ? { ...current, settings: { ...current.settings, ...patch } } : current,
    );
  }, []);

  const replaceState = useCallback((next: ProgressState) => {
    setState(next);
  }, []);

  return {
    state,
    ready: state !== null,
    gradeCard,
    toggleTask,
    setDepartureDate,
    updateSettings,
    replaceState,
  };
}
