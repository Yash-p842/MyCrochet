import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase, inr, type Order } from "../lib/supabase";

const PAYMENT = ["pending", "paid", "refunded"] as const;
const FULFILLMENT = ["new", "in_progress", "shipped", "delivered", "cancelled"] as const;

const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export default function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false });
    if (error) setError(error.message);
    else setOrders(data as Order[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function update(id: string, patch: Partial<Order>) {
    const { error } = await supabase.from("orders").update(patch).eq("id", id);
    if (error) setError(error.message);
    else setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  }

  function setShipping(o: Order, value: string) {
    const shipping = Number(value);
    if (!Number.isFinite(shipping) || shipping < 0 || shipping === o.shipping_charge) return;
    update(o.id, { shipping_charge: shipping, total: o.subtotal + shipping });
  }

  function exportCsv() {
    const rows = [["order_no", "date", "name", "phone", "email", "address", "notes", "subtotal", "shipping", "total", "payment", "status", "tracking", "items"]];
    for (const o of orders)
      rows.push([
        o.order_no,
        o.created_at,
        o.customer_name,
        o.phone,
        o.email ?? "",
        o.address,
        o.notes ?? "",
        String(o.subtotal),
        String(o.shipping_charge),
        String(o.total),
        o.payment_status,
        o.fulfillment_status,
        o.tracking_info ?? "",
        (o.order_items ?? []).map((i) => `${i.quantity}x ${i.product_name}${i.customization ? ` (${i.customization})` : ""}`).join("; "),
      ]);
    const blob = new Blob([rows.map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const q = search.trim().toLowerCase();
  const shown = orders.filter(
    (o) =>
      (filter === "all" || o.fulfillment_status === filter || (filter === "unpaid" && o.payment_status === "pending")) &&
      (!q || o.order_no.toLowerCase().includes(q) || o.customer_name.toLowerCase().includes(q) || o.phone.includes(q)),
  );

  return (
    <div>
      <div className="row between">
        <h1>Orders ({shown.length})</h1>
        <button onClick={exportCsv}>Export CSV (backup)</button>
      </div>
      <div className="row">
        <input type="search" placeholder="Search order no, name, phone" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All</option>
          <option value="unpaid">Unpaid</option>
          {FULFILLMENT.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
      {error && <p className="error">{error}</p>}
      {shown.map((o) => (
        <div className="card" key={o.id}>
          <div className="row between">
            <strong>{o.order_no}</strong>
            <span className="muted">{new Date(o.created_at).toLocaleString("en-IN")}</span>
          </div>
          <p>
            {o.customer_name} · <a href={`tel:${o.phone}`}>{o.phone}</a> {o.email && `· ${o.email}`}
          </p>
          <p className="muted">{o.address}</p>
          {o.notes && <p className="muted">Notes: {o.notes}</p>}
          <ul>
            {(o.order_items ?? []).map((i) => (
              <li key={i.id}>
                {i.quantity} × {i.product_name} ({inr(i.unit_price)}) {i.customization && <em>— {i.customization}</em>}
              </li>
            ))}
          </ul>
          <p>
            Items {inr(o.subtotal)} + shipping {inr(o.shipping_charge)} = <strong>{inr(o.total)}</strong>
          </p>
          <div className="row">
            <label>
              Payment{" "}
              <select value={o.payment_status} onChange={(e) => update(o.id, { payment_status: e.target.value as Order["payment_status"] })}>
                {PAYMENT.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label>
              Status{" "}
              <select value={o.fulfillment_status} onChange={(e) => update(o.id, { fulfillment_status: e.target.value as Order["fulfillment_status"] })}>
                {FULFILLMENT.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            <label>
              Shipping ₹{" "}
              <input type="number" min={0} step="1" defaultValue={o.shipping_charge} key={o.shipping_charge} style={{ width: 90 }} onBlur={(e) => setShipping(o, e.target.value)} />
            </label>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <input
              placeholder="Courier / tracking info"
              defaultValue={o.tracking_info ?? ""}
              onBlur={(e) => e.target.value !== (o.tracking_info ?? "") && update(o.id, { tracking_info: e.target.value || null })}
            />
            <Link className="btn secondary" to={`/admin/orders/${o.id}/print`}>
              Packing slip
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}
