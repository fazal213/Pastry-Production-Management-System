// Application shell: session bootstrap and role-aware routes; real authorization remains in the backend.
import { useEffect, useState } from "react";
import {
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router";
import { api } from "./api";
import { Logo, Icon, ErrorBox } from "./components";
import Auth from "./Auth";
import Topbar from "./Topbar";
import DashboardPage from "./Dashboard";
import { AdminOrders, ClerkOrders } from "./Orders";
import Materials from "./Materials";
import Recipes from "./Recipes";
import ProductionPage from "./Production";
import Reports from "./Reports";
import Users from "./Users";
import AuditLogs from "./AuditLogs";
import type { User } from "./types";
export default function App() {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const nav = useNavigate(),
    location = useLocation();
  useEffect(() => {
    api<User>("/auth/me")
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);
  // Recheck authenticated sessions so deactivated/reassigned employees are signed out.
  // A temporary network failure is not treated as an invalid session.
  const sessionId = user?.id;
  useEffect(() => {
    if (!sessionId) return;
    let stopped = false,
      pending = false;
    async function checkSession() {
      if (stopped || pending) return;
      pending = true;
      try {
        const response = await fetch("/api/auth/me", {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!stopped && response.status === 401) setUser(null);
      } catch {
        /* Retry at the next interval. */
      } finally {
        pending = false;
      }
    }
    const refresh = () => {
      void checkSession();
    };
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [sessionId]);
  if (loading) return <div className="loading">Loading Raja Bojun…</div>;
  const base = user?.role === "ADMIN" ? "/admin" : "/clerk";
  const admin = user?.role === "ADMIN";
  const authPage = [
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password",
  ].includes(location.pathname);
  if (authPage || !user)
    return (
      <Routes>
        <Route
          path="/login"
          element={<Auth key="login" mode="login" onLogin={setUser} />}
        />
        <Route
          path="/signup"
          element={<Auth key="signup" mode="signup" onLogin={setUser} />}
        />
        <Route
          path="/forgot-password"
          element={<Auth key="forgot" mode="forgot" onLogin={setUser} />}
        />
        <Route
          path="/reset-password"
          element={<Auth key="reset" mode="reset" onLogin={setUser} />}
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  const links = [
    ["Dashboard", "dashboard", "dashboard"],
    ["Orders", "orders", "orders"],
    ...(admin
      ? [
          ["Recipes", "recipes", "recipes"],
          ["Production Details", "production", "production"],
          ["Reports", "reports", "reports"],
          ["Raw Materials", "raw-materials", "materials"],
          ["User Management", "users", "users"],
          ["Audit Logs", "audit-logs", "recipes"],
        ]
      : []),
  ];
  async function logout() {
    try {
      await api("/auth/logout", "POST");
      setUser(null);
      nav("/login");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="shell">
      <aside className="sidebar">
        <Logo />
        <nav>
          {links.map(([label, path, icon]) => (
            <NavLink key={path} to={`${base}/${path}`}>
              <Icon name={icon} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="side-bottom">
          {admin && (
            <NavLink to="/admin/settings">
              <Icon name="settings" />
              Settings
            </NavLink>
          )}
          <button onClick={logout}>
            <Icon name="logout" />
            Log Out
          </button>
        </div>
      </aside>
      <Topbar user={user} />
      <main className="workspace">
        <ErrorBox error={error} />
        <Routes>
          <Route
            path={`${base}/dashboard`}
            element={<DashboardPage user={user} />}
          />
          <Route
            path={`${base}/orders`}
            element={admin ? <AdminOrders /> : <ClerkOrders user={user} />}
          />
          {admin && (
            <>
              <Route path="/admin/raw-materials" element={<Materials />} />
              <Route path="/admin/recipes" element={<Recipes />} />
              <Route path="/admin/production" element={<ProductionPage />} />
              <Route path="/admin/reports" element={<Reports user={user} />} />
              <Route path="/admin/users" element={<Users />} />
              <Route path="/admin/audit-logs" element={<AuditLogs />} />
            </>
          )}
          <Route
            path={`${base}/settings`}
            element={
              <section className="panel">
                <h2>Account settings</h2>
                <p>
                  {user.name} · {user.email}
                </p>
                <p>
                  <NavLink to="/forgot-password">
                    Change password using a reset link
                  </NavLink>
                </p>
                <button
                  className="outline"
                  onClick={async () => {
                    try {
                      const r = await api<{
                        url: string;
                      }>("/auth/google/link", "POST", { intent: "link" });
                      window.location.assign(r.url);
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  Link Google account
                </button>
              </section>
            }
          />
          <Route
            path="*"
            element={<Navigate to={`${base}/dashboard`} replace />}
          />
        </Routes>
      </main>
    </div>
  );
}
