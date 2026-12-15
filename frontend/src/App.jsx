import { useEffect } from "react";
import { Route, Routes, Navigate } from "react-router";
import { useDispatch } from "react-redux";

import "./App.css";

// Pages
import Home from "./pages/Home";
import SingleProduct from "./pages/SingleProduct";
import AllProducts from "./pages/AllProducts";
import WishlistPage from "./pages/WishlistPage";
import AboutPage from "./pages/AboutPage";
import CartPage from "./pages/CartPage";
import CustomerDashboard from "./pages/CustomerDashboard";

// Components
import Layout from "./components/Layout";
import Checkout from "./components/Checkout";

// Authentication
import { getCurrentUser } from "./features/auth/authSlice";

function App() {
  const dispatch = useDispatch();

  // Fetch authenticated user on application initialization
  useEffect(() => {
    dispatch(getCurrentUser());
  }, [dispatch]);

  return (
    <Routes>

      {/* Main website layout */}
      <Route element={<Layout />}>

        {/* Home */}
        <Route index element={<Home />} />

        {/* Product routes */}
        <Route path="/products" element={<AllProducts />} />

        <Route
          path="/products/:slug"
          element={<SingleProduct />}
        />

        {/* General pages */}
        <Route path="/about" element={<AboutPage />} />

        {/* Shopping routes */}
        <Route path="/wishlist" element={<WishlistPage />} />

        <Route path="/cart" element={<CartPage />} />

        <Route path="/checkout" element={<Checkout />} />

        {/* Customer Dashboard with nested routes */}
        <Route
          path="/profile/*"
          element={<CustomerDashboard />}
        />

      </Route>

      {/* Fallback for invalid URLs */}
      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />

    </Routes>
  );
}

export default App;