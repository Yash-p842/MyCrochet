import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { SHOP_NAME, UPI_ID, WHATSAPP, inr, supabase } from "../lib/supabase";

type Placed = { total: number; shipping_charge: number; subtotal: number };

export default function OrderPlaced() {
  const { orderNo = "" } = useParams();
  const stateInfo = useLocation().state as Placed | null;
  const [loaded, setLoaded] = useState<Placed | null>(null);
  const info = stateInfo ?? loaded;

  useEffect(() => {
    if (stateInfo) return;
    supabase
      .from("orders")
      .select("total, shipping_charge, subtotal")
      .eq("order_no", orderNo)
      .maybeSingle()
      .then(({ data }) => setLoaded(data));
  }, [stateInfo, orderNo]);

  const upi = (amount: number) =>
    `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=${encodeURIComponent(SHOP_NAME)}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(orderNo)}`;
  const wa = WHATSAPP ? `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hi! I placed order ${orderNo}.`)}` : "";

  return (
    <div className="prose">
      <h1>Thank you! Order placed 🧶</h1>
      <p>
        Your order number is <strong>{orderNo}</strong>. You can follow its progress any time under My orders.
      </p>

      {info && (
        <div className="card summary">
          <div>
            <span>Items</span>
            <span>{inr(info.subtotal)}</span>
          </div>
          <div>
            <span>Shipping</span>
            <span>{info.shipping_charge === 0 ? "Free" : inr(info.shipping_charge)}</span>
          </div>
          <div className="total">
            <span>Total</span>
            <span>{inr(info.total)}</span>
          </div>
        </div>
      )}

      <h2>How to pay</h2>
      <ol>
        <li>
          Pay to UPI ID <strong>{UPI_ID}</strong> and put <strong>{orderNo}</strong> in the payment note.
        </li>
        <li>I'll confirm your payment and update your order status — check My orders.</li>
      </ol>
      {info && UPI_ID && (
        <p className="row">
          <a className="btn" href={upi(info.total)}>
            Pay {inr(info.total)}
          </a>
        </p>
      )}
      <p className="muted">The UPI buttons work on mobile. On a computer, scan or enter the UPI ID in your payment app.</p>
      {wa && (
        <p>
          <a href={wa}>Message me on WhatsApp</a>
        </p>
      )}
      <p>
        <Link to="/orders">View my orders</Link>
      </p>
    </div>
  );
}
