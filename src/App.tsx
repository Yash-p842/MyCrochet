import { useState } from "react";
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { CartProvider, useCart } from "./lib/cart";
import { AuthProvider, RequireAuth, useAuth } from "./lib/auth";
import { SHOP_NAME } from "./lib/supabase";
import Home from "./pages/Home";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import OrderPlaced from "./pages/OrderPlaced";
import Orders from "./pages/Orders";
import Login from "./pages/Login";
import Account from "./pages/Account";
import InfoPage from "./pages/InfoPage";
import AdminLayout from "./admin/AdminLayout";
import AdminDashboard from "./admin/AdminDashboard";
import AdminOrders from "./admin/AdminOrders";
import PackingSlip from "./admin/PackingSlip";
import AdminProducts from "./admin/AdminProducts";
import AdminSettings from "./admin/AdminSettings";
import AdminRequests from "./admin/AdminRequests";
import CustomRequest from "./pages/CustomRequest";

function Header() {
  const { lines } = useCart();
  const { user, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  const count = lines.reduce((s, l) => s + l.quantity, 0);

  return (
    <header className="site-header">
      <Link to="/" className="brand">
        <img src="/logo.svg" alt="" width={34} height={34} />
        <span>{SHOP_NAME}</span>
      </Link>
      <button className="menu-btn" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        ☰
      </button>
      <nav className={open ? "open" : ""}>
        <NavLink to="/" end>
          Shop
        </NavLink>
        <NavLink to="/custom-order">Custom order</NavLink>
        <NavLink to="/about">About</NavLink>
        <NavLink to="/faq">FAQ</NavLink>
        <NavLink to="/contact">Contact</NavLink>
        {user ? (
          <>
            {isAdmin && <NavLink to="/admin">Admin</NavLink>}
            <NavLink to="/orders">My orders</NavLink>
            <NavLink to="/account">Account</NavLink>
          </>
        ) : (
          <NavLink to="/login">Log in</NavLink>
        )}
        <NavLink to="/cart" className="cart-link">
          Cart{count > 0 && <span className="count">{count}</span>}
        </NavLink>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div>
        <strong>{SHOP_NAME}</strong>
        <p className="muted">Handmade with love.</p>
      </div>
      <div className="footer-links">
        <Link to="/shipping-policy">Shipping</Link>
        <Link to="/return-policy">Returns</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/contact">Contact</Link>
      </div>
    </footer>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
      <CartProvider>
        <ScrollToTop />
        <Header />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/product/:id" element={<ProductDetail />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/order-placed/:orderNo" element={<RequireAuth><OrderPlaced /></RequireAuth>} />
            <Route path="/orders" element={<RequireAuth><Orders /></RequireAuth>} />
            <Route path="/track" element={<Navigate to="/orders" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
            <Route path="/custom-order" element={<RequireAuth><CustomRequest /></RequireAuth>} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="orders/:id/print" element={<PackingSlip />} />
              <Route path="requests" element={<AdminRequests />} />
              <Route path="products" element={<AdminProducts />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
            <Route path=":slug" element={<InfoPage />} />
          </Routes>
        </main>
        <Footer />
      </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
