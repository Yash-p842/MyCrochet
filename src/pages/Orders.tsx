import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase, inr, type Order } from "../lib/supabase";

const label = (s: string) => s.replace(/_/g, " ");

export default function Orders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) setError("Could not load your orders.");
        else setOrders(data as Order[]);
      });
  }, []);

  return (
    <div>
      <h1>My orders</h1>
      {error && <p className="error">{error}</p>}
      {orders === null && !error && <p>Loading…</p>}
      {orders?.length === 0 && (
        <p>
          No orders yet. <Link to="/">Browse the shop</Link>
        </p>
      )}
      {orders?.map((o) => (
        <div className="card summary" key={o.id} style={{ maxWidth: 520 }}>
          <p>
            <strong>{o.order_no}</strong> · placed {new Date(o.created_at).toLocaleDateString("en-IN")}
          </p>
          <ul>
            {o.order_items?.map((i) => (
              <li key={i.id}>
                {i.product_name} × {i.quantity}
              </li>
            ))}
          </ul>
          <div>
            <span>Items</span>
            <span>{inr(o.subtotal)}</span>
          </div>
          <div>
            <span>Shipping</span>
            <span>{o.shipping_charge === 0 ? "Free" : inr(o.shipping_charge)}</span>
          </div>
          <div className="total">
            <span>Total</span>
            <span>{inr(o.total)}</span>
          </div>
          <p>
            Payment: <span className={`pill pay-${o.payment_status}`}>{label(o.payment_status)}</span>
          </p>
          <p>
            Status: <span className={`pill st-${o.fulfillment_status}`}>{label(o.fulfillment_status)}</span>
          </p>
          {o.tracking_info && <p>Shipping info: {o.tracking_info}</p>}
          {o.payment_status === "pending" && <Link to={`/order-placed/${o.order_no}`}>How to pay</Link>}
        </div>
      ))}
    </div>
  );
}
