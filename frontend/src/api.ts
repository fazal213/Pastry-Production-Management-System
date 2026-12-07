import { useCallback, useEffect, useRef, useState } from 'react';
// Vite proxies /api locally; production should serve frontend and API on one origin.
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> { const response = await fetch('/api' + path, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) }); const data = await response.json(); if (!response.ok)
    throw new Error(data.error || 'Request failed'); return data as T; }
// Initial requests synchronize with the server; manual reloads set loading in their caller.
export function useData<T>(path: string, initial: T) {
    const [data, setData] = useState<T>(initial);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [previousPath, setPreviousPath] = useState(path);
    const requests = useRef({ latest: 0 });

    if (previousPath !== path) {
        setPreviousPath(path);
        setLoading(true);
        setError('');
    }

    // A superseded request must not overwrite a newer response.
    const fetchData = useCallback(() => {
        const request = ++requests.current.latest;
        return api<T>(path).then(next => {
            if (request === requests.current.latest) {
                setData(next);
                setError('');
            }
        }).catch(e => {
            if (request === requests.current.latest) setError((e as Error).message);
        }).finally(() => {
            if (request === requests.current.latest) setLoading(false);
        });
    }, [path]);

    const reload = useCallback(async () => {
        setLoading(true);
        await fetchData();
    }, [fetchData]);

    useEffect(() => {
        const requestState = requests.current;
        void fetchData();
        return () => { requestState.latest++; };
    }, [fetchData]);

    return { data, setData, error, loading, reload };
}
export const money = (n: number) => n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const localDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const displayDay = (s: string) => s.slice(0, 10).split('-').reverse().join('/');
export const unitName = (s: string) => (({ KG: 'kg', G: 'g', LITER: 'liter', ML: 'ml', UNIT: 'unit' } as Record<string, string>)[s] || s);
export function csv(name: string, rows: (string | number)[][]) { const safe = (v: string | number) => { let s = String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s))
    s = "'" + s; return '"' + s.replaceAll('"', '""') + '"'; }; const url = URL.createObjectURL(new Blob([rows.map(r => r.map(safe).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = name + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
