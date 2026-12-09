import { useEffect, useState, type FormEvent } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { supabase } from "../lib/supabase";

type State = "loading" | "out" | "denied" | "ok";

export default function AdminLayout() {
  const [state, setState] = useState<State>("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [detail, setDetail] = useState("");

  async function check() {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return setState("out");
    const { data: row, error } = await supabase.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    if (error) setDetail(`${error.code ?? ""} ${error.message}`);
    else if (!row) setDetail(`No admin row for user ${user.id}`);
    setState(row ? "ok" : "denied");
  }

  useEffect(() => {
    check();
    // Defer: calling supabase inside this callback can deadlock the auth lock.
    const { data } = supabase.auth.onAuthStateChange(() => {
      setTimeout(check, 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function login(e: FormEvent) {
    e.preventDefault();
    setError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError("Invalid credentials");
  }

  if (state === "loading") return <p>Loading…</p>;

  if (state === "out")
    return (
      <form onSubmit={login} className="form">
        <h1>Admin login</h1>
        <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" required placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="error">{error}</p>}
        <button>Sign in</button>
      </form>
    );

  if (state === "denied")
    return (
      <div>
        <p className="error">This account is not an admin.</p>
        {detail && <p className="muted">{detail}</p>}
        <button onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    );

  return (
    <div>
      <nav className="subnav no-print">
        <NavLink to="/admin" end>
          Dashboard
        </NavLink>
        <NavLink to="/admin/orders">Orders</NavLink>
        <NavLink to="/admin/requests">Requests</NavLink>
        <NavLink to="/admin/products">Products</NavLink>
        <NavLink to="/admin/settings">Settings</NavLink>
        <button className="link" onClick={() => supabase.auth.signOut()}>
          Sign out
        </button>
      </nav>
      <Outlet />
    </div>
  );
}
