import { Outlet } from "react-router";

import Topnavbar from "./Topnavbar";
import Navbar from "./Navbar";
import Footer from "./Footer";
import NavbarCategory from "./NavbarCategory";

export default function Layout() {
  return (
    <>
      <header>
        <Topnavbar />
        <Navbar />
        <NavbarCategory/>
      </header>

      <Outlet />

      <Footer />
    </>
  );
}