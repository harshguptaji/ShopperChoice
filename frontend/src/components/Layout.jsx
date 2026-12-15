import { Outlet } from "react-router";

import Topnavbar from "./Topnavbar";
import Navbar from "./Navbar";
import NavbarCategory from "./NavbarCategory";
import Footer from "./Footer";

function Layout() {
  return (
    <>
      {/* Common website navigation */}
      <Topnavbar />
      <Navbar />
      <NavbarCategory />

      {/* Current page content */}
      <Outlet />

      {/* Common website footer */}
      <Footer />
    </>
  );
}

export default Layout;