import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase, inr, SHOP_NAME, WHATSAPP, type Order } from "../lib/supabase";

export default function PackingSlip() {
  const { id } = useParams();
  const [order, setOrder] = useState<Order | null | undefined>(undefined);

  useEffect(() => {
    supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => setOrder((data as Order | null) ?? null));
  }, [id]);

  if (order === undefined) return <p>Loading…</p>;
  if (order === null) return <p>Order not found.</p>;

  return (
    <div className="slip">
      <div className="no-print row">
        <Link to="/admin/orders">← Back to orders</Link>
        <button onClick={() => window.print()}>Print</button>
      </div>
      <h1>{SHOP_NAME}</h1>
      <p>
        <strong>Order {order.order_no}</strong> · {new Date(order.created_at).toLocaleDateString("en-IN")}
      </p>

      <h3>Ship to</h3>
      <p className="addr">
        <strong>{order.customer_name}</strong>
        <br />
        {order.address}
        <br />
        Phone: {order.phone}
      </p>

      <h3>Items</h3>
      <table>
        <thead>
          <tr>
            <th align="left">Item</th>
            <th>Qty</th>
            <th align="right">Price</th>
          </tr>
        </thead>
        <tbody>
          {(order.order_items ?? []).map((i) => (
            <tr key={i.id}>
              <td>
                {i.product_name}
                {i.customization && <div className="muted">{i.customization}</div>}
              </td>
              <td align="center">{i.quantity}</td>
              <td align="right">{inr(i.unit_price * i.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="right">
        Shipping: {inr(order.shipping_charge)} · <strong>Total: {inr(order.total)}</strong> · Payment: {order.payment_status.replace("_", " ")}
      </p>
      {order.notes && <p>Notes: {order.notes}</p>}
      <p className="muted">Thank you for supporting a small handmade business! {WHATSAPP && `Questions? WhatsApp +${WHATSAPP}`}</p>
    </div>
  );
}
