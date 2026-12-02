"use client";

import { useEffect, useState } from "react";
import { messageOf } from "./api";

export interface LoadState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

/**
 * Loads data when the component mounts and again whenever a dependency changes. The previous data stays on
 * screen while the new data loads, so lists do not flicker. Pass `enabled` = false to skip loading.
 */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[], enabled = true): LoadState<T> {
  const [state, setState] = useState<LoadState<T>>({ data: null, error: null, loading: enabled });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true }));
    load()
      .then((data) => {
        if (!cancelled) setState({ data, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (!cancelled) setState((prev) => ({ ...prev, error: messageOf(error), loading: false }));
      });
    return () => {
      cancelled = true;
    };
    // The caller lists exactly the values that should trigger a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  return state;
}

/** A value that follows `value` after it has stopped changing for `delayMs`. Keeps search from asking on every key. */
export function useDebounced<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
