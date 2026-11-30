import React from 'react'
import Navbar from '../components/Navbar'
import Carousel from '../components/Carousel'
import Announcement from '../components/Announcement'
import Topnavbar from '../components/Topnavbar'
import Categorycarousel from '../components/Categorycarousel'
import Brandcarousel from '../components/Brandcarousel'
import Productgrid from '../components/Productgrid'
import Pointercarousel from '../components/Pointercarousel'
import NavbarCategory from '../components/NavbarCategory'
import Newsletter from '../components/Newsletter'
import Feature from '../components/Feature'
import Footer from '../components/Footer'

// import Navigation from '../components/Navigation'

const Home = () => {
  return (
    <>
      <Topnavbar/>
      <Navbar/>
      <NavbarCategory/>
      <Carousel/>
      <Announcement/>
      <Categorycarousel/>
      <Pointercarousel/>
      <Productgrid/>
      <Brandcarousel/>
      <Feature/>
      <Newsletter/>
      <Footer/>
    </>
  )
}

export default Home