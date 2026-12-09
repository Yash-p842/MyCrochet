import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../lib/cart";
import { useAuth } from "../lib/auth";
import { useSettings } from "../lib/useSettings";
import { supabase, inr, shippingFor } from "../lib/supabase";

export default function Cart() {
  const cart = useCart();
  const settings = useSettings();
  const { user } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("name, phone, address")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => setForm((f) => ({ ...f, email: user.email ?? "", name: data?.name || f.name, phone: data?.phone || f.phone, address: data?.address || f.address })));
  }, [user]);

  if (cart.lines.length === 0)
    return (
      <p>
        Your cart is empty. <Link to="/">Browse products</Link>
      </p>
    );

  const shipping = settings ? shippingFor(cart.total, settings) : null;
  const total = shipping === null ? null : cart.total + shipping;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { data, error } = await supabase.rpc("create_order", {
      p_name: form.name,
      p_phone: form.phone,
      p_email: form.email,
      p_address: form.address,
      p_notes: form.notes,
      p_items: cart.lines.map((l) => ({ product_id: l.productId, quantity: l.quantity, customization: l.customization })),
    });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    cart.clear();
    await supabase.from("profiles").upsert({ user_id: user!.id, name: form.name, phone: form.phone, address: form.address, updated_at: new Date().toISOString() });
    nav(`/order-placed/${data.order_no}`, { state: data });
  }

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <h1>Your cart</h1>
      <div className="card">
        <table>
          <tbody>
            {cart.lines.map((l, i) => (
              <tr key={i}>
                <td>
                  {l.name}
                  {l.customization && <div className="muted">{l.customization}</div>}
                </td>
                <td>
                  <input type="number" min={1} max={100} value={l.quantity} onChange={(e) => cart.setQty(i, Number(e.target.value))} style={{ width: 70 }} />
                </td>
                <td className="right">{inr(l.price * l.quantity)}</td>
                <td>
                  <button className="link" onClick={() => cart.remove(i)}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="summary">
          <div>
            <span>Items</span>
            <span>{inr(cart.total)}</span>
          </div>
          <div>
            <span>Shipping</span>
            <span>{shipping === null ? "…" : shipping === 0 ? "Free" : inr(shipping)}</span>
          </div>
          <div className="total">
            <span>Total</span>
            <span>{total === null ? "…" : inr(total)}</span>
          </div>
          {settings && settings.free_shipping_above !== null && shipping !== 0 && (
            <p className="muted">Free shipping on items above {inr(settings.free_shipping_above)}.</p>
          )}
        </div>
      </div>

      <h2>Delivery details</h2>
      {!user ? (
        <div className="card">
          <p>Please log in or create an account to place your order. Your cart will be kept.</p>
          <Link className="btn" to="/login" state={{ from: "/cart" }}>
            Log in / Sign up
          </Link>
        </div>
      ) : (
      <form onSubmit={submit} className="form">
        <input required placeholder="Full name" maxLength={100} value={form.name} onChange={set("name")} />
        <input required type="tel" placeholder="Phone / WhatsApp" maxLength={20} value={form.phone} onChange={set("phone")} />
        <input type="email" placeholder="Email (optional)" maxLength={200} value={form.email} onChange={set("email")} />
        <textarea required placeholder="Full address with PIN code" maxLength={500} value={form.address} onChange={set("address")} />
        <textarea placeholder="Order notes — gift message, delivery instructions… (optional)" maxLength={1000} value={form.notes} onChange={set("notes")} />
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{busy ? "Placing order…" : "Place order"}</button>
        <p className="muted">You'll see UPI payment instructions on the next page.</p>
      </form>
      )}
    </div>
  );
}
