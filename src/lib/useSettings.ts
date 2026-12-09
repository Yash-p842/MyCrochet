import { useEffect, useState } from "react";
import { supabase, type Settings } from "./supabase";

export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => {
    supabase
      .from("settings")
      .select("shipping_flat, free_shipping_above")
      .maybeSingle()
      .then(({ data }) => setSettings(data as Settings | null));
  }, []);
  return settings;
}
