import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase, type Category, type Settings } from "../lib/supabase";

export default function AdminSettings() {
  const [s, setS] = useState({ shipping_flat: "60", free_shipping_above: "" });
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCat, setNewCat] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [st, c] = await Promise.all([
      supabase.from("settings").select("*").maybeSingle(),
      supabase.from("categories").select("*").order("sort_order").order("name"),
    ]);
    if (st.data) {
      const d = st.data as Settings;
      setS({
        shipping_flat: String(d.shipping_flat),
        free_shipping_above: d.free_shipping_above === null ? "" : String(d.free_shipping_above),
      });
    }
    setCategories((c.data as Category[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setError("");
    const { error } = await supabase
      .from("settings")
      .update({
        shipping_flat: Number(s.shipping_flat),
        free_shipping_above: s.free_shipping_above === "" ? null : Number(s.free_shipping_above),
      })
      .eq("id", true);
    if (error) setError(error.message);
    else setMsg("Saved. New orders will use these values.");
  }

  async function addCategory(e: FormEvent) {
    e.preventDefault();
    if (!newCat.trim()) return;
    const { error } = await supabase.from("categories").insert({ name: newCat.trim() });
    if (error) setError(error.message);
    else {
      setNewCat("");
      load();
    }
  }

  async function removeCategory(c: Category) {
    if (!confirm(`Delete category "${c.name}"? Products in it become uncategorised.`)) return;
    const { error } = await supabase.from("categories").delete().eq("id", c.id);
    if (error) setError(error.message);
    else load();
  }

  return (
    <div>
      <h1>Settings</h1>
      {error && <p className="error">{error}</p>}

      <h2>Shipping</h2>
      <form onSubmit={saveSettings} className="form">
        <label>
          Flat shipping charge (₹)
          <input type="number" min={0} step="1" required value={s.shipping_flat} onChange={(e) => setS({ ...s, shipping_flat: e.target.value })} />
        </label>
        <label>
          Free shipping on items total above (₹) — leave empty for never
          <input type="number" min={0} step="1" value={s.free_shipping_above} onChange={(e) => setS({ ...s, free_shipping_above: e.target.value })} />
        </label>
        <button>Save settings</button>
        {msg && <p className="muted">{msg}</p>}
        <p className="muted">You can still change the shipping charge on any single order from the Orders page.</p>
      </form>

      <h2>Categories</h2>
      <form onSubmit={addCategory} className="row">
        <input placeholder="New category (e.g. Amigurumi)" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
        <button>Add</button>
      </form>
      {categories.map((c) => (
        <div className="card row between" key={c.id}>
          <span>{c.name}</span>
          <button className="danger" onClick={() => removeCategory(c)}>
            Delete
          </button>
        </div>
      ))}
    </div>
  );
}
