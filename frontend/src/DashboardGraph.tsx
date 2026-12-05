import { useState } from 'react';

type Series = { name: string; color: string; values: number[] };

// Each date has a full-height interactive target, including dates with zero values.
export default function DashboardGraph({ labels, series, bars = false }: {
    labels: string[];
    series: Series[];
    bars?: boolean;
}) {
    const [active, setActive] = useState<number | null>(null);
    const W = 720, H = 240, L = 58, R = 18, T = 16, B = 40;
    const max = Math.max(1, ...series.flatMap(s => s.values));
    // Round the axis to a multiple of four so integer tick labels remain distinct.
    const magnitude = Math.pow(10, Math.floor(Math.log10(max / 4)));
    const tick = Math.max(1, Math.ceil(max / 4 / magnitude) * magnitude);
    const top = 4 * tick;
    const step = (W - L - R) / Math.max(1, labels.length);
    const x = (i: number) => L + step * (i + .5);
    const y = (v: number) => H - B - v / top * (H - B - T);
    const width = Math.min(12, step / (series.length + 1));
    const selected = active !== null && active < labels.length ? active : null;
    const description = (i: number) => `${labels[i]}: ${series.map(s => `${s.name}: ${(s.values[i] ?? 0).toLocaleString()} units`).join(', ')}`;

    return <>
        <svg className="graph" viewBox={`0 0 ${W} ${H}`} role="group"
            aria-label={`${series.map(s => s.name).join(' and ')} chart. Focus a date to read its values.`}
            onPointerLeave={() => setActive(null)}>
            {[0, 1, 2, 3, 4].map(i => <g key={i}>
                <line x1={L} y1={y(tick * i)} x2={W - R} y2={y(tick * i)} stroke="#d8dce3" />
                <text x={L - 8} y={y(tick * i) + 4} textAnchor="end" fontSize="12" fill="#64748b">{(tick * i).toLocaleString()}</text>
            </g>)}
            {labels.map((label, i) => labels.length > 14 && i % 5 !== 0 && i !== labels.length - 1 ? null :
                <text key={i} x={x(i)} y={H - 12} textAnchor="middle" fontSize="11" fill="#64748b">{label}</text>)}
            {selected !== null && <line x1={x(selected)} x2={x(selected)} y1={T} y2={H - B} stroke="#94a3b8" strokeDasharray="4 4" />}
            {series.map((s, j) => bars ? <g key={s.name}>
                {s.values.map((v, i) => <rect key={i} x={x(i) + (j - (series.length - 1) / 2) * width * 1.25 - width / 2} y={y(v)} width={width} height={Math.max(0, H - B - y(v))} fill={s.color} rx="3" />)}
            </g> : <g key={s.name}>
                <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" />
                {s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={selected === i ? 6 : 4} fill={s.color} />)}
            </g>)}
            {/* Draw targets last so overlapping lines and zero-height bars remain interactive. */}
            {labels.map((label, i) => <rect key={`${label}-${i}`} x={L + step * i} y={T} width={step} height={H - B - T + 8} fill="transparent" pointerEvents="all" tabIndex={0} role="button" aria-label={description(i)}
                style={{ cursor: 'crosshair' }} onPointerEnter={() => setActive(i)} onPointerMove={() => setActive(i)} onClick={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} onKeyDown={e => { if (e.key === 'Escape') setActive(null); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setActive(i); } }} />)}
        </svg>
        <div className="legend">{series.map(s => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}</div>
        {/* Visible readout does not rely on the browser's delayed SVG title tooltip. */}
        <div style={{ minHeight: 55, marginTop: 10, padding: '8px 10px', borderRadius: 6, background: '#f5f7fa', fontSize: 12, textAlign: 'center' }} aria-live="polite">
            {selected === null ? <span className="muted">Hover, tap or focus a date to see quantities.</span> : <>
                <strong>{labels[selected]}</strong>
                <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 12, marginTop: 5 }}>
                    {series.map(s => <span key={s.name} style={{ color: '#334155' }}><span style={{ color: s.color }}>● </span>{s.name}: <b>{(s.values[selected] ?? 0).toLocaleString()} units</b></span>)}
                </div>
            </>}
        </div>
    </>;
}
