import { useEffect, useState } from "react";

/** Sync-loaded static JSON from /public/data */
export function useStaticJson<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let ok = true;
    fetch(path)
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
        return r.json();
      })
      .then((j) => ok && setData(j as T))
      .catch((e) => ok && setError((e as Error).message));
    return () => {
      ok = false;
    };
  }, [path]);
  return { data, error };
}
