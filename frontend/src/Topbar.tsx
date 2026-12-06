import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { api } from "./api";
import { Logo, Icon, ErrorBox } from "./components";
import type { User } from "./types";

type Result = { id?: number; label: string; path: string };
type Notice = Result & { id: number; orderId: number; status: string; createdAt: string; readAt: string | null };
type NoticePage = { rows: Notice[]; unread: number; next: number | null };
const timestamp = (value: string) => new Date(value).toLocaleString("en-LK", { timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short" });

// Keep the search and bell in the existing topbar. Read state lives in MySQL.
export default function Topbar({ user }: { user: User }) {
    return <AccountTopbar key={`${user.id}:${user.role}:${user.outlet}`} user={user} />;
}

function AccountTopbar({ user }: { user: User }) {
    const location = useLocation();
    const [term, setTerm] = useState("");
    const [results, setResults] = useState<Result[]>([]);
    const [error, setError] = useState("");
    const [noticeError, setNoticeError] = useState("");
    const [data, setData] = useState<NoticePage>({ rows: [], unread: 0, next: null });
    const [open, setOpen] = useState(false);
    const [pages, setPages] = useState<(number | null)[]>([null]);
    const [loading, setLoading] = useState(true);
    const before = pages[pages.length - 1];
    const base = user.role === "ADMIN" ? "/admin" : "/clerk";

    // Reset transient controls only when navigation changes the pathname.
    const [previousPath, setPreviousPath] = useState(location.pathname);
    if (previousPath !== location.pathname) {
        setPreviousPath(location.pathname);
        setTerm(""); setResults([]); setError("");
        setOpen(false); setPages([null]); setLoading(true);
    }
    useEffect(() => {
        if (!term.trim()) return;
        let active = true;
        const timer = setTimeout(() => {
            api<Result[]>("/search?q=" + encodeURIComponent(term.trim()))
                .then(r => { if (active) setResults(r); })
                .catch(e => { if (active) setError(e.message); });
        }, 250);
        return () => { active = false; clearTimeout(timer); };
    }, [term]);

    // Poll one page at a time, and refresh immediately on focus/open/navigation.
    // Mark ONLY the IDs shown on an open page, never unseen events.
    useEffect(() => {
        let active = true, busy = false;
        const path = "/notifications" + (before ? `?before=${before}` : "");
        async function refresh() {
            if (busy || !active) return;
            busy = true;
            try {
                const next = await api<NoticePage>(path);
                if (!active) return;
                setData(next); setNoticeError(""); setLoading(false);
                const ids = next.rows.filter(n => !n.readAt).map(n => n.id);
                if (open && ids.length) {
                    await api("/notifications/read", "POST", { ids });
                    if (!active) return;
                    const confirmed = await api<NoticePage>(path);
                    if (active) setData(confirmed);
                }
            } catch (e) {
                if (active) setNoticeError((e as Error).message);
            } finally {
                busy = false;
                if (active) setLoading(false);
            }
        }
        void refresh();
        const timer = window.setInterval(() => void refresh(), 10000);
        const focus = () => void refresh();
        const visible = () => { if (document.visibilityState === "visible") void refresh(); };
        window.addEventListener("focus", focus);
        document.addEventListener("visibilitychange", visible);
        return () => {
            active = false; window.clearInterval(timer);
            window.removeEventListener("focus", focus);
            document.removeEventListener("visibilitychange", visible);
        };
    }, [before, open, location.pathname]);

    function toggle() { setLoading(true); setPages([null]); setOpen(value => !value); }
    return <header className="topbar">
        {location.pathname.endsWith("/dashboard") && <div className="header-search">
            <Icon name="search" />
            <input aria-label="Search" value={term} onChange={e => { setTerm(e.target.value); setResults([]); setError(""); }} placeholder={user.role === "ADMIN" ? "Search Order, Recipe, Inventory" : "Search Order"} />
            {term.trim() && <div className="header-popover"><ErrorBox error={error} />
                {results.length ? results.map((r, i) => <Link key={i} to={r.path} onClick={() => { setTerm(""); setResults([]); setError(""); }}>{r.label}</Link>) : <span>No matching records</span>}
            </div>}
        </div>}
        <div className="topbar-user">
            <Link to={`${base}/settings`}>{user.name} · {user.role === "ADMIN" ? "Office Administrator" : `Outlet ${user.outlet}`}</Link>
            <div className="notification-wrap">
                <button type="button" className="bell-button" aria-label={data.unread ? `Notifications (${data.unread} unread)` : "Notifications"} aria-expanded={open} onClick={toggle}>
                    <Icon name="bell" />
                    {data.unread > 0 && <span className="notification-badge" aria-hidden="true">{data.unread > 99 ? "99+" : data.unread}</span>}
                </button>
                {open && <div className="header-popover notices" style={{ maxHeight: "min(65vh, 520px)", overflowY: "auto" }}>
                    <b>Order updates · {data.unread} unread</b>
                    <ErrorBox error={noticeError} />
                    {loading ? <span>Loading notifications…</span> : data.rows.length ? data.rows.map(n => <Link key={n.id} className={n.status === "CANCELLED" ? "cancelled-notice" : undefined} to={n.path} onClick={() => { setLoading(true); setOpen(false); setPages([null]); }}>
                        <div style={{ fontWeight: n.readAt ? 400 : 600 }}>{!n.readAt && "● "}{n.label}</div>
                        <small className="muted">{timestamp(n.createdAt)}</small>
                    </Link>) : <span>No order notifications</span>}
                    <div className="spread" style={{ padding: 8 }}>
                        <button type="button" className="outline" disabled={loading || pages.length === 1} onClick={() => { setLoading(true); setPages(old => old.slice(0, -1)); }}>Newer</button>
                        <button type="button" className="outline" disabled={loading || data.next === null} onClick={() => { setLoading(true); setPages(old => [...old, data.next]); }}>Older</button>
                    </div>
                </div>}
            </div>
            <Logo />
        </div>
    </header>;
}
