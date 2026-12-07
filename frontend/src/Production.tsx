
// Draft entries are separate from history.
// The backend validates quantities and stores historical unit costs.

import { useState } from 'react';
import { api, useData, localDay } from './api';
import { ErrorBox, Footer, Plus } from './components';
import type { Production, Recipe } from './types';

// Structure of an editable production row.
type ArchivedProduction = Production & { deletedAt: string; deletedBy: number; deletionReason: string };
type Row = {
    id?: number;
    recipeId: number;
    date: string;
    outlet: number;
    produced: string;
    wasted: string;
    reason: string;
};

// Create an empty production entry.
const blank = (): Row => ({
    recipeId: 0,
    date: localDay(),
    outlet: 1,
    produced: '',
    wasted: '',
    reason: ''
});

// Convert a database production record into an editable row.
const convert = (p: Production): Row => ({
    id: p.id,
    recipeId: p.recipeId,
    date: p.date.slice(0, 10),
    outlet: p.outlet,
    produced: String(p.produced),
    wasted: String(p.wasted),
    reason: p.reason || ''
});

export default function ProductionPage() {

    // Retrieve production records and available recipes.
    const q = useData<Production[]>('/production', []);
    const recipes = useData<Recipe[]>('/recipes', []);
    const archived = useData<ArchivedProduction[]>('/production/deleted', []);

    // Component state.
    const [rows, setRows] = useState<Row[]>(() => [blank()]);
    const [history, setHistory] = useState(false);
    const [showArchive, setShowArchive] = useState(false);
    const [page, setPage] = useState(1);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    // Restore today's saved production records.
    function reset() {
        setRows([
            ...q.data
                .filter(p => p.date.slice(0, 10) === localDay())
                .map(convert),
            blank()
        ]);
    }

    // Reinitialize the draft only when a new saved dataset arrives.
    const [previousData, setPreviousData] = useState(q.data);
    if (q.data !== previousData) {
        setPreviousData(q.data);
        setRows([
            ...q.data
                .filter(p => p.date.slice(0, 10) === localDay())
                .map(convert),
            blank()
        ]);
    }

    // Update an individual production row.
    function edit(i: number, p: Partial<Row>) {
        setRows(s =>
            s.map((r, j) =>
                i === j ? { ...r, ...p } : r
            )
        );
    }

    // Delete a saved production record after confirmation.
    async function removeProduction(record: Production) {

        const confirmed = window.confirm(
            `Delete this production record?\n\n` +
            `Product: ${record.recipe.name}\n` +
            `Date: ${record.date.slice(0, 10)}\n` +
            `Outlet: 0${record.outlet}\n` +
            `Produced: ${record.produced}\n` +
            `Wasted: ${record.wasted}\n\n` +
            `The record will be archived and excluded from reports. It can be restored later.\n` +
            `Any unsaved production changes will be discarded.`
        );

        // Stop if the administrator cancels the confirmation.
        if (!confirmed) return;
        const reason = window.prompt('Why are you removing this entry? (3–240 characters)');
        if (reason === null) return;
        if (reason.trim().length < 3 || reason.trim().length > 240) {
            setError('Enter a deletion reason of 3–240 characters.');
            return;
        }

        setBusy(true);
        setError('');

        try {
            // Archive the entry; the backend records who removed it and why.
            await api(`/production/${record.id}`, 'DELETE', { reason: reason.trim() });

            // Refresh active and archived lists.
            await Promise.all([q.reload(), archived.reload()]);

        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    // Restore an archived entry. A replacement with the same key prevents restoration.
    async function restoreProduction(record: ArchivedProduction) {
        if (!window.confirm(`Restore ${record.recipe.name} on ${record.date.slice(0, 10)}? It will be included in reports again.`)) return;
        setBusy(true);
        setError('');
        try {
            await api(`/production/${record.id}/restore`, 'POST');
            await Promise.all([q.reload(), archived.reload()]);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    // Validate and save production entries.
    async function save() {

        setBusy(true);
        setError('');

        try {
            // Exclude completely empty rows.
            const active = rows.filter(
                r =>
                    r.id ||
                    r.recipeId ||
                    r.produced !== '' ||
                    r.wasted !== ''
            );

            // Ensure required fields are completed.
            if (
                !active.length ||
                active.some(
                    r =>
                        !r.recipeId ||
                        r.produced === '' ||
                        r.wasted === '' ||
                        !r.date
                )
            ) {
                throw new Error(
                    'Complete product, date, produced and wasted quantities.'
                );
            }

            // Save production records through the backend.
            await api('/production', 'PUT', active);

            // Retrieve the updated database records.
            await q.reload();

        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    // Calculate history pagination.
    const pages = Math.max(
        1,
        Math.ceil((showArchive ? archived.data.length : q.data.length) / 10)
    );

    const current = Math.min(page, pages);

    return (
        <section className="panel table-panel tall">

            {/* Production toolbar */}
            <div className="toolbar">

                <h2>Production Details</h2>

                <span className="grow" />

                <button
                    className="primary"
                    disabled={busy}
                    onClick={() => {
                        setHistory(false);
                        setShowArchive(false);
                        setRows(s => [...s, blank()]);
                    }}
                >
                    Add New Production Details
                </button>

                <span className="grow" />

                <button
                    className="outline"
                    disabled={busy}
                    onClick={() => {
                        setHistory(showArchive ? true : !history);
                        setShowArchive(false);
                        setPage(1);
                        setError('');
                    }}
                >
                    {history && !showArchive ? 'Today’s Entries' : 'History'}
                </button>

                <button className="outline" disabled={busy || archived.loading} onClick={() => {
                    setHistory(true); setShowArchive(true); setPage(1); setError(''); void archived.reload();
                }}>Deleted Records</button>
            </div>

            {/* Display frontend and backend errors */}
            <ErrorBox
                error={error || q.error || recipes.error || (showArchive ? archived.error : '')}
            />

            {/* Production table */}
            <div className="table-scroll">

                <table>

                    <thead>
                        <tr>
                            <th>Product/ Item</th>
                            <th>Recipe ID</th>
                            <th>Production Date</th>
                            <th>Outlet</th>
                            <th>Produced Quantity</th>
                            <th>Wasted Quantity</th>
                            <th>Wastage Reason</th>

                            {/* Deletion is available only in history mode */}
                            {showArchive && <><th>Deleted at</th><th>Deleted by (ID)</th><th>Deletion reason</th></>}
                            {history && <th>Action</th>}
                        </tr>
                    </thead>

                    <tbody>

                        {showArchive ? (
                            archived.data.slice((current - 1) * 10, current * 10).map(p => (
                                <tr key={p.id}>
                                    <td>{p.recipe.name}</td><td>{p.recipeId}</td><td>{p.date.slice(0, 10)}</td>
                                    <td>{p.outlet}</td><td>{p.produced}</td><td>{p.wasted}</td><td>{p.reason || '—'}</td>
                                    <td>{new Date(p.deletedAt).toLocaleString('en-LK', { timeZone: 'Asia/Colombo' })}</td>
                                    <td>{p.deletedBy}</td><td>{p.deletionReason}</td>
                                    <td><button className="outline" disabled={busy || archived.loading} onClick={() => restoreProduction(p)}>Restore</button></td>
                                </tr>
                            ))
                        ) : history ? (

                            // Display saved production history.
                            q.data
                                .slice(
                                    (current - 1) * 10,
                                    current * 10
                                )
                                .map(p => (

                                    <tr key={p.id}>

                                        <td>
                                            <button
                                                className="text-link"
                                                disabled={busy}
                                                onClick={() => {
                                                    setShowArchive(false);
                                                    setRows([convert(p)]);
                                                    setHistory(false);
                                                }}
                                            >
                                                {p.recipe.name}
                                            </button>
                                        </td>

                                        <td>{p.recipeId}</td>
                                        <td>{p.date.slice(0, 10)}</td>
                                        <td>{p.outlet}</td>
                                        <td>{p.produced}</td>
                                        <td>{p.wasted}</td>
                                        <td>{p.reason || '—'}</td>

                                        {/* Delete saved production entry */}
                                        <td>
                                            <button
                                                type="button"
                                                className="danger"
                                                disabled={busy || q.loading}
                                                onClick={() =>
                                                    removeProduction(p)
                                                }
                                            >
                                                Delete
                                            </button>
                                        </td>

                                    </tr>

                                ))

                        ) : (

                            // Display editable production entries.
                            rows.map((r, i) => (

                                <tr key={i}>

                                    {/* Product selection */}
                                    <td>
                                        <select
                                            value={r.recipeId}
                                            onChange={e =>
                                                edit(i, {
                                                    recipeId: Number(
                                                        e.target.value
                                                    )
                                                })
                                            }
                                        >

                                            <option value={0}>-</option>

                                            {recipes.data.map(p => (
                                                <option
                                                    key={p.id}
                                                    value={p.id}
                                                >
                                                    {p.name}
                                                </option>
                                            ))}

                                        </select>
                                    </td>

                                    {/* Recipe ID is generated automatically */}
                                    <td>{r.recipeId || '-'}</td>

                                    {/* Production date */}
                                    <td>
                                        <input
                                            type="date"
                                            value={r.date}
                                            onChange={e =>
                                                edit(i, {
                                                    date: e.target.value
                                                })
                                            }
                                        />
                                    </td>

                                    {/* Outlet selection */}
                                    <td>
                                        <select
                                            value={r.outlet}
                                            onChange={e =>
                                                edit(i, {
                                                    outlet: Number(
                                                        e.target.value
                                                    )
                                                })
                                            }
                                        >
                                            <option value={1}>01</option>
                                            <option value={2}>02</option>
                                        </select>
                                    </td>

                                    {/* Produced quantity */}
                                    <td>
                                        <input
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={r.produced}
                                            onChange={e =>
                                                edit(i, {
                                                    produced: e.target.value
                                                })
                                            }
                                        />
                                    </td>

                                    {/* Wasted quantity */}
                                    <td>
                                        <input
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={r.wasted}
                                            onChange={e =>
                                                edit(i, {
                                                    wasted: e.target.value
                                                })
                                            }
                                        />
                                    </td>

                                    {/* Optional wastage reason */}
                                    <td>
                                        <input
                                            placeholder="Optional"
                                            value={r.reason}
                                            onChange={e =>
                                                edit(i, {
                                                    reason: e.target.value
                                                })
                                            }
                                        />
                                    </td>

                                </tr>

                            ))

                        )}

                        {history && !(showArchive ? archived.data.length : q.data.length) && (
                            <tr><td className="empty" colSpan={showArchive ? 11 : 8}>No {showArchive ? 'deleted' : 'saved'} production records.</td></tr>
                        )}
                        {/* Add another editable production row */}
                        {!history && (
                            <tr>
                                <td colSpan={7}>
                                    <Plus
                                        onClick={() =>
                                            setRows(s => [...s, blank()])
                                        }
                                    />
                                </td>
                            </tr>
                        )}

                    </tbody>

                </table>

            </div>

            {/* Save and discard controls */}
            {!history && (
                <div className="actions">

                    <button
                        className="outline"
                        disabled={busy}
                        onClick={reset}
                    >
                        Discard
                    </button>

                    <button
                        className="success"
                        disabled={busy || q.loading}
                        onClick={save}
                    >
                        {busy ? 'Saving...' : 'Submit'}
                    </button>

                </div>
            )}

            {/* Instructions and pagination */}
            <Footer
                note={
                    showArchive ? 'Deleted records are excluded from reports. Restore to include them again.' : history
                        ? 'Click a product to modify its production details. Delete archives accidental entries.'
                        : 'Can modify Production details directly by clicking on it, except Recipe ID.'
                }
                page={history ? current : 1}
                pages={history ? pages : 1}
                onPage={setPage}
            />

        </section>
    );
}
