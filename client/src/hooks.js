import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from './api.js';

export function useAsync(loader, deps, { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, meta: undefined, error: null, errorStatus: null, loading: enabled });
  const [tick, setTick] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    if (!enabled) { setState({ data: null, meta: undefined, error: null, errorStatus: null, loading: false }); return undefined; }
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    loaderRef.current(ctrl.signal)
      .then((r) => { if (!ctrl.signal.aborted) setState({ data: r.data, meta: r.meta, error: null, errorStatus: null, loading: false }); })
      .catch((err) => { if (err.name !== 'AbortError' && !ctrl.signal.aborted) setState({ data: null, meta: undefined, error: errorMessage(err), errorStatus: err.status ?? null, loading: false }); });
    return () => ctrl.abort();
  }, [...deps, tick, enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback((fn) => setState((s) => ({ ...s, data: typeof fn === 'function' ? fn(s.data) : fn })), []);
  return { ...state, reload, setData };
}

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function useTitle(title) {
  useEffect(() => { document.title = title ? `${title} · Sound Cove` : 'Sound Cove'; }, [title]);
}
