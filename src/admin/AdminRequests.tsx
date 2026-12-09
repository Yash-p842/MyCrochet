import { useCallback, useEffect, useState } from "react";
import { supabase, inr, WHATSAPP } from "../lib/supabase";

type Req = {
  id: string;
  ref_no: string;
  name: string;
  phone: string;
  email: string | null;
  description: string;
  reference_link: string | null;
  budget: string | null;
  status: "new" | "quoted" | "accepted" | "declined" | "completed";
  quoted_price: number | null;
  quoted_days: number | null;
  admin_reply: string | null;
  created_at: string;
};

const STATUSES = ["new", "quoted", "accepted", "declined", "completed"] as const;

function RequestCard({ r, onSaved }: { r: Req; onSaved: () => void }) {
  const [price, setPrice] = useState(r.quoted_price === null ? "" : String(r.quoted_price));
  const [days, setDays] = useState(r.quoted_days === null ? "" : String(r.quoted_days));
  const [reply, setReply] = useState(r.admin_reply ?? "");
  const [status, setStatus] = useState<Req["status"]>(r.status);
  const [msg, setMsg] = useState("");

  async function save() {
    const quoted = price !== "";
    const next = quoted && status === "new" ? "quoted" : status;
    const { error } = await supabase
      .from("custom_requests")
      .update({
        quoted_price: quoted ? Number(price) : null,
        quoted_days: days === "" ? null : Number(days),
        admin_reply: reply.trim() || null,
        status: next,
      })
      .eq("id", r.id);
    if (error) return setMsg(error.message);
    setStatus(next);
    setMsg("Saved");
    onSaved();
  }

  async function remove() {
    if (!confirm(`Delete request ${r.ref_no}?`)) return;
    const { error } = await supabase.from("custom_requests").delete().eq("id", r.id);
    if (error) setMsg(error.message);
    else onSaved();
  }

  const digits = r.phone.replace(/\D/g, "");
  const wa = digits.length === 10 ? `91${digits}` : digits;
  const text =
    `Hi ${r.name}, about your custom request ${r.ref_no}: ` +
    (price ? `I can make it for ${inr(Number(price))}${days ? ` in about ${days} days` : ""}. ` : "") +
    (reply ? reply : "");

  return (
    <div className="card">
      <div className="row between">
        <strong>{r.ref_no}</strong>
        <span className="muted">{new Date(r.created_at).toLocaleString("en-IN")}</span>
      </div>
      <p>
        {r.name} · <a href={`tel:${r.phone}`}>{r.phone}</a> {r.email && `· ${r.email}`}
      </p>
      <p className="desc">{r.description}</p>
      {r.budget && <p className="muted">Budget: {r.budget}</p>}
      {r.reference_link && (
        <p>
          <a href={r.reference_link} target="_blank" rel="noreferrer">
            Reference photos
          </a>
        </p>
      )}
      <div className="row">
        <label>
          Status{" "}
          <select value={status} onChange={(e) => setStatus(e.target.value as Req["status"])}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Price ₹ <input type="number" min={0} style={{ width: 100 }} value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
        <label>
          Days <input type="number" min={0} style={{ width: 80 }} value={days} onChange={(e) => setDays(e.target.value)} />
        </label>
      </div>
      <textarea placeholder="Message to customer (shown when they check their request)" value={reply} onChange={(e) => setReply(e.target.value)} style={{ width: "100%" }} />
      <div className="row">
        <button onClick={save}>Save</button>
        <a className="btn secondary" href={`https://wa.me/${wa}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
          Reply on WhatsApp
        </a>
        <button className="danger" onClick={remove}>
          Delete
        </button>
        {msg && <span className="muted">{msg}</span>}
      </div>
    </div>
  );
}

export default function AdminRequests() {
  const [items, setItems] = useState<Req[]>([]);
  const [filter, setFilter] = useState("open");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("custom_requests").select("*").order("created_at", { ascending: false });
    if (error) setError(error.message);
    else setItems(data as Req[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = items.filter((r) => (filter === "all" ? true : filter === "open" ? r.status === "new" || r.status === "quoted" : r.status === filter));

  return (
    <div>
      <div className="row between">
        <h1>Custom requests ({shown.length})</h1>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="open">Needs attention (new + quoted)</option>
          <option value="all">All</option>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {!WHATSAPP && <p className="muted">Tip: set VITE_WHATSAPP_NUMBER so customers can message you from their quote.</p>}
      {error && <p className="error">{error}</p>}
      {shown.map((r) => (
        <RequestCard key={r.id + r.status + r.quoted_price} r={r} onSaved={load} />
      ))}
      {shown.length === 0 && <p className="muted">Nothing here.</p>}
    </div>
  );
}
