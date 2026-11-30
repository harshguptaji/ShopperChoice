import React from 'react'
import Topnavbar from '../components/Topnavbar'
import Navbar from '../components/Navbar'
import NavbarCategory from '../components/NavbarCategory'
import Footer from '../components/Footer'
import ProductFilter from '../components/ProductFilter'

const AllProducts = () => {
  return (
    <div>
        <Topnavbar/>
        <Navbar/>
        <NavbarCategory/>
        <ProductFilter/>
        <Footer/>
    </div>
  )
}

export default AllProducts