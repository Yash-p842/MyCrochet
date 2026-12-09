import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type CartLine = { productId: string; name: string; price: number; quantity: number; customization: string };

type CartCtx = {
  lines: CartLine[];
  add: (line: Omit<CartLine, "quantity">, qty?: number) => void;
  setQty: (index: number, qty: number) => void;
  remove: (index: number) => void;
  clear: () => void;
  total: number;
};

const Ctx = createContext<CartCtx | null>(null);
const KEY = "cart-v1";

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? "[]");
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(lines));
  }, [lines]);

  const value: CartCtx = {
    lines,
    add: (l, qty = 1) =>
      setLines((prev) => {
        const i = prev.findIndex((p) => p.productId === l.productId && p.customization === l.customization);
        if (i >= 0) return prev.map((p, j) => (j === i ? { ...p, quantity: p.quantity + qty } : p));
        return [...prev, { ...l, quantity: qty }];
      }),
    setQty: (i, q) => setLines((prev) => prev.map((p, j) => (j === i ? { ...p, quantity: Math.max(1, q) } : p))),
    remove: (i) => setLines((prev) => prev.filter((_, j) => j !== i)),
    clear: () => setLines([]),
    total: lines.reduce((s, l) => s + l.price * l.quantity, 0),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}
