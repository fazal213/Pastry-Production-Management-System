// Admin and clerk views share the order model; order ownership and duplicate rules are enforced by the API.
import { useRef, useState } from 'react';
import { api, useData, localDay, displayDay, csv, unitName } from './api';
import { ErrorBox, Footer, Modal, Plus } from './components';
import type { Order, Recipe, User } from './types';
const statusClass = (s: string) => s.toLowerCase();
const titleStatus = (s: string) => s[0] + s.slice(1).toLowerCase();
// Mirror the server transition rules for the dropdown; the server remains authoritative.
const nextStatuses: Record<string, readonly string[]> = {
    PENDING: ['CONFIRMED', 'CANCELLED'],
    CONFIRMED: ['DELIVERED', 'CANCELLED'],
    DELIVERED: [],
    CANCELLED: []
};
const note = 'Per day, only one order per outlet. Today’s order is to be delivered tomorrow morning.';
type Adjusted = {
    recipeId: number;
    name: string;
    quantity: number;
    snapshotSource: 'SUBMITTED' | 'MIGRATION';
    snapshotCapturedAt: string;
    unitCost: string;
    estimatedCost: string;
    ingredients: {
        id: number;
        name: string;
        quantity: number;
        unit: string;
        estimatedCost: string;
    }[];
};
export function AdminOrders() { const q = useData<Order[]>('/orders', []); const [outlet, setOutlet] = useState(1), [history, setHistory] = useState(false), [page, setPage] = useState(1), [adjusted, setAdjusted] = useState<{ recipe: Adjusted; order: Order } | null>(null), [error, setError] = useState(''), [downloading, setDownloading] = useState(false); const [statusBusy, setStatusBusy] = useState(false); const statusLock = useRef(false); const today = q.data.filter(o => o.date.slice(0, 10) === localDay()); const filtered = q.data.filter(o => o.outlet === outlet && (history || o.date.slice(0, 10) === localDay())); const pages = Math.max(1, filtered.length), current = Math.min(page, pages), order = filtered[current - 1]; async function status(order: Order, target: string) {
    if (statusLock.current || target === order.status || !nextStatuses[order.status]?.includes(target)) return;
    const final = target === 'DELIVERED' || target === 'CANCELLED';
    if (final && !window.confirm(`Mark order #${order.id} as ${titleStatus(target)}? This is a final status and cannot be reversed.`)) return;
    statusLock.current = true;
    setStatusBusy(true);
    setError('');
    try {
        const updated = await api<Order>(`/orders/${order.id}/status`, 'PATCH', { status: target, expectedStatus: order.status });
        // Immediately reflect the committed response, even if the subsequent refresh fails.
        q.setData(orders => orders.map(o => o.id === updated.id ? updated : o));
        await q.reload();
    } catch (e) {
        setError((e as Error).message);
        // Refresh stale data; do not automatically retry an administrative action.
        await q.reload();
    } finally {
        statusLock.current = false;
        setStatusBusy(false);
    }
} async function generate(order: Order, recipeId: number) { try {
    const recipe = await api<Adjusted>(`/orders/${order.id}/adjusted/${recipeId}`);
    setAdjusted({ recipe, order });
    setError('');
}
catch (e) {
    setError((e as Error).message);
} }
// Identical snapshot metadata and costs in individual and combined CSV exports.
const sourceLabel = (r: Adjusted) => r.snapshotSource === 'MIGRATION' ? 'Reconstructed at migration (not original)' : 'Captured at order submission';
const capturedTime = (r: Adjusted) => new Date(r.snapshotCapturedAt).toLocaleString('en-GB', { timeZone: 'Asia/Colombo' });
function exportRecipes(order: Order, recipes: Adjusted[], filename: string) {
    csv(filename, [
        ['Order ID', 'Outlet', 'Date', 'Recipe ID', 'Product', 'Ordered quantity', 'Snapshot source', 'Captured at (Sri Lanka)', 'RM ID', 'RM Name', 'Quantity needed', 'Unit', 'Ingredient estimated cost (Rs.)', 'Product unit cost (Rs., rounded)', 'Product total estimated cost (Rs.)'],
        ...recipes.flatMap(r => r.ingredients.map((i, index) => [order.id, order.outlet, displayDay(order.date), r.recipeId, r.name, r.quantity, sourceLabel(r), capturedTime(r), i.id, i.name, Number(i.quantity.toFixed(4)), unitName(i.unit), i.estimatedCost, index === 0 ? r.unitCost : '', index === 0 ? r.estimatedCost : '']))
    ]);
}
async function downloadAll(order: Order) {
    setDownloading(true);
    setError('');
    try {
        const recipes = await api<Adjusted[]>(`/orders/${order.id}/adjusted`);
        exportRecipes(order, recipes, `order-${order.id}-outlet-${order.outlet}-adjusted-recipes`);
    } catch (e) { setError((e as Error).message); }
    finally { setDownloading(false); }
}
return <><section className="panel summary"><h2>Overall Orders</h2><p className="orange strong">Total Pending Orders</p><b>{today.filter(o => o.status === 'PENDING').length}</b><p className="muted">Today</p></section><section className="panel table-panel"><div className="toolbar"><div className="outlet-tabs">{[1, 2].map(n => <button key={n} className={outlet === n ? 'active' : ''} onClick={() => { setOutlet(n); setPage(1); }}>Order - Outlet 0{n}</button>)}</div><span className="grow"/><button className="primary" disabled={!order || downloading} onClick={() => { if (order) void downloadAll(order); }}>{downloading ? 'Downloading…' : 'Download all adjusted recipes'}</button><button className="outline" onClick={() => { setHistory(!history); setPage(1); }}>{history ? 'Today’s Orders' : 'Order History'}</button></div><ErrorBox error={error || q.error}/><div className="table-scroll"><table><thead><tr><th>Order ID</th><th>Date</th><th>Recipe ID</th><th>Product/ Item</th><th>Quantity</th><th>Adjusted Recipe Download</th><th>Set Status</th></tr></thead><tbody>{order ? order.items.map((item, i) => <tr key={item.recipeId}><td>{i === 0 ? order.id : ''}</td><td>{i === 0 ? displayDay(order.date) : ''}</td><td>{item.recipeId}</td><td>{item.recipe.name}</td><td>{item.quantity}</td><td><button className="text-link" onClick={() => generate(order, item.recipeId)}>generate</button></td><td>{i === 0 && <select aria-label={`Status for order ${order.id}`} className={statusClass(order.status)} value={order.status} disabled={statusBusy || q.loading || !nextStatuses[order.status]?.length} onChange={e => void status(order, e.target.value)}>{[order.status, ...(nextStatuses[order.status] || [])].map(s => <option key={s} value={s}>{titleStatus(s)}</option>)}</select>}</td></tr>) : <tr><td colSpan={7} className="empty">{q.loading ? 'Loading…' : 'No orders for this outlet.'}</td></tr>}</tbody></table></div><Footer note={note} page={current} pages={pages} onPage={setPage}/></section>{adjusted && <Modal title="Generated Adjusted Recipe" onClose={() => setAdjusted(null)}>
    <div className="recipe-header">
        <label className="inline">Recipe ID <input readOnly value={adjusted.recipe.recipeId}/></label>
        <label className="inline">Product <input readOnly value={adjusted.recipe.name}/></label>
        <label className="inline">Ordered Quantity <input readOnly value={adjusted.recipe.quantity}/></label>
    </div>
    <p className={adjusted.recipe.snapshotSource === 'MIGRATION' ? 'orange strong' : 'muted'}>
        {sourceLabel(adjusted.recipe)} · {capturedTime(adjusted.recipe)} (Sri Lanka)
    </p>
    {adjusted.recipe.snapshotSource === 'MIGRATION' && <p className="hint modal-note">The original recipe was not recorded for this older order. These quantities and costs use the catalogue as it was when snapshots were installed, and may differ from the original order.</p>}
    <div className="table-scroll"><table><thead><tr><th>RM ID</th><th>RM Name</th><th>Quantity needed</th><th>Estimated cost (Rs.)</th></tr></thead>
    <tbody>{adjusted.recipe.ingredients.map(i => <tr key={i.id}><td>{i.id}</td><td>{i.name}</td><td>{Number(i.quantity.toFixed(4))} {unitName(i.unit)}</td><td>{i.estimatedCost}</td></tr>)}</tbody></table></div>
    <p>Estimated unit cost (rounded): Rs. {adjusted.recipe.unitCost}</p>
    <p className="strong">Total estimated ingredient cost: Rs. {adjusted.recipe.estimatedCost}</p>
    <p className="hint modal-note">Calculated from saved ingredient quantities and prices, not today's catalogue. Totals are rounded after summing exact costs; displayed rounded line costs may differ slightly. This is not actual production expenditure.</p>
    <div className="actions"><button className="outline" onClick={() => setAdjusted(null)}>Discard</button><button className="success" onClick={() => exportRecipes(adjusted.order, [adjusted.recipe], `order-${adjusted.order.id}-adjusted-recipe-${adjusted.recipe.recipeId}`)}>DOWNLOAD</button></div></Modal>}</>; }
const emptyItem = () => ({ recipeId: 0, quantity: '' });
export function ClerkOrders({ user }: {
    user: User;
}) { const q = useData<Order[]>('/orders', []), recipes = useData<Recipe[]>('/recipes', []); const [items, setItems] = useState([emptyItem(), emptyItem(), emptyItem()]), [history, setHistory] = useState(false), [page, setPage] = useState(1), [error, setError] = useState(''), [busy, setBusy] = useState(false); const today = q.data.find(o => o.date.slice(0, 10) === localDay()); const latest = today || q.data[0]; const pages = Math.max(1, q.data.length), current = Math.min(page, pages), record = q.data[current - 1]; function edit(i: number, patch: Partial<ReturnType<typeof emptyItem>>) { setItems(s => s.map((r, j) => j === i ? { ...r, ...patch } : r)); } async function submit() { setBusy(true); setError(''); try {
    const valid = items.filter(i => i.recipeId || i.quantity !== '');
    if (!valid.length || valid.some(i => !i.recipeId || !Number.isInteger(Number(i.quantity)) || Number(i.quantity) <= 0))
        throw new Error('Select a product and enter a positive whole quantity for each row.');
    await api('/orders', 'POST', { items: valid });
    setItems([emptyItem()]);
    await q.reload();
}
catch (e) {
    setError((e as Error).message);
}
finally {
    setBusy(false);
} } return <><section className="panel summary"><h2>Today’s Order Status</h2>{latest && <><b className="navy">Order ID: {latest.id}{!today ? ' (last order)' : ''}</b><h2 className={statusClass(latest.status)}>{titleStatus(latest.status)}</h2><p className="muted">{displayDay(latest.date)}</p></>}{!latest && <p className="muted">No order placed yet.</p>}</section><section className="panel table-panel"><div className="toolbar"><h2>Orders - Outlet 0{user.outlet}</h2><span className="grow"/><button className="primary" disabled={!!today} onClick={() => { setHistory(false); setItems([emptyItem(), emptyItem(), emptyItem()]); }}>New Order</button><span className="grow"/><button className="outline" onClick={() => { setHistory(!history); setPage(1); }}>{history ? 'New order form' : 'Order History'}</button></div><ErrorBox error={error || q.error || recipes.error}/>{history || today ? <div className="table-scroll"><table><thead><tr><th>Order ID</th><th>Date</th><th>Product/ Item</th><th>Recipe ID</th><th>Quantity</th><th>Status</th></tr></thead><tbody>{(history ? record : today)?.items.map((i, k) => <tr key={i.recipeId}><td>{k === 0 ? (history ? record : today)?.id : ''}</td><td>{k === 0 ? displayDay((history ? record : today)!.date) : ''}</td><td>{i.recipe.name}</td><td>{i.recipeId}</td><td>{i.quantity}</td><td>{k === 0 ? titleStatus((history ? record : today)!.status) : ''}</td></tr>)}</tbody></table></div> : <><div className="table-scroll"><table><thead><tr><th>Order ID (AUTO)</th><th>Date (AUTO)</th><th>Product/ Item</th><th>Recipe ID</th><th>Quantity</th></tr></thead><tbody>{items.map((r, i) => <tr key={i}><td>{i === 0 ? 'AUTO' : ''}</td><td>{i === 0 ? displayDay(localDay()) : ''}</td><td><select value={r.recipeId} onChange={e => edit(i, { recipeId: Number(e.target.value) })}><option value={0}>-</option>{recipes.data.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></td><td>{r.recipeId || '-'}</td><td><input type="number" min="1" step="1" value={r.quantity} onChange={e => edit(i, { quantity: e.target.value })}/></td></tr>)}<tr><td /><td /><td colSpan={3}><Plus onClick={() => setItems(s => [...s, emptyItem()])}/></td></tr></tbody></table></div><div className="actions"><button className="outline" onClick={() => setItems([emptyItem(), emptyItem(), emptyItem()])}>Discard</button><button className="success" disabled={busy || q.loading} onClick={submit}>Submit Order</button></div></>}<Footer note={note} page={history ? current : 1} pages={history ? pages : 1} onPage={setPage}/></section></>; }
