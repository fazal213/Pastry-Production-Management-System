// Read-only administrative activity history. Use cursor pagination to avoid missing new entries.
import { useEffect, useState } from 'react';
import { api } from './api';
import { ErrorBox } from './components';

type Entry = { id: number; actorId: number; actorName: string; action: string; entity: string; entityId: number; details: unknown; createdAt: string };
type Result = { rows: Entry[]; next: number | null };
const entities = ['Production', 'Order', 'User', 'Invitation', 'Material', 'Recipe'];

export default function AuditLogs() {
    const [entity, setEntity] = useState('');
    const [cursors, setCursors] = useState<(number | null)[]>([null]);
    const [data, setData] = useState<Result>({ rows: [], next: null });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [refresh, setRefresh] = useState(0);
    const before = cursors[cursors.length - 1];
    useEffect(() => {
        let cancelled = false;
        const query = new URLSearchParams();
        if (entity) query.set('entity', entity);
        if (before !== null) query.set('before', String(before));
        setLoading(true);
        setError('');
        api<Result>(`/audit-logs?${query}`).then(result => {
            if (!cancelled) setData(result);
        }).catch(e => {
            if (!cancelled) { setError((e as Error).message); setData({ rows: [], next: null }); }
        }).finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [entity, before, refresh]);
    return <section className="panel table-panel tall">
        <div className="toolbar"><h2>Audit Logs</h2><span className="grow" />
            <label className="inline">Module <select value={entity} onChange={e => { setEntity(e.target.value); setCursors([null]); }}>
                <option value="">All modules</option>{entities.map(e => <option key={e}>{e}</option>)}
            </select></label>
            <button className="outline" disabled={loading} onClick={() => { setCursors([null]); setRefresh(v => v + 1); }}>Refresh</button>
        </div>
        <ErrorBox error={error}/>
        <p className="muted">Recorded business operations only. Passwords and authentication tokens are not logged.</p>
        <div className="table-scroll"><table><thead><tr><th>Time (Sri Lanka)</th><th>Employee</th><th>Action</th><th>Record</th><th>Details</th></tr></thead>
            <tbody>{loading ? <tr><td colSpan={5}>Loading activity…</td></tr> : data.rows.map(r => <tr key={r.id}>
                <td>{new Date(r.createdAt).toLocaleString('en-LK', { timeZone: 'Asia/Colombo' })}</td>
                <td>{r.actorName} (#{r.actorId})</td><td>{r.action}</td><td>{r.entity} #{r.entityId}</td>
                <td><details><summary>View details</summary><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: '32rem' }}>{JSON.stringify(r.details, null, 2)}</pre></details></td>
            </tr>)}{!loading && !data.rows.length && <tr><td colSpan={5} className="empty">No audit events found.</td></tr>}</tbody>
        </table></div>
        <div className="spread"><button className="outline" disabled={loading || cursors.length === 1} onClick={() => setCursors(c => c.slice(0, -1))}>Previous</button>
            <span>Page {cursors.length}</span><button className="outline" disabled={loading || data.next === null} onClick={() => { if (data.next !== null) setCursors(c => [...c, data.next]); }}>Next</button></div>
    </section>;
}
