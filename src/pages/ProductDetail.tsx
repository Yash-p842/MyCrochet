import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase, inr, type Product } from "../lib/supabase";
import { useCart } from "../lib/cart";

export default function ProductDetail() {
  const { id } = useParams();
  const cart = useCart();
  const [product, setProduct] = useState<Product | null | undefined>(undefined);
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    supabase
      .from("products")
      .select("*")
      .eq("id", id)
      .eq("active", true)
      .maybeSingle()
      .then(({ data }) => {
        const p = data as (Product & { image_url?: string | null }) | null;
        setProduct(p ? { ...p, images: p.images ?? (p.image_url ? [p.image_url] : []) } : null);
      });
  }, [id]);

  if (product === undefined) return <p>Loading…</p>;
  if (product === null)
    return (
      <p>
        Product not found. <Link to="/">Back to shop</Link>
      </p>
    );

  const soldOut = product.stock !== null && product.stock <= 0;
  const maxQty = product.stock ?? 20;

  return (
    <div>
      <p>
        <Link to="/">← All products</Link>
      </p>
      <div className="detail">
        <div className="gallery">
          <div className="main-img">{product.images[active] ? <img src={product.images[active]} alt={product.name} /> : <div className="noimg">🧶</div>}</div>
          {product.images.length > 1 && (
            <div className="thumbs">
              {product.images.map((src, i) => (
                <button key={src} className={i === active ? "thumb-btn active" : "thumb-btn"} onClick={() => setActive(i)} aria-label={`Photo ${i + 1}`}>
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="info">
          <h1>{product.name}</h1>
          <p className="price big">{inr(product.price)}</p>
          <p className="muted">{soldOut ? "Currently unavailable" : product.stock === null ? "Available" : `${product.stock} in stock`}</p>
          <p className="desc">{product.description}</p>

          <label className="qty">
            Quantity
            <input type="number" min={1} max={maxQty} value={qty} onChange={(e) => setQty(Math.min(maxQty, Math.max(1, Number(e.target.value) || 1)))} style={{ width: 90 }} />
          </label>

          <button
            disabled={soldOut}
            onClick={() => {
              cart.add({ productId: product.id, name: product.name, price: product.price, customization: "" }, qty);
              setAdded(true);
              setTimeout(() => setAdded(false), 1500);
            }}
          >
            {added ? "Added to cart ✓" : "Add to cart"}
          </button>
          {added && (
            <p>
              <Link to="/cart">View cart →</Link>
            </p>
          )}
          <p className="muted" style={{ marginTop: 18 }}>
            Want something different? <Link to="/custom-order">Request a custom piece</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
