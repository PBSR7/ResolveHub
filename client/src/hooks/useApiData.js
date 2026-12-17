import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

/**
 * Loads `path` through the authenticated API wrapper (pass null to skip loading).
 * Keeps the previous data on screen while refetching (no spinner flash on filter changes)
 * and cancels in-flight requests when the path changes or the component unmounts.
 */
export function useApiData(path) {
  const { api } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api(path, { signal: controller.signal })
      .then((result) => {
        setData(result);
        setLoading(false);
      })
      .catch((e) => {
        if (e.name === 'AbortError') return;
        setError(e.message);
        setLoading(false);
      });
    return () => controller.abort();
  }, [api, path, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, setData, error, loading, reload };
}

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · ResolveHub` : 'ResolveHub | Support workspace';
  }, [title]);
}

export function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
