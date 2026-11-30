import React from "react";
import logo from "../assets/logo.png";
import { Search, User, Heart, ShoppingCart } from "lucide-react";
import "../styling/Navbar.css";

const Navbar = () => {
  return (
    <nav className="navbar-wrapper">
      <div className="navbar">
        {/* Logo */}
        <a href="/" className="navbar-logo-link">
          <img className="logo" src={logo} alt="Company logo" />
        </a>

        {/* Search */}
        <form
          className="search-container"
          onSubmit={(event) => event.preventDefault()}
        >
          <input
            className="search-input"
            type="search"
            placeholder="Search for products..."
            aria-label="Search products"
          />

          <button
            className="search-button"
            type="submit"
            aria-label="Search"
          >
            <Search size={21} />
          </button>
        </form>

        {/* Navbar Icons */}
        <ul className="navbar-icons">
          <li>
            <a href="/profile" className="icon-with-text">
              <span className="navbar-icon">
                <User size={25} />
              </span>
              <span className="icon-label">Profile</span>
            </a>
          </li>

          <li>
            <a href="/wishlist" className="icon-with-text">
              <span className="navbar-icon icon-with-count">
                <Heart size={25} />
                <span className="icon-count">0</span>
              </span>
              <span className="icon-label">Wishlist</span>
            </a>
          </li>

          <li>
            <a href="/cart" className="icon-with-text">
              <span className="navbar-icon icon-with-count">
                <ShoppingCart size={25} />
                <span className="icon-count">0</span>
              </span>
              <span className="icon-label">Cart</span>
            </a>
          </li>
        </ul>
      </div>
    </nav>
  );
};

export default Navbar;