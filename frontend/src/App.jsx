import { useEffect, useLayoutEffect } from "react";
import { Route, Routes, Navigate, useLocation } from "react-router";
import { useDispatch } from "react-redux";

import "./App.css";

// =========================================
// CUSTOMER WEBSITE PAGES
// =========================================

import Home from "./pages/Home";
import SingleProduct from "./pages/SingleProduct";
import AllProducts from "./pages/AllProducts";
import WishlistPage from "./pages/WishlistPage";
import AboutPage from "./pages/AboutPage";
import CartPage from "./pages/CartPage";
import CustomerDashboard from "./pages/CustomerDashboard";
import ForgotPassword from "./pages/ForgotPassword";

// =========================================
// CUSTOMER COMPONENTS
// =========================================

import Layout from "./components/Layout";
import Checkout from "./components/Checkout";

// =========================================
// CUSTOMER AUTHENTICATION
// =========================================

import { getCurrentUser } from "./features/auth/authSlice";

// =========================================
// ADMIN WORKSPACE
// =========================================

import AdminRoutes from "./admin/AdminRoutes";

function App() {
  const dispatch = useDispatch();
  const { pathname } = useLocation();

  // Start each route at the top, keeping scroll for query-only changes.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  // Fetch existing customer authentication

  useEffect(() => {
    dispatch(getCurrentUser());
  }, [dispatch]);

  return (
    <Routes>
      {/* =========================================
          CUSTOMER WEBSITE ROUTES
          Includes Navbar and Footer
      ========================================== */}

      <Route element={<Layout />}>
        <Route index element={<Home />} />

        <Route
          path="/products"
          element={<AllProducts />}
        />

        <Route
          path="/products/:slug"
          element={<SingleProduct />}
        />

        <Route
          path="/wishlist"
          element={<WishlistPage />}
        />

        <Route
          path="/about"
          element={<AboutPage />}
        />

        <Route
          path="/cart"
          element={<CartPage />}
        />

        <Route
          path="/checkout"
          element={<Checkout />}
        />

        {/* =========================================
            CUSTOMER FORGOT PASSWORD
        ========================================== */}

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        {/* =========================================
            CUSTOMER DASHBOARD
        ========================================== */}

        <Route
          path="/profile/*"
          element={<CustomerDashboard />}
        />
      </Route>

      {/* =========================================
          ADMIN WORKSPACE ROUTES
          Separate login, sidebar and header
          No customer Navbar or Footer
      ========================================== */}

      <Route
        path="/admin/*"
        element={<AdminRoutes />}
      />

      {/* =========================================
          INVALID URL REDIRECTION
      ========================================== */}

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
    </Routes>
  );
}

export default App;