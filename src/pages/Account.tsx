import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";

export default function Account() {
  const { user } = useAuth();
  const [form, setForm] = useState({ name: "", phone: "", address: "" });
  const [msg, setMsg] = useState("");
  const [pw, setPw] = useState("");
  const [pwMsg, setPwMsg] = useState("");

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("name, phone, address")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setForm(data);
        else setForm((f) => ({ ...f, name: (user.user_metadata?.name as string) ?? "" }));
      });
  }, [user]);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    const { error } = await supabase.from("profiles").upsert({ user_id: user!.id, ...form, updated_at: new Date().toISOString() });
    setMsg(error ? "Could not save. Please try again." : "Saved ✓");
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setPwMsg("");
    const { error } = await supabase.auth.updateUser({ password: pw });
    setPwMsg(error ? error.message : "Password updated ✓");
    if (!error) setPw("");
  }

  return (
    <div>
      <h1>My account</h1>
      <p className="muted">Signed in as {user?.email}</p>
      <p className="row">
        <Link className="btn" to="/orders">
          My orders
        </Link>
        <Link className="btn secondary" to="/custom-order">
          My custom requests
        </Link>
        <button className="secondary" onClick={() => supabase.auth.signOut()}>
          Log out
        </button>
      </p>

      <h2>Saved details</h2>
      <p className="muted">Used to pre-fill checkout and custom requests.</p>
      <form onSubmit={save} className="form">
        <input placeholder="Full name" maxLength={100} value={form.name} onChange={set("name")} />
        <input type="tel" placeholder="Phone / WhatsApp" maxLength={20} value={form.phone} onChange={set("phone")} />
        <textarea placeholder="Delivery address with PIN code" maxLength={500} value={form.address} onChange={set("address")} />
        <button>Save details</button>
        {msg && <p>{msg}</p>}
      </form>

      <h2>Change password</h2>
      <form onSubmit={changePassword} className="form">
        <input required type="password" minLength={8} placeholder="New password (at least 8 characters)" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <button className="secondary">Update password</button>
        {pwMsg && <p>{pwMsg}</p>}
      </form>
    </div>
  );
}
