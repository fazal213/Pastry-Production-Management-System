// Dashboard-only polling, daily statistics and historical order summaries.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { displayDay, localDay, money } from "./api";
import { ErrorBox } from "./components";
import Graph from "./DashboardGraph";
import type { Dashboard, User, Order } from "./types";

const qty = (o: Order) => o.items.reduce((s, i) => s + i.quantity, 0);
const status = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
const isConfirmed = (o: Order) => ["CONFIRMED", "DELIVERED"].includes(o.status);
const byDate = (a: Order, b: Order) =>
  b.date.localeCompare(a.date) || b.id - a.id;
const time = (date: Date) =>
  date.toLocaleTimeString("en-LK", {
    timeZone: "Asia/Colombo",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

function getGreeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Colombo",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date()),
  );
  return hour < 12
    ? "Good Morning!"
    : hour < 17
      ? "Good Afternoon!"
      : "Good Evening!";
}
function dates(today: string, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - count + 1 + i);
    return d.toISOString().slice(0, 10);
  });
}

// Keep dashboard requests isolated from CRUD forms; do not reload the whole page.
function useDashboard() {
  const [data, setData] = useState<Dashboard>(() => ({
    today: localDay(),
    orders: [],
  }));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [updated, setUpdated] = useState<Date | null>(null);
  const refreshRef = useRef<() => void>(() => {});
  useEffect(() => {
    let stopped = false;
    let pending: AbortController | null = null;
    async function refresh() {
      if (stopped || pending) return; // Never overlap requests.
      const controller = new AbortController();
      pending = controller;
      setBusy(true);
      const timeout = window.setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch("/api/dashboard", {
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok)
          throw new Error(payload.error || "Dashboard request failed.");
        if (!stopped) {
          setData(payload as Dashboard);
          setUpdated(new Date()); // Update timestamp only after success.
          setError("");
        }
      } catch (e) {
        if (!stopped)
          setError(
            controller.signal.aborted
              ? "Dashboard refresh timed out. Retrying automatically."
              : (e as Error).message,
          );
      } finally {
        window.clearTimeout(timeout);
        pending = null;
        if (!stopped) setBusy(false);
      }
    }
    const trigger = () => {
      void refresh();
    };
    const onVisible = () => {
      if (!document.hidden) trigger();
    };
    refreshRef.current = trigger;
    trigger();
    const timer = window.setInterval(trigger, 10000);
    window.addEventListener("focus", trigger);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      pending?.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", trigger);
      document.removeEventListener("visibilitychange", onVisible);
      refreshRef.current = () => {};
    };
  }, []);
  return { data, error, busy, updated, refresh: () => refreshRef.current() };
}

function MetricRow({ metrics }: { metrics: [number, string, string?][] }) {
  return (
    <div className="metric-row">
      {metrics.map(([value, label, suffix]) => (
        <div key={label}>
          <strong>
            {value.toLocaleString()}
            {suffix ? ` ${suffix}` : ""}
          </strong>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

// Key the data by user so a previous account's data is not retained on account switch.
export default function DashboardPage({ user }: { user: User }) {
  return <DashboardContent key={user.id} user={user} />;
}
function DashboardContent({ user }: { user: User }) {
  const q = useDashboard();
  const [period, setPeriod] = useState(7);
  const [greeting, setGreeting] = useState(getGreeting);
  useEffect(() => {
    const timer = window.setInterval(() => setGreeting(getGreeting()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const { today } = q.data;
  // The API is already scoped to the clerk's outlet. Sort all dates before taking recent orders.
  const orders = [...q.data.orders].sort(byDate);
  const production = q.data.production || [];
  const days = dates(today, period);
  const labels = days.map((d) => d.slice(8) + "/" + d.slice(5, 7));
  const todayOrders = orders.filter((o) => o.date.slice(0, 10) === today);
  const todayProduction = production.filter(
    (p) => p.date.slice(0, 10) === today,
  );
  const countStatus = (s: string) =>
    todayOrders.filter((o) => o.status === s).length;
  const orderSum = (outlet: number) =>
    todayOrders
      .filter((o) => o.outlet === outlet && o.status !== "CANCELLED")
      .reduce((s, o) => s + qty(o), 0);
  const prodSum = (outlet: number) =>
    todayProduction
      .filter((p) => p.outlet === outlet)
      .reduce((s, p) => s + p.produced - p.wasted, 0);
  const wasteSum = (outlet: number) =>
    todayProduction
      .filter((p) => p.outlet === outlet)
      .reduce((s, p) => s + p.wasted, 0);
  const wasteCost = todayProduction.reduce(
    (s, p) => s + p.wasted * Number(p.unitCost),
    0,
  );
  const dailyOrder = (outlet?: number, confirmed = false) =>
    days.map((d) =>
      orders
        .filter(
          (o) =>
            o.date.slice(0, 10) === d &&
            (!outlet || o.outlet === outlet) &&
            (!confirmed || isConfirmed(o)) &&
            o.status !== "CANCELLED",
        )
        .reduce((s, o) => s + qty(o), 0),
    );
  const dailyProd = (wasted = false) =>
    days.map((d) =>
      production
        .filter((p) => p.date.slice(0, 10) === d)
        .reduce((s, p) => s + (wasted ? p.wasted : p.produced), 0),
    );

  // Group ordered products by their permanent Recipe ID.
  // This prevents duplicate entries when a product is renamed.
  const top = new Map<
    number,
    {
      name: string;
      counts: number[];
    }
  >();

  const reasons = new Map<string, number>();

  for (const o of todayOrders.filter((o) => o.status !== "CANCELLED")) {
    for (const i of o.items) {
      const entry = top.get(i.recipeId) || {
        name: i.recipe.name,
        counts: [0, 0],
      };

      entry.counts[o.outlet - 1] += i.quantity;

      top.set(i.recipeId, entry);
    }
  }

  for (const p of todayProduction)
    if (p.wasted) {
      const reason = p.reason || "Unspecified";
      reasons.set(reason, (reasons.get(reason) || 0) + p.wasted);
    }

  const todayOrder = todayOrders[0];
  const recent = orders.slice(0, 3); // No today-only filter here.
  const updates = orders
    .filter((o) => ["CONFIRMED", "DELIVERED", "CANCELLED"].includes(o.status))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id)
    .slice(0, 3);
  const controls = (
    <div className="inline">
      <button
        className={period === 7 ? "primary" : "outline"}
        onClick={() => setPeriod(7)}
      >
        7 Days
      </button>
      <button
        className={period === 30 ? "primary" : "outline"}
        onClick={() => setPeriod(30)}
      >
        30 Days
      </button>
    </div>
  );

  return (
    <>
      <ErrorBox error={q.error} />
      <div className="spread" style={{ flexWrap: "wrap" }}>
        <span className="muted" style={{ fontSize: 12 }}>
          {q.updated
            ? `Last updated: ${time(q.updated)} · Auto-refresh every 10 seconds`
            : "Waiting for dashboard data…"}
          {q.error ? " · Showing last available data" : ""}
        </span>
        <button className="outline" disabled={q.busy} onClick={q.refresh}>
          {q.busy ? "Refreshing…" : "Refresh now"}
        </button>
      </div>
      {user.role === "ADMIN" ? (
        <>
          <div className="admin-overview">
            <section className="panel overview blue-border">
              <h2>Today's Net Production Overview</h2>
              <MetricRow
                metrics={[
                  [prodSum(1), "Outlet 1", "units"],
                  [prodSum(2), "Outlet 2", "units"],
                  [prodSum(1) + prodSum(2), "Total net production", "units"],
                ]}
              />
            </section>
            <section className="panel overview orange-border">
              <h2>Raw materials</h2>
              <strong className="big">{q.data.materialCount || 0}</strong>
              <p>Total Raw materials</p>
            </section>
            <section className="panel overview green-border">
              <h2>Today's Orders Overview</h2>
              <MetricRow
                metrics={[
                  [orderSum(1), "Outlet 1", "units"],
                  [orderSum(2), "Outlet 2", "units"],
                  [
                    orderSum(1) + orderSum(2),
                    "Total ordered quantity",
                    "units",
                  ],
                ]}
              />
            </section>
            <section className="panel overview purple-border">
              <h2>Today's Wastage Summary</h2>
              <MetricRow
                metrics={[
                  [wasteSum(1), "Outlet 1", "units"],
                  [wasteSum(2), "Outlet 2", "units"],
                  [wasteSum(1) + wasteSum(2), "Total wastage", "units"],
                ]}
              />
              <p className="red">Wastage amount: Rs. {money(wasteCost)}</p>
            </section>
            <section
              className="panel overview"
              style={{ gridColumn: "1 / -1" }}
            >
              <h2>Today's Order Status Summary</h2>
              <MetricRow
                metrics={[
                  [countStatus("PENDING"), "Pending"],
                  [countStatus("CONFIRMED"), "Confirmed"],
                  [countStatus("DELIVERED"), "Delivered"],
                  [countStatus("CANCELLED"), "Cancelled"],
                ]}
              />
              <small className="muted">
                Counts individual orders, not products. Confirmed and delivered
                are separate statuses.
              </small>
            </section>
          </div>
          <div className="dashboard-grid">
            <section className="panel chart-panel">
              <h2>Order Summary</h2>
              <Graph
                labels={labels}
                series={[
                  { name: "Outlet 1", color: "#c47614", values: dailyOrder(1) },
                  { name: "Outlet 2", color: "#1452a7", values: dailyOrder(2) },
                ]}
              />
            </section>
            <section className="panel chart-panel">
              <div className="spread">
                <h2>Production and wastage</h2>
                {controls}
              </div>
              <Graph
                labels={labels}
                bars
                series={[
                  { name: "Production", color: "#78c9e8", values: dailyProd() },
                  {
                    name: "Wastages",
                    color: "#40c76e",
                    values: dailyProd(true),
                  },
                ]}
              />
            </section>

            {/* Top ordered products grouped by Recipe ID */}
            <section className="panel">
              <div className="spread">
                <h2>Top Ordered Product</h2>

                <Link to="/admin/orders">See All</Link>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Outlet 1</th>
                    <th>Outlet 2</th>
                    <th>Total</th>
                  </tr>
                </thead>

                <tbody>
                  {[...top]
                    .sort(
                      (a, b) =>
                        b[1].counts[0] +
                        b[1].counts[1] -
                        a[1].counts[0] -
                        a[1].counts[1],
                    )
                    .slice(0, 5)
                    .map(([id, { name, counts: c }]) => (
                      <tr key={id}>
                        <td>{name}</td>

                        <td>{c[0]}</td>

                        <td>{c[1]}</td>

                        <td>{c[0] + c[1]} units</td>
                      </tr>
                    ))}

                  {!top.size && (
                    <tr>
                      <td colSpan={4} className="empty">
                        No orders today.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>

            <section className="panel">
              <div className="spread">
                <h2>Top Wastage Reasons</h2>
                <Link to="/admin/production">See All</Link>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Reasons</th>
                    <th>Units</th>
                  </tr>
                </thead>
                <tbody>
                  {[...reasons]
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 5)
                    .map(([n, c]) => (
                      <tr key={n}>
                        <td>{n}</td>
                        <td>{c}</td>
                      </tr>
                    ))}
                  {!reasons.size && (
                    <tr>
                      <td colSpan={2} className="empty">
                        No wastage today.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
          </div>
        </>
      ) : (
        <>
          <section className="panel clerk-welcome">
            <div className="spread">
              <div>
                <h1>{greeting}</h1>
                <p className="muted">
                  {user.name} · Outlet{" "}
                  {String(user.outlet ?? "").padStart(2, "0")}
                </p>
                <p className="muted">Here's your order overview for today.</p>
              </div>
              <span className="date-chip">{displayDay(today)}</span>
            </div>
            <div className="clerk-stats">
              {[
                [
                  "Today’s Order",
                  todayOrder ? "Yes" : "No",
                  todayOrder ? "Order placed" : "Not placed",
                ],
                [
                  "Order Status",
                  todayOrder ? status(todayOrder.status) : "Not placed",
                  todayOrder?.status === "PENDING"
                    ? "Awaiting confirmation"
                    : "",
                ],
                [
                  "Last Order Date",
                  orders[0] ? displayDay(orders[0].date) : "—",
                  "",
                ],
                ["Total Orders", String(orders.length), "All dates"],
              ].map(([l, v, h], i) => (
                <div className={"clerk-stat tone" + i} key={l}>
                  <div className="stat-circle">{["◷", "◴", "▦", "▤"][i]}</div>
                  <div>
                    <span>{l}</span>
                    <strong>{v}</strong>
                    <small>{h}</small>
                  </div>
                </div>
              ))}
            </div>
          </section>
          <div className="clerk-activity">
            <section className="panel chart-panel">
              <div className="spread">
                <h2>Order Activity</h2>
                {controls}
              </div>
              <Graph
                labels={labels}
                series={[
                  {
                    name: "Orders placed",
                    color: "#2563eb",
                    values: dailyOrder(),
                  },
                  {
                    name: "Orders confirmed",
                    color: "#10b981",
                    values: dailyOrder(undefined, true),
                  },
                ]}
              />
            </section>
            <section className="panel confirmation">
              <div className="check-circle">
                {todayOrder && isConfirmed(todayOrder) ? "✓" : "◷"}
              </div>
              <h2>Order Confirmation</h2>
              <p className="muted">
                {todayOrder
                  ? `Today's order is ${status(todayOrder.status).toLowerCase()}.`
                  : "No order has been placed today."}
              </p>
              <Link className="outline button" to="/clerk/orders">
                View Order Details
              </Link>
            </section>
          </div>
          <div className="clerk-tables">
            <section className="panel">
              <div className="spread">
                <h2>Recent Orders</h2>
                <Link to="/clerk/orders">View all →</Link>
              </div>
              <p className="muted">
                <small>
                  Latest three orders across all dates for your outlet.
                </small>
              </p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Date</th>
                      <th>No. of Products</th>
                      <th>Total Qty</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((o) => (
                      <tr key={o.id}>
                        <td>{o.id}</td>
                        <td>{displayDay(o.date)}</td>
                        <td>{o.items.length}</td>
                        <td>{qty(o)}</td>
                        <td className={o.status.toLowerCase()}>
                          {status(o.status)}
                        </td>
                      </tr>
                    ))}
                    {!recent.length && (
                      <tr>
                        <td colSpan={5} className="empty">
                          No orders recorded for your outlet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="panel">
              <div className="spread">
                <h2>Order Status Updates</h2>
                <Link to="/clerk/orders">View all →</Link>
              </div>
              <p className="muted">
                <small>
                  Latest confirmation, delivery and cancellation statuses.
                </small>
              </p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Order Date</th>
                      <th>Status</th>
                      <th>Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {updates.map((o) => (
                      <tr key={o.id}>
                        <td>{o.id}</td>
                        <td>{displayDay(o.date)}</td>
                        <td className={o.status.toLowerCase()}>
                          {status(o.status)}
                        </td>
                        <td>
                          {new Date(o.updatedAt).toLocaleString("en-LK", {
                            timeZone: "Asia/Colombo",
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                      </tr>
                    ))}
                    {!updates.length && (
                      <tr>
                        <td colSpan={4} className="empty">
                          No status updates yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
          <Link className="primary button full place-order" to="/clerk/orders">
            ＋ Place New Order
          </Link>
        </>
      )}
    </>
  );
}
