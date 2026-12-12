// Loads data for a page: the data once there, the error if it failed, and
// reload. A late answer from a previous load (deps changed since) is dropped.

import { type DependencyList, useCallback, useEffect, useRef, useState } from "react";
import { type ApiError, toApiError } from "../api/http";

export interface Loaded<T> {
  data: T | null;
  setData: (data: T) => void;
  error: ApiError | null;
  reload: () => Promise<void>;
}

export function useLoad<T>(load: () => Promise<T>, deps: DependencyList): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const latest = useRef(0);

  // load changes with deps only: the caller lists what it reads.
  const reload = useCallback(async () => {
    const id = ++latest.current;
    try {
      const d = await load();
      if (id !== latest.current) return;
      setData(d);
      setError(null);
    } catch (e) {
      if (id === latest.current) setError(toApiError(e));
    }
  }, deps);

  useEffect(() => {
    setData(null);
    void reload();
  }, [reload]);

  return { data, setData, error, reload };
}
