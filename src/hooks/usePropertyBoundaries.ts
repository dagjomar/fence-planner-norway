import { useEffect, useMemo, useState } from "react";
import {
  EMPTY_PROPERTY_BOUNDARIES,
  fetchPropertyBoundaries,
} from "@/lib/matrikkel";
import type { ProjectProperty, PropertyBoundaryCollection } from "@/types";

/** Loads Matrikkel teiger from Norgeskart when enabled. */
export function usePropertyBoundaries(enabled: boolean, properties: ProjectProperty[] | undefined) {
  const [data, setData] = useState<PropertyBoundaryCollection>(EMPTY_PROPERTY_BOUNDARIES);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const propertyKey = useMemo(
    () => (properties ?? []).map((p) => `${p.code}:${p.teigPath}`).join("|"),
    [properties],
  );

  useEffect(() => {
    if (!enabled || !properties?.length) {
      setLoading(false);
      setError(null);
      return;
    }

    const ac = new AbortController();
    setLoading(true);
    setError(null);

    fetchPropertyBoundaries(properties, ac.signal)
      .then((collection) => {
        if (ac.signal.aborted) return;
        setData(collection);
        setLoading(false);
      })
      .catch((e) => {
        if (ac.signal.aborted) return;
        setError((e as Error).message);
        setLoading(false);
      });

    return () => ac.abort();
    // propertyKey captures identity of the property list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, propertyKey]);

  return { data, loading, error };
}
