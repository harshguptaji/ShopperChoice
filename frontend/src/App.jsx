import { useEffect } from "react";
import { Route, Routes, Navigate } from "react-router";
import { useDispatch } from "react-redux";

import "./App.css";

// Customer website pages
import Home from "./pages/Home";
import SingleProduct from "./pages/SingleProduct";
import AllProducts from "./pages/AllProducts";
import WishlistPage from "./pages/WishlistPage";
import AboutPage from "./pages/AboutPage";
import CartPage from "./pages/CartPage";
import CustomerDashboard from "./pages/CustomerDashboard";

// Customer components
import Layout from "./components/Layout";
import Checkout from "./components/Checkout";

// Customer authentication
import { getCurrentUser } from "./features/auth/authSlice";

// Admin workspace
import AdminRoutes from "./admin/AdminRoutes";

function App() {
  const dispatch = useDispatch();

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

        {/* Customer dashboard nested routes */}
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