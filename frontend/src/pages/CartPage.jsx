import React from 'react'
import Topnavbar from '../components/Topnavbar'
import Navbar from '../components/Navbar'
import NavbarCategory from '../components/NavbarCategory'
import Cart from '../components/Cart'
import Footer from '../components/Footer'

const CartPage = () => {
  return (
    <>
        <Topnavbar/>
        <Navbar/>
        <NavbarCategory/>
        <Cart/>
        <Footer/>
    </>
  )
}

export default CartPage