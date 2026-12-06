import { useEffect, useId, type ReactNode } from 'react';
export function Logo({ className = '' }: {
    className?: string;
}) { return <img className={'logo ' + className} src="/logo.svg" alt="Raja Bojun"/>; }
const paths: Record<string, ReactNode> = { users: <><circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M17 4a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 5v2"/></>,  dashboard: <><path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"/></>, orders: <><path d="m3 6 9-3 9 3v14H3zM3 6l9 4 9-4M12 10v10M8 5l9 4v5"/></>, recipes: <><rect x="5" y="3" width="14" height="18" rx="2"/><path d="m8 8 1 1 2-2m2 1h3m-8 5 1 1 2-2m2 1h3m-8 5 1 1 2-2m2 1h3"/></>, production: <><path d="M3 19c-1-8 5-14 13-15l5 4-5 3-4-3-3 5 1 4-5 4zM9 13l7-2M5 21l4-4"/></>, reports: <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 17v-5m5 5V7m5 10V9"/></>, materials: <><path d="m3 3 4 1 3 14 11-3M8 8l10-2 2 9-10 3"/><circle cx="11" cy="21" r="1"/><circle cx="20" cy="19" r="1"/></>, settings: <><circle cx="12" cy="12" r="3"/><path d="m9 3 1 3 4 0 1-3 4 3-1 3 2 3 3 1-2 5-3-1-3 2-1 3-5-1-1-3-3-2-3 1-2-5 3-1 2-3-1-3z"/></>, logout: <><path d="M10 3H4v18h6m5-14 5 5-5 5m5-5H8"/></>, bell: <><path d="M5 18h14l-2-4V8a5 5 0 0 0-10 0v6zM10 21h4"/></>, search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></> };
export function Icon({ name }: {
    name: string;
}) { return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || <circle cx="12" cy="12" r="8"/>}</svg>; }
export function ErrorBox({ error }: {
    error: string;
}) { return error ? <p role="alert" className="error">{error}</p> : null; }
export function Plus({ onClick, label = 'Add row' }: {
    onClick: () => void;
    label?: string;
}) { return <button type="button" className="plus" title={label} aria-label={label} onClick={onClick}>+</button>; }
export function Footer({ note, page = 1, pages = 1, onPage }: {
    note?: string;
    page?: number;
    pages?: number;
    onPage?: (n: number) => void;
}) { return <div className="table-footer">{note && <p className="hint">{note}</p>}<div className="spread"><button className="outline" disabled={page <= 1} onClick={() => onPage?.(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="outline" disabled={page >= pages} onClick={() => onPage?.(page + 1)}>Next</button></div></div>; }
export function Modal({ title, children, onClose }: {
    title: string;
    children: ReactNode;
    onClose: () => void;
}) { const titleId = useId(); useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape')
    onClose(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [onClose]); return <div className="modal-backdrop" onClick={onClose}><section className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={e => e.stopPropagation()}><div className="spread"><h2 id={titleId}>{title}</h2><button className="outline" onClick={onClose} aria-label="Close">×</button></div>{children}</section></div>; }
// Data-driven SVG graphs: axes and shapes are recalculated from live API results, not screenshots.
export function Graph({ labels, series, bars = false }: {
    labels: string[];
    series: {
        name: string;
        color: string;
        values: number[];
    }[];
    bars?: boolean;
}) { const W = 720, H = 240, L = 58, R = 18, T = 16, B = 40; const max = Math.max(1, ...series.flatMap(s => s.values)); const top = Math.ceil(max / Math.pow(10, Math.floor(Math.log10(max)))) * Math.pow(10, Math.floor(Math.log10(max))); const step = (W - L - R) / Math.max(1, labels.length); const x = (i: number) => L + step * (i + .5); const y = (v: number) => H - B - (v / top) * (H - B - T); return <><svg className="graph" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={series.map(s => s.name).join(' and ')}>{[0, .25, .5, .75, 1].map(f => <g key={f}><line x1={L} y1={y(top * f)} x2={W - R} y2={y(top * f)} stroke="#d8dce3"/><text x={L - 8} y={y(top * f) + 4} textAnchor="end" fontSize="12" fill="#64748b">{Math.round(top * f).toLocaleString()}</text></g>)}{labels.map((l, i) => (labels.length > 14 && i % 5 !== 0 && i !== labels.length - 1) ? null : <text key={i} x={x(i)} y={H - 12} textAnchor="middle" fontSize="11" fill="#64748b">{l}</text>)}{series.map((s, j) => bars ? <g key={s.name}>{s.values.map((v, i) => <rect key={i} x={x(i) + (j - (series.length - 1) / 2) * Math.min(18, step / (series.length + 1)) - 5} y={y(v)} width={Math.min(10, step / (series.length + 1))} height={Math.max(0, H - B - y(v))} fill={s.color} rx="4"><title>{labels[i]}: {s.name} {v}</title></rect>)}</g> : <g key={s.name}><polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round"/>{s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="4" fill={s.color}><title>{labels[i]}: {s.name} {v}</title></circle>)}</g>)}</svg><div className="legend">{series.map(s => <span key={s.name}><i style={{ background: s.color }}/>{s.name}</span>)}</div></>; }
