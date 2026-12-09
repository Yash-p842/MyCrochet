import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

type AuthState = { user: User | null; loading: boolean; isAdmin: boolean };

const Ctx = createContext<AuthState>({ user: null, loading: true, isAdmin: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<{ user: User | null; loading: boolean }>({ user: null, loading: true });
  const [adminId, setAdminId] = useState<string | null>(null);
  const [checkedId, setCheckedId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setAuth({ user: data.session?.user ?? null, loading: false }));
    // Only set state in this callback; calling supabase here can deadlock the auth lock.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuth({ user: session?.user ?? null, loading: false });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = auth.user?.id ?? null;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase
      .from("admins")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        setAdminId(data ? userId : null);
        setCheckedId(userId);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Stay "loading" until the admin check for the current user has finished.
  const loading = auth.loading || (userId !== null && checkedId !== userId);
  const isAdmin = userId !== null && adminId === userId;

  return <Ctx.Provider value={{ user: auth.user, loading, isAdmin }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p>Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}
