import { useEffect } from "react";
import { Route, Routes, Navigate } from "react-router";
import { useDispatch } from "react-redux";
import './App.css'
import Home from './pages/Home';
import SingleProduct from './pages/SingleProduct'
import AllProducts from './pages/AllProducts';
import Layout from "./components/Layout";
import WishlistPage from "./pages/WishlistPage";
import AboutPage from "./pages/AboutPage";
import Checkout from "./components/Checkout";
import CartPage from "./pages/CartPage";
import CustomerDashboard from "./pages/CustomerDashboard";

import {getCurrentUser} from "./features/auth/authSlice";

function App() {

const dispatch = useDispatch();

useEffect(() => { dispatch(getCurrentUser()) }, [dispatch]);

  return (
    <>

      <Routes>
        <Route element={<Layout/>} />
        <Route index element={<Home/>} />
        <Route path="/products" element={<AllProducts />} />
        <Route path="/wishlist" element={<WishlistPage/>} />
        <Route path="/products/:slug" element={<SingleProduct/>} />
        <Route path="/about" element={<AboutPage/>} />
        <Route path="/cart" element={<CartPage/>}/>
        <Route path="/checkout" element={<Checkout/>}/>
        <Route path="/profile" element={<CustomerDashboard />} />
        <Route path="*" element={<Navigate to="/customer/dashboard" replace />} />
      </Routes>
      {/* <AllProducts/> */}
    </>
  )
}

export default App
