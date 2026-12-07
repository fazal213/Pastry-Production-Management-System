
// Use an inclusive date range.
// Calculate percentages from total quantities rather than averaging row percentages.

import { useState } from 'react';
import { api, localDay, money, displayDay } from './api';
import { ErrorBox } from './components';
import type { ReportRow, User } from './types';

// Calculate wastage percentage and prevent division by zero.
const pct = (w: number, p: number) =>
    p ? (100 * w / p).toFixed(1) + '%' : '0.0%';

// Determine the default weekly or monthly reporting period.
function range(type: string) {

    const today = localDay();
    const d = new Date(today + 'T00:00:00Z');

    // Weekly report: today and the previous six days.
    if (type === 'weekly') {
        d.setUTCDate(d.getUTCDate() - 6);

        return [
            d.toISOString().slice(0, 10),
            today
        ];
    }

    // Monthly report: first and last day of the current month.
    const start = today.slice(0, 7) + '-01';

    const end = new Date(
        Date.UTC(
            d.getUTCFullYear(),
            d.getUTCMonth() + 1,
            0
        )
    ).toISOString().slice(0, 10);

    return [start, end];
}

export default function Reports({ user }: { user: User }) {

    // Report filters and component state.
    const [type, setType] = useState('monthly');
    const [from, setFrom] = useState(range('monthly')[0]);
    const [to, setTo] = useState(range('monthly')[1]);

    const [result, setResult] = useState<{
        rows: ReportRow[];
        type: string;
        from: string;
        to: string;
    } | null>(null);

    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    // Retrieve report data from the backend.
    async function generate() {

        setError('');

        // Validate the selected date range.
        if (!from || !to) {
            setError('Please select both reporting dates.');
            return;
        }

        if (from > to) {
            setError('The start date cannot be after the end date.');
            return;
        }

        setBusy(true);

        try {

            const rows = await api<ReportRow[]>(
                `/reports?from=${from}&to=${to}`
            );

            setResult({
                rows,
                type,
                from,
                to
            });

        } catch (e) {

            setError((e as Error).message);

        } finally {

            setBusy(false);

        }
    }

    // Retrieve the generated report rows.
    const rows = result?.rows || [];

    // Calculate overall production and financial totals.
    const sum = rows.reduce(
        (s, r) => ({
            produced: s.produced + r.produced,
            wasted: s.wasted + r.wasted,
            cost: s.cost + r.productionCost,
            wastage: s.wastage + r.wastageCost
        }),
        {
            produced: 0,
            wasted: 0,
            cost: 0,
            wastage: 0
        }
    );

    // Calculate usable production after wastage.
    const netProduction = sum.produced - sum.wasted;

    // Identify the product with the highest financial wastage.
    const highest = [...rows]
        .sort((a, b) => b.wastageCost - a.wastageCost)[0];

    return (
        <>

            {/* Report selection controls.
                Hidden when printing or saving as PDF. */}
            <section className="panel analytics no-print">

                <div className="toolbar">

                    <h2>Production Analytics</h2>

                    <div className="report-filters">

                        {/* Select the reporting period type */}
                        <label className="inline">

                            Report type

                            <select
                                value={type}
                                onChange={e => {

                                    setType(e.target.value);

                                    const [a, b] = range(e.target.value);

                                    setFrom(a);
                                    setTo(b);
                                }}
                            >
                                <option value="monthly">monthly</option>
                                <option value="weekly">weekly</option>
                            </select>

                        </label>

                        {/* Select the start and end dates */}
                        <label className="inline">

                            Date range

                            <input
                                aria-label="From"
                                type="date"
                                value={from}
                                onChange={e => setFrom(e.target.value)}
                            />

                            <input
                                aria-label="To"
                                type="date"
                                value={to}
                                onChange={e => setTo(e.target.value)}
                            />

                        </label>

                    </div>

                    <span className="grow" />

                    <button
                        className="primary"
                        disabled={busy}
                        onClick={generate}
                    >
                        {busy ? 'GENERATING...' : 'GENERATE REPORT'}
                    </button>

                </div>

                <ErrorBox error={error} />

            </section>

            {/* Display the generated report */}
            {result && (

                <div className="report">

                    {/* Report heading and company branding */}
                    <div className="report-heading">

                        <div className="report-brand">

                            {/* Original Raja Bojun SVG logo.
                                Included in both the UI and printed PDF. */}
                            <img
                                src={`${import.meta.env.BASE_URL}logo.svg`}
                                alt="Raja Bojun Logo"
                                className="report-logo"
                            />

                            <div>

                                <h1>
                                    {result.type === 'monthly'
                                        ? 'Monthly'
                                        : 'Weekly'}
                                    {' '}Production and Wastage Report
                                </h1>

                                <p className="muted">
                                    Rajabojun (Pvt) Ltd |
                                    Pastry Production Management System
                                </p>

                            </div>

                        </div>

                        {/* Reporting dates and print button */}
                        <div className="inline">

                            <span>
                                {displayDay(result.from)}
                                {' – '}
                                {displayDay(result.to)}
                            </span>

                            <button
                                className="primary no-print"
                                onClick={() => window.print()}
                            >
                                Print Report
                            </button>

                        </div>

                    </div>

                    {/* Report summary statistics */}
                    <div className="report-stats">

                        {[
                            [
                                'Total Production',
                                sum.produced.toLocaleString() + ' units'
                            ],
                            [
                                'Total Wastage',
                                sum.wasted.toLocaleString() + ' units'
                            ],
                            [
                                'Net Production',
                                netProduction.toLocaleString() + ' units'
                            ],
                            [
                                'Wastage %',
                                pct(sum.wasted, sum.produced)
                            ],
                            [
                                'Wastage Amount',
                                'Rs. ' + money(sum.wastage)
                            ]
                        ].map(([label, value]) => (

                            <section
                                key={label}
                                className="panel stat"
                            >

                                <span className="muted">
                                    {label}
                                </span>

                                <strong
                                    className={
                                        label === 'Wastage Amount'
                                            ? 'red'
                                            : ''
                                    }
                                >
                                    {value}
                                </strong>

                            </section>

                        ))}

                    </div>

                    {/* Detailed production and wastage table */}
                    <section className="panel report-table">

                        <div className="table-scroll">

                            <table>

                                {/* Table column headings */}
                                <thead>

                                    <tr>

                                        {[
                                            'Recipe ID',
                                            'Product/ Item',
                                            'Production',
                                            'Wastage',
                                            'Net Production',
                                            'Wastage %',
                                            'Unit Cost (Rs.)',
                                            'Production Cost (Rs.)',
                                            'Wastage (Rs.)'
                                        ].map(x => (

                                            <th key={x}>
                                                {x}
                                            </th>

                                        ))}

                                    </tr>

                                </thead>

                                {/* Product-wise report details */}
                                <tbody>

                                    {rows.map(r => (

                                        <tr key={r.id}>

                                            <td>{r.id}</td>

                                            <td>{r.name}</td>

                                            <td>
                                                {r.produced.toLocaleString()}
                                            </td>

                                            <td>
                                                {r.wasted.toLocaleString()}
                                            </td>

                                            {/* Net usable production */}
                                            <td>
                                                {(r.produced - r.wasted)
                                                    .toLocaleString()}
                                            </td>

                                            {/* Individual wastage percentage */}
                                            <td>
                                                {pct(r.wasted, r.produced)}
                                            </td>

                                            {/* Weighted average historical
                                                production cost per unit */}
                                            <td>
                                                {r.produced
                                                    ? money(
                                                        r.productionCost /
                                                        r.produced
                                                    )
                                                    : '—'}
                                            </td>

                                            <td>
                                                {money(r.productionCost)}
                                            </td>

                                            <td>
                                                {money(r.wastageCost)}
                                            </td>

                                        </tr>

                                    ))}

                                    {/* Handle periods without production records */}
                                    {!rows.length && (

                                        <tr>
                                            <td
                                                colSpan={9}
                                                className="empty"
                                            >
                                                No production records in
                                                the selected date range.
                                            </td>
                                        </tr>

                                    )}

                                </tbody>

                                {/* Overall report totals */}
                                <tfoot>

                                    <tr>

                                        <td colSpan={2}>Total</td>

                                        <td>
                                            {sum.produced.toLocaleString()}
                                        </td>

                                        <td>
                                            {sum.wasted.toLocaleString()}
                                        </td>

                                        {/* Total net production */}
                                        <td>
                                            {netProduction.toLocaleString()}
                                        </td>

                                        {/* Calculate weighted overall
                                            wastage percentage */}
                                        <td>
                                            {pct(
                                                sum.wasted,
                                                sum.produced
                                            )}
                                        </td>

                                        <td />

                                        <td>
                                            {money(sum.cost)}
                                        </td>

                                        <td>
                                            {money(sum.wastage)}
                                        </td>

                                    </tr>

                                </tfoot>

                            </table>

                        </div>

                        {/* Highlight the highest financial wastage */}
                        <div className="waste-alert">

                            <span>
                                Highest wastage amount
                            </span>

                            <strong>
                                {highest
                                    ? `${highest.name} – Rs. ${money(
                                        highest.wastageCost
                                    )}`
                                    : 'No records'}
                            </strong>

                        </div>

                        {/* Report generation information */}
                        <div className="spread muted">

                            <small>
                                Generated by: {user.name}
                            </small>

                            <small>
                                Generated on: {displayDay(localDay())}
                            </small>

                        </div>

                    </section>

                </div>

            )}

        </>
    );
}
