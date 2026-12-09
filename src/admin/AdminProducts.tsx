import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase, inr, type Category, type Product } from "../lib/supabase";

const empty = { name: "", description: "", price: "", stock: "", lead_time_days: "7", category_id: "", images: [] as string[] };

export default function AdminProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    const [p, c] = await Promise.all([
      supabase.from("products").select("*").order("created_at", { ascending: false }),
      supabase.from("categories").select("*").order("sort_order").order("name"),
    ]);
    if (p.error) setError(p.error.message);
    else setProducts(p.data as Product[]);
    setCategories((c.data as Category[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function upload(files: FileList) {
    setUploading(true);
    setError("");
    const urls: string[] = [];
    for (const file of Array.from(files)) {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("product-images").upload(path, file, { contentType: file.type });
      if (error) {
        setError(error.message);
        break;
      }
      urls.push(supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl);
    }
    setUploading(false);
    setForm((f) => ({ ...f, images: [...f.images, ...urls] }));
  }

  const removeImage = (url: string) => setForm((f) => ({ ...f, images: f.images.filter((i) => i !== url) }));
  const makeCover = (url: string) => setForm((f) => ({ ...f, images: [url, ...f.images.filter((i) => i !== url)] }));

  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    const row = {
      name: form.name.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      stock: form.stock === "" ? null : Number(form.stock),
      lead_time_days: Number(form.lead_time_days) || 0,
      category_id: form.category_id || null,
      images: form.images,
      image_url: form.images[0] ?? null,
    };
    const { error } = editing ? await supabase.from("products").update(row).eq("id", editing) : await supabase.from("products").insert(row);
    if (error) return setError(error.message);
    setForm(empty);
    setEditing(null);
    load();
  }

  async function toggle(p: Product) {
    await supabase.from("products").update({ active: !p.active }).eq("id", p.id);
    load();
  }

  async function remove(p: Product) {
    if (!confirm(`Delete "${p.name}"? Past orders keep their item names. Use Hide if you only want to pause it.`)) return;
    const { error } = await supabase.from("products").delete().eq("id", p.id);
    if (error) setError(error.message);
    else load();
  }

  function edit(p: Product) {
    setEditing(p.id);
    setForm({
      name: p.name,
      description: p.description,
      price: String(p.price),
      stock: p.stock === null ? "" : String(p.stock),
      lead_time_days: String(p.lead_time_days),
      category_id: p.category_id ?? "",
      images: p.images ?? [],
    });
    window.scrollTo(0, 0);
  }

  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <h1>{editing ? "Edit product" : "Add product"}</h1>
      <form onSubmit={save} className="form">
        <input required placeholder="Name" value={form.name} onChange={set("name")} />
        <textarea placeholder="Description" value={form.description} onChange={set("description")} />
        <input required type="number" min={0} step="0.01" placeholder="Price (₹)" value={form.price} onChange={set("price")} />
        <select value={form.category_id} onChange={set("category_id")}>
          <option value="">No category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input type="number" min={0} placeholder="Stock (leave empty = unlimited)" value={form.stock} onChange={set("stock")} />
        <label>
          Photos (first is the cover)
          <input type="file" accept="image/*" multiple onChange={(e) => e.target.files && upload(e.target.files)} />
        </label>
        {uploading && <p className="muted">Uploading…</p>}
        <div className="row">
          {form.images.map((url, i) => (
            <div key={url} className="img-edit">
              <img src={url} alt="" />
              <div className="row">
                {i > 0 && (
                  <button type="button" className="link" onClick={() => makeCover(url)}>
                    Cover
                  </button>
                )}
                <button type="button" className="link" onClick={() => removeImage(url)}>
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button disabled={uploading}>{editing ? "Save changes" : "Add product"}</button>
          {editing && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setEditing(null);
                setForm(empty);
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <h2>Products</h2>
      {products.map((p) => (
        <div className="card row" key={p.id}>
          {p.images?.[0] && <img src={p.images[0]} alt="" style={{ width: 60, height: 60, objectFit: "cover", borderRadius: 8 }} />}
          <div style={{ flex: 1, minWidth: 160 }}>
            <strong>{p.name}</strong> · {inr(p.price)} · {p.stock === null ? "unlimited" : `stock ${p.stock}`} {!p.active && <em>(hidden)</em>}
          </div>
          <button className="secondary" onClick={() => edit(p)}>
            Edit
          </button>
          <button className="secondary" onClick={() => toggle(p)}>
            {p.active ? "Hide" : "Show"}
          </button>
          <button className="danger" onClick={() => remove(p)}>
            Delete
          </button>
        </div>
      ))}
    </div>
  );
}
