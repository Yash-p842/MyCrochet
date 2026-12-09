import { useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";

type Mode = "login" | "signup" | "forgot";

export default function Login() {
  const { user, loading, isAdmin } = useAuth();
  const fromState = (useLocation().state as { from?: string } | null)?.from;
  const from = fromState ?? (isAdmin ? "/admin" : "/account");
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  if (!loading && user) return <Navigate to={from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInfo("");
    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message === "Email not confirmed" ? "Please confirm your email first — check your inbox." : "Wrong email or password.");
      // Navigation happens above once the auth + admin check finish.
    } else if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name } } });
      if (error) setError(error.message);
      else if (!data.session) setInfo("Account created. Check your email for a confirmation link, then log in.");
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/account` });
      if (error) setError(error.message);
      else setInfo("If that email has an account, a reset link is on its way.");
    }
    setBusy(false);
  }

  const title = mode === "login" ? "Log in" : mode === "signup" ? "Create your account" : "Reset password";

  return (
    <div>
      <h1>{title}</h1>
      <p className="muted">{mode === "forgot" ? "We'll email you a link to set a new password." : "An account lets you place orders, send custom requests and track them."}</p>
      <form onSubmit={submit} className="form">
        {mode === "signup" && <input required placeholder="Your name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />}
        <input required type="email" placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        {mode !== "forgot" && (
          <input
            required
            type="password"
            minLength={mode === "signup" ? 8 : undefined}
            placeholder={mode === "signup" ? "Password (at least 8 characters)" : "Password"}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
        {error && <p className="error">{error}</p>}
        {info && <p>{info}</p>}
        <button disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : mode === "signup" ? "Sign up" : "Send reset link"}</button>
      </form>
      <p>
        {mode === "login" ? (
          <>
            New here?{" "}
            <button className="link" onClick={() => setMode("signup")}>
              Create an account
            </button>{" "}
            ·{" "}
            <button className="link" onClick={() => setMode("forgot")}>
              Forgot password?
            </button>
          </>
        ) : (
          <button className="link" onClick={() => setMode("login")}>
            Back to log in
          </button>
        )}
      </p>
    </div>
  );
}
