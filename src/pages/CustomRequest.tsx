import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase, inr, WHATSAPP } from "../lib/supabase";
import { useAuth } from "../lib/auth";

type MyRequest = {
  id: string;
  ref_no: string;
  status: string;
  description: string;
  quoted_price: number | null;
  quoted_days: number | null;
  admin_reply: string | null;
  created_at: string;
};

const STATUS_TEXT: Record<string, string> = {
  new: "Received — I'll get back to you soon",
  quoted: "Quote ready",
  accepted: "Accepted — in the works",
  declined: "Sorry, can't make this one",
  completed: "Completed",
};

const empty = { name: "", phone: "", description: "", reference_link: "", budget: "" };

export default function CustomRequest() {
  const { user } = useAuth();
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ref, setRef] = useState("");
  const [mine, setMine] = useState<MyRequest[] | null>(null);

  const load = useCallback(() => {
    supabase
      .from("custom_requests")
      .select("id, ref_no, status, description, quoted_price, quoted_days, admin_reply, created_at")
      .order("created_at", { ascending: false })
      .then(({ data }) => setMine((data as MyRequest[]) ?? []));
  }, []);

  useEffect(() => {
    load();
    if (!user) return;
    supabase
      .from("profiles")
      .select("name, phone")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => setForm((f) => ({ ...f, name: data?.name || f.name, phone: data?.phone || f.phone })));
  }, [load, user]);

  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { data, error } = await supabase.rpc("submit_custom_request", {
      p_name: form.name,
      p_phone: form.phone,
      p_email: user?.email ?? "",
      p_description: form.description,
      p_reference_link: form.reference_link,
      p_budget: form.budget,
    });
    setBusy(false);
    if (error) return setError("Could not send your request. Please check the details and try again.");
    setRef(data as string);
    setForm((f) => ({ ...f, description: "", reference_link: "", budget: "" }));
    load();
  }

  const waLink = (text: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;

  return (
    <div className="prose">
      <h1>Request a custom piece</h1>
      <p>
        Have something specific in mind? Tell me what you'd like. I'll review it and reply with whether I can make it, the price and how many days it will take. There's no
        obligation until you accept the quote.
      </p>

      {ref ? (
        <div className="card">
          <h3>Request sent ✓</h3>
          <p>
            Your reference number is <strong>{ref}</strong>. My reply will appear under "My requests" below.
          </p>
          {WHATSAPP && (
            <a className="btn" href={waLink(`Hi! I just sent a custom request, reference ${ref}.`)} target="_blank" rel="noreferrer">
              Message me on WhatsApp
            </a>
          )}{" "}
          <button className="secondary" onClick={() => setRef("")}>
            Send another
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="form">
          <input required placeholder="Your name" maxLength={100} value={form.name} onChange={set("name")} />
          <input required type="tel" placeholder="Phone / WhatsApp number" maxLength={20} value={form.phone} onChange={set("phone")} />
          <textarea
            required
            minLength={10}
            maxLength={2000}
            placeholder="What would you like? Item, colours, size, who it's for, when you need it…"
            value={form.description}
            onChange={set("description")}
            style={{ minHeight: 140 }}
          />
          <input type="url" placeholder="Reference photo link (optional — Instagram, Google Drive, etc.)" maxLength={500} value={form.reference_link} onChange={set("reference_link")} />
          <input placeholder="Your budget (optional)" maxLength={50} value={form.budget} onChange={set("budget")} />
          {error && <p className="error">{error}</p>}
          <button disabled={busy}>{busy ? "Sending…" : "Send request"}</button>
        </form>
      )}

      <h2>My requests</h2>
      {mine === null && <p>Loading…</p>}
      {mine?.length === 0 && <p className="muted">You haven't sent any requests yet.</p>}
      {mine?.map((r) => (
        <div key={r.id} className="card summary" style={{ marginTop: 12 }}>
          <p>
            <strong>{r.ref_no}</strong> · {new Date(r.created_at).toLocaleDateString("en-IN")}
          </p>
          <p>
            Status: <span className={`pill req-${r.status}`}>{STATUS_TEXT[r.status] ?? r.status}</span>
          </p>
          <p className="muted">Your request: {r.description}</p>
          {r.quoted_price !== null && (
            <p>
              Price: <strong>{inr(r.quoted_price)}</strong>
              {r.quoted_days !== null && <> · Ready in about <strong>{r.quoted_days} days</strong></>}
            </p>
          )}
          {r.admin_reply && <p>Message from me: {r.admin_reply}</p>}
          {r.status === "quoted" && WHATSAPP && (
            <a className="btn" href={waLink(`Hi! I'd like to go ahead with custom request ${r.ref_no}.`)} target="_blank" rel="noreferrer">
              Accept on WhatsApp
            </a>
          )}
        </div>
      ))}
      <p className="muted">
        Looking for something ready to ship? <Link to="/">Browse the shop</Link>.
      </p>
    </div>
  );
}
