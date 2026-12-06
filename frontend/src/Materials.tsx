// Maintain an editable draft locally and persist all material changes in one database transaction.
import { useState } from 'react';
import { api, useData, csv, unitName } from './api';
import { ErrorBox, Footer, Plus } from './components';
import type { Material } from './types';
type Row = {
    key: number;
    id?: number;
    name: string;
    price: string;
    unit: Material['unit'];
};
export default function Materials() { const query = useData<Material[]>('/materials', []); const [rows, setRows] = useState<Row[]>([]), [removed, setRemoved] = useState<number[]>([]), [selected, setSelected] = useState<number[]>([]), [search, setSearch] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [page, setPage] = useState(1);
    // Reinitialize the editable draft only when a new saved dataset arrives.
    const [previousData, setPreviousData] = useState(query.data);
    if (query.data !== previousData) {
        setPreviousData(query.data);
        setRows(query.data.map(m => ({ ...m, key: m.id, price: String(m.price) })));
        setRemoved([]);
        setSelected([]);
    }
    const visible = rows.filter(r => r.name.toLowerCase().includes(search.toLowerCase())); const pages = Math.max(1, Math.ceil(visible.length / 10)); const current = Math.min(page, pages); const pageRows = visible.slice((current - 1) * 10, current * 10); const add = () => { setSearch(''); setPage(Math.ceil((rows.length + 1) / 10)); setRows(r => [...r, { key: -Date.now(), name: '', price: '', unit: 'KG' }]); }; const edit = (key: number, patch: Partial<Row>) => setRows(r => r.map(x => x.key === key ? { ...x, ...patch } : x)); function remove() { if (!selected.length) {
    setError('Select at least one material first.');
    return;
} setRemoved(r => [...r, ...rows.filter(x => selected.includes(x.key) && x.id).map(x => x.id!)]); setRows(r => r.filter(x => !selected.includes(x.key))); setSelected([]); } async function save() { setBusy(true); setError(''); try {
    if (rows.some(r => !r.name.trim() || r.price === ''))
        throw new Error('Complete all material names and prices.');
    query.setData(await api<Material[]>('/materials', 'PUT', { rows: rows.map(({ id, name, price, unit }) => ({ id, name, price, unit })), remove: removed }));
}
catch (e) {
    setError((e as Error).message);
}
finally {
    setBusy(false);
} } return <><section className="panel summary"><h2>Overall Raw Materials</h2><p className="blue strong">Total Raw Materials</p><b>{query.data.length.toString().padStart(2, '0')}</b></section><section className="panel table-panel"><div className="toolbar"><h2>Raw Materials</h2><input className="search" placeholder="Search raw material" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}/><button className="primary" onClick={add}>Add Raw Material</button><button className="danger" onClick={remove}>Remove Raw Material</button><button className="success" onClick={save} disabled={busy || query.loading}>Save Changes</button><button className="outline" onClick={() => csv('raw-materials', [['RM ID', 'Name', 'Price', 'Unit'], ...query.data.map(m => [m.id, m.name, String(m.price), unitName(m.unit)])])}>Download all</button></div><ErrorBox error={error || query.error}/><div className="table-scroll"><table><thead><tr><th><label className="inline"><input type="checkbox" checked={pageRows.length > 0 && pageRows.every(r => selected.includes(r.key))} onChange={e => setSelected(s => e.target.checked ? [...new Set([...s, ...pageRows.map(r => r.key)])] : s.filter(k => !pageRows.some(r => r.key === k)))}/>all</label></th><th>RM ID (Auto)</th><th>RM Name</th><th>Price (Rs.)</th><th>Measuring unit</th></tr></thead><tbody>{pageRows.map(r => <tr key={r.key}><td><input aria-label={'Select ' + r.name} type="checkbox" checked={selected.includes(r.key)} onChange={e => setSelected(s => e.target.checked ? [...s, r.key] : s.filter(k => k !== r.key))}/></td><td>{r.id || 'Auto'}</td><td><input value={r.name} onChange={e => edit(r.key, { name: e.target.value })}/></td><td><input type="number" min="0" step="0.01" value={r.price} onChange={e => edit(r.key, { price: e.target.value })}/></td><td><select value={r.unit} onChange={e => edit(r.key, { unit: e.target.value as Row['unit'] })}><option value="KG">per kg</option><option value="LITER">per liter</option><option value="UNIT">per unit</option></select></td></tr>)}<tr><td colSpan={5}><Plus onClick={add}/></td></tr></tbody></table></div><Footer note="Can modify Raw Material details directly by clicking on it, except RM ID." page={current} pages={pages} onPage={setPage}/></section></>; }
