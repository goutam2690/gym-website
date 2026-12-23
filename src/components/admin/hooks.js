'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client-api';

/** GET + loading/error state + reload. Pass null to skip. Previous data stays visible while refreshing. */
export function useApi(path) {
  const router = useRouter();
  const [state, setState] = useState({ key: null, data: null, error: null });
  const [version, setVersion] = useState(0);
  const key = path && `${path}#${version}`;

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => setState({ key, data, error: null }))
      .catch((error) => {
        if (error.name === 'AbortError') return;
        if (error.status === 401) router.replace('/admin/login');
        else setState({ key, data: null, error: error.message });
      });
    return () => controller.abort();
  }, [path, key, router]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data: state.data, error: state.error, loading: Boolean(path) && state.key !== key, reload };
}

export function useDebounced(value, delay = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

export function queryString(params) {
  const entries = Object.entries(params).filter(([, v]) => v !== '' && v != null);
  return new URLSearchParams(entries).toString();
}

/** Filters + page for a list endpoint. Changing any filter returns to page one. */
export function useList(endpoint, initial = {}) {
  const [filters, setFilters] = useState(initial);
  const [page, setPage] = useState(1);
  const settled = useDebounced(filters, 250);
  const query = queryString(settled);
  const result = useApi(`${endpoint}?${queryString({ ...settled, page })}`);
  const setFilter = (name, value) => {
    setFilters((f) => ({ ...f, [name]: value }));
    setPage(1);
  };
  return { ...result, filters, setFilter, query, page, setPage };
}
