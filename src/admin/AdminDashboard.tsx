import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase, inr, type Order } from "../lib/supabase";

type Range = "7" | "30" | "all";

export default function AdminDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [range, setRange] = useState<Range>("30");
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setOrders(data as Order[]);
      });
  }, []);

  const stats = useMemo(() => {
    const since = range === "all" ? 0 : Date.now() - Number(range) * 86400000;
    const inRange = orders.filter((o) => new Date(o.created_at).getTime() >= since && o.fulfillment_status !== "cancelled");
    const sum = (f: (o: Order) => number) => inRange.reduce((s, o) => s + f(o), 0);

    const received = sum((o) => (o.payment_status === "paid" ? o.total : 0));
    const sales = sum((o) => o.total);

    const top = new Map<string, { qty: number; revenue: number }>();
    for (const o of inRange)
      for (const i of o.order_items ?? []) {
        const t = top.get(i.product_name) ?? { qty: 0, revenue: 0 };
        t.qty += i.quantity;
        t.revenue += i.quantity * i.unit_price;
        top.set(i.product_name, t);
      }

    return {
      count: inRange.length,
      sales,
      received,
      outstanding: sales - received,
      avg: inRange.length ? sales / inRange.length : 0,
      top: [...top.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 5),
    };
  }, [orders, range]);

  const active = orders.filter((o) => ["new", "in_progress"].includes(o.fulfillment_status));
  const toShip = orders.filter((o) => o.fulfillment_status === "in_progress" && o.payment_status !== "pending");
  const unpaid = orders.filter((o) => o.payment_status === "pending" && o.fulfillment_status !== "cancelled");

  return (
    <div>
      <div className="row between">
        <h1>Dashboard</h1>
        <select value={range} onChange={(e) => setRange(e.target.value as Range)}>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="all">All time</option>
        </select>
      </div>
      {error && <p className="error">{error}</p>}

      <div className="stats">
        <div className="stat">
          <span className="muted">Orders</span>
          <strong>{stats.count}</strong>
        </div>
        <div className="stat">
          <span className="muted">Sales (excl. cancelled)</span>
          <strong>{inr(stats.sales)}</strong>
        </div>
        <div className="stat">
          <span className="muted">Payments received</span>
          <strong>{inr(stats.received)}</strong>
        </div>
        <div className="stat">
          <span className="muted">Still to collect</span>
          <strong>{inr(stats.outstanding)}</strong>
        </div>
        <div className="stat">
          <span className="muted">Average order</span>
          <strong>{inr(stats.avg)}</strong>
        </div>
      </div>

      <div className="stats">
        <Link to="/admin/orders" className="stat link-stat">
          <span className="muted">Open orders (new / in progress)</span>
          <strong>{active.length}</strong>
        </Link>
        <Link to="/admin/orders" className="stat link-stat">
          <span className="muted">Awaiting payment</span>
          <strong>{unpaid.length}</strong>
        </Link>
        <Link to="/admin/orders" className="stat link-stat">
          <span className="muted">Paid &amp; ready to ship</span>
          <strong>{toShip.length}</strong>
        </Link>
      </div>

      <h2>Best sellers</h2>
      {stats.top.length === 0 ? (
        <p className="muted">No sales in this period.</p>
      ) : (
        <div className="card">
          <table>
            <tbody>
              {stats.top.map(([name, t]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{t.qty} sold</td>
                  <td className="right">{inr(t.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
