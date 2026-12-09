import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
);

export const SHOP_NAME = import.meta.env.VITE_SHOP_NAME ?? "Crochet Shop";
export const UPI_ID = import.meta.env.VITE_UPI_ID ?? "";
export const WHATSAPP = import.meta.env.VITE_WHATSAPP_NUMBER ?? "";
export const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL ?? "";
export const INSTAGRAM = import.meta.env.VITE_INSTAGRAM_URL ?? "";

export type Category = { id: string; name: string; sort_order: number };

export type Settings = {
  shipping_flat: number;
  free_shipping_above: number | null;
};

export type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  images: string[];
  category_id: string | null;
  stock: number | null;
  lead_time_days: number;
  active: boolean;
  created_at: string;
};

export type OrderItem = {
  id: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  customization: string | null;
};

export type Order = {
  id: string;
  order_no: string;
  customer_name: string;
  phone: string;
  email: string | null;
  address: string;
  notes: string | null;
  subtotal: number;
  shipping_charge: number;
  total: number;
  payment_status: "pending" | "paid" | "refunded";
  fulfillment_status: "new" | "in_progress" | "shipped" | "delivered" | "cancelled";
  tracking_info: string | null;
  created_at: string;
  order_items?: OrderItem[];
};

export const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);

export const shippingFor = (subtotal: number, s: Settings) =>
  s.free_shipping_above !== null && subtotal >= s.free_shipping_above ? 0 : s.shipping_flat;
