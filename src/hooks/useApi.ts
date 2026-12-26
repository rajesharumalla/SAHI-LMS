import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';
import { noteQuietUpdate, subscribeToChanges } from '../services/liveData';

export interface UseApiResult<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
  setData: React.Dispatch<React.SetStateAction<T | null>>;
}

const messageOf = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong while loading data.');

/**
 * Small data-fetching helper for the mock service layer.
 * Handles loading, error and race conditions (ignores stale responses). When stored data changes,
 * here or in another tab, it reads again quietly: no loading state, and nothing is redrawn unless
 * the result is different.
 */
export function useApi<T>(fetcher: () => Promise<T>, deps: DependencyList = []): UseApiResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  // The newest read wins. A change that arrives during a visible load is read right after it.
  const latest = useRef(0);
  const busy = useRef(false);
  const missed = useRef<{ fromOtherTab: boolean } | null>(null);

  const readQuietly = useCallback((fromOtherTab: boolean) => {
    if (busy.current) { missed.current = { fromOtherTab }; return; }
    const id = ++latest.current;
    Promise.resolve().then(fetcherRef.current).then((result) => {
      if (id !== latest.current) return;
      if (fromOtherTab) noteQuietUpdate();
      setError(null);
      setData((prev) => (JSON.stringify(prev) === JSON.stringify(result) ? prev : result));
    }).catch((err: unknown) => {
      if (id !== latest.current) return;
      setData(null);
      setError(messageOf(err));
    });
  }, []);

  useEffect(() => {
    const id = ++latest.current;
    busy.current = true;
    missed.current = null;
    setLoading(true);
    setError(null);
    Promise.resolve().then(fetcherRef.current)
      .then((result) => {
        if (id === latest.current) setData(result);
      })
      .catch((err: unknown) => {
        if (id !== latest.current) return;
        setData(null);
        setError(messageOf(err));
      })
      .finally(() => {
        if (id !== latest.current) return;
        busy.current = false;
        setLoading(false);
        if (missed.current) readQuietly(missed.current.fromOtherTab);
        missed.current = null;
      });
    return () => { latest.current += 1; busy.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  useEffect(() => subscribeToChanges(readQuietly), [readQuietly]);

  const refetch = useCallback(() => setTick((n) => n + 1), []);
  return { data, loading, error, refetch, setData };
}
