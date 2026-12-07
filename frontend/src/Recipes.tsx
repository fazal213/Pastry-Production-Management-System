// Synchronize material ID/name using a single ID; show a live cost preview, with authoritative cost calculated by the backend.
import { useState } from 'react';
import { api, useData, csv, money, unitName } from './api';
import { ErrorBox, Footer, Modal, Plus } from './components';
import type { Ingredient, Material, Recipe } from './types';
const blank = (): Ingredient => ({ materialId: 0, quantity: '', unit: 'G' });
export default function Recipes() { const q = useData<Recipe[]>('/recipes', []), materials = useData<Material[]>('/materials', []); const [search, setSearch] = useState(''), [selected, setSelected] = useState<number[]>([]), [editing, setEditing] = useState<Recipe | null>(null), [name, setName] = useState(''), [items, setItems] = useState<Ingredient[]>([]), [error, setError] = useState(''), [page, setPage] = useState(1), [busy, setBusy] = useState(false), [deleting, setDeleting] = useState(false); const filtered = q.data.filter(r => r.name.toLowerCase().includes(search.toLowerCase())); const pages = Math.max(1, Math.ceil(filtered.length / 10)), current = Math.min(page, pages); function open(r?: Recipe) { setEditing(r || { id: 0, name: '' }); setName(r?.name || ''); setItems(r?.ingredients?.length ? r.ingredients.map(i => ({ ...i })) : Array.from({ length: 4 }, blank)); setError(''); } function update(i: number, p: Partial<Ingredient>) { setItems(rows => rows.map((r, j) => j === i ? { ...r, ...p } : r)); } function choose(i: number, id: number) { const m = materials.data.find(m => m.id === id); update(i, { materialId: id, unit: m?.unit === 'LITER' ? 'ML' : m?.unit === 'UNIT' ? 'UNIT' : 'G' }); } function adjusted(i: Ingredient) { const m = materials.data.find(m => m.id === i.materialId); return m ? Number(m.price) * Number(i.quantity) * (i.unit === 'G' || i.unit === 'ML' ? .001 : 1) : 0; } async function save() { if (!editing)
    return; setBusy(true); setError(''); try {
    const ingredients = items.filter(i => i.materialId || i.quantity !== '').map(({ materialId, quantity, unit }) => ({ materialId, quantity, unit }));
    await api(editing.id ? `/recipes/${editing.id}` : '/recipes', editing.id ? 'PUT' : 'POST', { name, ingredients });
    setEditing(null);
    await q.reload();
}
catch (e) {
    setError((e as Error).message);
}
finally {
    setBusy(false);
} } async function remove() { setError(''); if (!selected.length) {
    setDeleting(v => !v);
    return;
} try {
    for (const id of selected)
        await api(`/recipes/${id}`, 'DELETE');
    setSelected([]);
    setDeleting(false);
}
catch (e) {
    setError((e as Error).message);
}
finally {
    await q.reload();
} } return <section className="panel table-panel tall"><div className="toolbar"><h2>Recipes</h2><input className="search" placeholder="Search recipe" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}/><span className="grow"/><button className="primary" onClick={() => open()}>Add Recipe</button><button className="danger" onClick={remove}>{deleting ? 'Delete selected' : 'Delete Recipe'}</button><span className="grow"/><button className="outline" onClick={() => csv('recipes', [['Recipe ID', 'Product', 'Unit cost'], ...q.data.map(r => [r.id, r.name, r.cost || 0])])}>Download all</button></div><ErrorBox error={q.error || materials.error || (!editing ? error : '')}/><div className="table-scroll"><table><thead><tr>{deleting && <th>Select</th>}<th>Recipe ID (AUTO)</th><th>Product/ Item [view &amp; edit]</th><th>Per Unit Cost Price (Rs.) (AUTO)</th></tr></thead><tbody>{filtered.slice((current - 1) * 10, current * 10).map(r => <tr key={r.id}>{deleting && <td><input type="checkbox" checked={selected.includes(r.id)} onChange={e => setSelected(s => e.target.checked ? [...s, r.id] : s.filter(x => x !== r.id))}/></td>}<td>{r.id}</td><td><button className="text-link" onClick={() => open(r)}>{r.name}</button></td><td>{money(r.cost || 0)}</td></tr>)}<tr><td colSpan={deleting ? 4 : 3}><Plus onClick={() => open()}/></td></tr></tbody></table></div><Footer note="Per unit cost price is calculated based on prices of RM used per unit product." page={current} pages={pages} onPage={setPage}/>{editing && <Modal title="Recipe" onClose={() => setEditing(null)}><div className="recipe-header"><label className="inline">Recipe ID <input readOnly value={editing.id || 'AUTO'}/></label><label className="inline">Product <input value={name} onChange={e => setName(e.target.value)} placeholder="Product name"/></label></div><div className="ingredient-list">{items.map((i, k) => { const m = materials.data.find(m => m.id === i.materialId); return <div className="ingredient-row" key={k}><label>RM ID<select value={i.materialId} onChange={e => choose(k, Number(e.target.value))}><option value="0">Select</option>{materials.data.map(m => <option key={m.id} value={m.id}>{m.id}</option>)}</select></label><label>RM Name<select value={i.materialId} onChange={e => choose(k, Number(e.target.value))}><option value="0">Select</option>{materials.data.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label><label>Quantity needed<div className="inline"><input type="number" min="0" step="any" placeholder="Enter quantity" value={i.quantity} onChange={e => update(k, { quantity: e.target.value })}/><select value={i.unit} onChange={e => update(k, { unit: e.target.value })}>{(m?.unit === 'LITER' ? ['ML', 'LITER'] : m?.unit === 'UNIT' ? ['UNIT'] : ['G', 'KG']).map(u => <option key={u} value={u}>{unitName(u)}</option>)}</select></div></label><label>Adjusted RM price<input readOnly value={i.materialId ? money(adjusted(i)) : 'AUTO'}/></label><button className="outline" aria-label="Remove ingredient" onClick={() => setItems(s => s.filter((_, j) => j !== k))}>×</button></div>; })}<Plus onClick={() => setItems(s => [...s, blank()])}/></div><p className="strong">Per unit cost: Rs. {money(items.reduce((s, i) => s + adjusted(i), 0))}</p><ErrorBox error={error}/><p className="hint">If you select RM ID, then RM Name is AUTO, vice versa.</p><div className="actions"><button className="outline" onClick={() => setEditing(null)}>Discard</button><button className="success" disabled={busy} onClick={save}>Save Recipe Changes</button></div></Modal>}</section>; }
