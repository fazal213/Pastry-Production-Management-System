// Administrator-only screen. The API independently enforces permissions.
import { useState, type FormEvent } from "react";
import { api, useData } from "./api";
import { ErrorBox } from "./components";
import type { User } from "./types";

type ManagedUser = User & {
  isActive: boolean;
  googleLinked: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  deactivatedAt: string | null;
};
type Invitation = {
  id: number;
  email: string;
  outlet: number;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
};
const showDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("en-LK", {
        timeZone: "Asia/Colombo",
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
const invitationStatus = (i: Invitation) =>
  i.usedAt
    ? "Used"
    : i.revokedAt
      ? "Revoked"
      : new Date(i.expiresAt).getTime() <= Date.now()
        ? "Expired"
        : "Pending";

export default function Users() {
  const users = useData<ManagedUser[]>("/users", []);
  const invitations = useData<Invitation[]>("/invitations", []);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [outlet, setOutlet] = useState(1);
  const [send, setSend] = useState(true);
  const [issued, setIssued] = useState<{ code: string; sent: boolean } | null>(
    null,
  );
  const [editing, setEditing] = useState<ManagedUser | null>(null);

  // Keep the currently displayed catalogue in sync after a mutation.
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      await Promise.all([users.reload(), invitations.reload()]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function invite(e: FormEvent) {
    e.preventDefault();
    setIssued(null);
    await run(async () => {
      const result = await api<{ code: string; sent: boolean }>(
        "/invitations",
        "POST",
        { email, outlet, send },
      );
      setIssued(result);
      setInviteOpen(false);
      setEmail("");
      setMessage(
        result.sent
          ? "Invitation created and sent."
          : "Invitation created. Share its code privately with the intended employee.",
      );
    });
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const target = editing;
    const old = users.data.find((u) => u.id === target.id);
    if (
      old?.outlet !== target.outlet &&
      !window.confirm(
        "Changing outlet revokes existing sessions and changes which outlet records this clerk may access. Continue?",
      )
    )
      return;
    await run(async () => {
      await api(`/users/${target.id}`, "PATCH", {
        name: target.name,
        outlet: target.outlet,
      });
      setEditing(null);
      setMessage("Employee updated.");
    });
  }
  function toggle(u: ManagedUser) {
    if (
      !window.confirm(
        `${u.isActive ? "Deactivate" : "Activate"} ${u.name}? ${u.isActive ? "Existing sessions and reset links will be invalidated. Business records are preserved." : "The employee can sign in again."}`,
      )
    )
      return;
    void run(async () => {
      await api(`/users/${u.id}`, "PATCH", { isActive: !u.isActive });
      setMessage(u.isActive ? "Employee deactivated." : "Employee activated.");
    });
  }
  function reset(u: ManagedUser) {
    if (!window.confirm(`Send password reset instructions to ${u.email}?`))
      return;
    void run(async () => {
      await api(`/users/${u.id}/reset`, "POST");
      setMessage("Reset instructions requested successfully.");
    });
  }
  function revoke(i: Invitation) {
    if (!window.confirm(`Revoke the invitation for ${i.email}?`)) return;
    void run(async () => {
      await api(`/invitations/${i.id}/revoke`, "POST");
      setIssued(null);
      setMessage("Invitation revoked.");
    });
  }
  const filtered = users.data.filter((u) =>
    `${u.name} ${u.email} ${u.role} ${u.outlet ?? ""}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  return (
    <div className="user-management">
      <section className="panel overview">
        <h2>Overall Users</h2>
        <div className="metric-row">
          <div>
            <strong>{users.data.length}</strong>
            <span>Total Users</span>
          </div>
          <div>
            <strong>{users.data.filter((u) => u.isActive).length}</strong>
            <span>Active Users</span>
          </div>
          <div>
            <strong>{users.data.filter((u) => !u.isActive).length}</strong>
            <span>Inactive Users</span>
          </div>
        </div>
      </section>
      <section className="panel">
        <div className="toolbar">
          <h2>User Management</h2>
          <input
            className="search"
            aria-label="Search employees"
            placeholder="Search employees"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <span className="grow" />
          <button
            className="outline"
            disabled={busy}
            onClick={() => void run(async () => {})}
          >
            Refresh
          </button>
          <button
            className="primary"
            disabled={busy}
            onClick={() => {
              setInviteOpen(!inviteOpen);
              setIssued(null);
              setEditing(null);
            }}
          >
            Invite New User
          </button>
        </div>
        <ErrorBox error={error || users.error || invitations.error} />
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        {inviteOpen && (
          <form className="employee-form" onSubmit={invite}>
            <h2>Invite a clerk</h2>
            <p className="muted">
              Clerks create their own password or use Google. Codes expire in 24
              hours. Reissuing replaces the previous code.
            </p>
            <label>
              Employee email
              <input
                type="email"
                required
                maxLength={190}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Assigned outlet
              <select
                value={outlet}
                onChange={(e) => setOutlet(Number(e.target.value))}
              >
                <option value={1}>Outlet 01</option>
                <option value={2}>Outlet 02</option>
              </select>
            </label>
            <label className="inline">
              <input
                type="checkbox"
                checked={send}
                onChange={(e) => setSend(e.target.checked)}
              />{" "}
              Send invitation email
            </label>
            <div className="actions">
              <button
                type="button"
                className="outline"
                disabled={busy}
                onClick={() => setInviteOpen(false)}
              >
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                Create invitation
              </button>
            </div>
          </form>
        )}
        {issued && (
          <div className="employee-form">
            <h2>Invitation code</h2>
            <p>
              {issued.sent ? "Email accepted by SMTP." : "Email was not sent."}{" "}
              Share this code privately if needed. It will not be shown again
              after closing.
            </p>
            <input
              aria-label="Invitation code"
              readOnly
              value={issued.code}
              onFocus={(e) => e.target.select()}
            />
            <div className="actions">
              <button className="outline" onClick={() => setIssued(null)}>
                Hide code
              </button>
            </div>
          </div>
        )}
        {editing && (
          <form className="employee-form" onSubmit={save}>
            <h2>Edit {editing.name}</h2>
            <label>
              Name
              <input
                required
                maxLength={120}
                value={editing.name}
                onChange={(e) =>
                  setEditing({ ...editing, name: e.target.value })
                }
              />
            </label>
            <label>
              Outlet
              <select
                value={editing.outlet ?? 1}
                onChange={(e) =>
                  setEditing({ ...editing, outlet: Number(e.target.value) })
                }
              >
                <option value={1}>Outlet 01</option>
                <option value={2}>Outlet 02</option>
              </select>
            </label>
            <div className="actions">
              <button
                type="button"
                className="outline"
                disabled={busy}
                onClick={() => setEditing(null)}
              >
                Discard
              </button>
              <button className="success" disabled={busy}>
                Save changes
              </button>
            </div>
          </form>
        )}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Name / Email</th>
                <th>Role</th>
                <th>Outlet</th>
                <th>Status</th>
                <th>Google</th>
                <th>Created / Last login</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name}</strong>
                    <br />
                    <small>{u.email}</small>
                  </td>
                  <td>{u.role}</td>
                  <td>{u.outlet ? `Outlet 0${u.outlet}` : "All outlets"}</td>
                  <td>
                    <span className={u.isActive ? "delivered" : "cancelled"}>
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>{u.googleLinked ? "Linked" : "Not linked"}</td>
                  <td>
                    <small>
                      Created: {showDate(u.createdAt)}
                      <br />
                      Login: {showDate(u.lastLoginAt)}
                    </small>
                  </td>
                  <td>
                    {u.role === "CLERK" ? (
                      <div className="employee-actions">
                        <button
                          className="outline"
                          disabled={busy}
                          onClick={() => {
                            setEditing({ ...u });
                            setInviteOpen(false);
                            setIssued(null);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className={u.isActive ? "danger" : "success"}
                          disabled={busy}
                          onClick={() => toggle(u)}
                        >
                          {u.isActive ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          className="outline"
                          disabled={busy || !u.isActive}
                          onClick={() => reset(u)}
                        >
                          Send reset
                        </button>
                      </div>
                    ) : (
                      <small>Protected administrator</small>
                    )}
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={7} className="empty">
                    {users.loading
                      ? "Loading employees…"
                      : "No matching employees"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <div className="toolbar">
          <h2>Employee Invitations</h2>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Outlet</th>
                <th>Expires</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {invitations.data.map((i) => (
                <tr key={i.id}>
                  <td>{i.email}</td>
                  <td>Outlet 0{i.outlet}</td>
                  <td>{showDate(i.expiresAt)}</td>
                  <td>{invitationStatus(i)}</td>
                  <td>
                    <button
                      className="outline"
                      disabled={busy || invitationStatus(i) !== "Pending"}
                      onClick={() => revoke(i)}
                    >
                      Revoke
                    </button>
                  </td>
                </tr>
              ))}
              {!invitations.data.length && (
                <tr>
                  <td colSpan={5} className="empty">
                    {invitations.loading
                      ? "Loading invitations…"
                      : "No invitations yet"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
