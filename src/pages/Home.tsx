import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase, inr, SHOP_NAME, type Category, type Product } from "../lib/supabase";

export default function Home() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("new");

  useEffect(() => {
    supabase
      .from("products")
      .select("*")
      .eq("active", true)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) setError("Could not load products. Please try again later.");
        else setProducts(data as Product[]);
      });
    supabase
      .from("categories")
      .select("*")
      .order("sort_order")
      .order("name")
      .then(({ data }) => setCategories((data as Category[]) ?? []));
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (products ?? []).filter(
      (p) =>
        (category === "all" || p.category_id === category) &&
        (!q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)),
    );
    if (sort === "low") list.sort((a, b) => a.price - b.price);
    if (sort === "high") list.sort((a, b) => b.price - a.price);
    return list;
  }, [products, query, category, sort]);

  return (
    <div>
      <section className="hero">
        <h1>{SHOP_NAME}</h1>
        <p>Handmade crochet, stitched with love — made just for you.</p>
        <p style={{ marginTop: 12 }}>
          <Link className="btn" to="/custom-order">
            Request a custom piece
          </Link>
        </p>
      </section>

      <div className="toolbar">
        <input type="search" placeholder="Search products…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="new">Newest</option>
          <option value="low">Price: low to high</option>
          <option value="high">Price: high to low</option>
        </select>
      </div>

      {categories.length > 0 && (
        <div className="chips">
          <button className={category === "all" ? "chip active" : "chip"} onClick={() => setCategory("all")}>
            All
          </button>
          {categories.map((c) => (
            <button key={c.id} className={category === c.id ? "chip active" : "chip"} onClick={() => setCategory(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      )}

      {error && <p className="error">{error}</p>}
      {!products && !error && <p>Loading…</p>}
      {products && shown.length === 0 && <p>No products found.</p>}

      <div className="grid">
        {shown.map((p) => {
          const soldOut = p.stock !== null && p.stock <= 0;
          return (
            <Link to={`/product/${p.id}`} className="card product" key={p.id}>
              <div className="thumb">
                {p.images?.[0] ? <img src={p.images[0]} alt={p.name} loading="lazy" /> : <div className="noimg">🧶</div>}
                {soldOut && <span className="badge">Sold out</span>}
              </div>
              <h3>{p.name}</h3>
              <p className="price">{inr(p.price)}</p>
              <p className="muted">{soldOut ? "Currently unavailable" : p.stock === null ? "Available" : `${p.stock} in stock`}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
