import { useEffect, useLayoutEffect } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { Link, useLocation, useMatch, useNavigate } from "react-router";
import {
  selectCustomerProductQuery,
  setCustomerProductFilters,
} from "../features/products/customerProductSlice";
import { cartOwner, guestKey, syncCart } from "../features/cart/cartSlice";
import logo from "../assets/logo.png";
import { Search, User, Heart, ShoppingCart } from "lucide-react";
import "../styling/Navbar.css";

function productUrl(term, currentSearch = "") {
  const params = new URLSearchParams(currentSearch);
  if (term) params.set("search", term);
  else params.delete("search");
  params.delete("page");
  const query = params.toString();
  return query ? "/products?" + query : "/products";
}

function NavbarSearch({ onProducts }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const store = useStore();
  const { search, key, state } = useLocation();
  const term = onProducts
    ? (new URLSearchParams(search).get("search") || "").trim().slice(0, 100)
    : "";

  // Restore a shared link or browser history entry before the listing fetches.
  useLayoutEffect(() => {
    if (!onProducts) return;
    const read = () =>
      selectCustomerProductQuery(store.getState()).search || "";
    if (state?.catalogueSearch) {
      // A global search starts across all categories. This action resets page to 1.
      dispatch(
        setCustomerProductFilters({
          search: term,
          category: [],
          categoryId: [],
          brand: [],
          brandId: [],
          minPrice: null,
          maxPrice: null,
          minRating: null,
          inStock: null,
          featured: null,
          attributes: {},
          sort: "latest",
        }),
      );
    } else if (read() !== term) {
      dispatch(setCustomerProductFilters({ search: term }));
    }

    // The existing listing search, remove chip and Clear filters update Redux.
    // Only mirror changes to the search text, never pagination or sorting.
    let last = read();
    return store.subscribe(() => {
      const next = read();
      if (next === last) return;
      last = next;
      navigate(productUrl(next, search), { replace: true });
    });
  }, [dispatch, key, navigate, onProducts, search, state, store, term]);

  // Keep URL synchronization active even when the listing supplies the search field.
  if (onProducts) return null;

  function submit(event) {
    event.preventDefault();
    const value = event.currentTarget.elements.namedItem("search").value.trim();
    const destination = productUrl(value);
    navigate(destination, { state: { catalogueSearch: true } });
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }

  return (
    <form
      key={key}
      className="search-container"
      role="search"
      onSubmit={submit}>
      <input
        className="search-input"
        name="search"
        type="search"
        defaultValue={term}
        maxLength={100}
        placeholder="Search for products..."
        aria-label="Search products"
      />
      <button className="search-button" type="submit" aria-label="Search">
        <Search size={21} />
      </button>
    </form>
  );
}

const Navbar = () => {
  const onProducts = Boolean(useMatch({ path: "/products", end: true }));
  const dispatch = useDispatch();
  const wishlistCount = useSelector((state) => state.wishlist.ids.length);
  const owner = useSelector(cartOwner);
  const cartCount = useSelector((state) =>
    owner && state.cart.owner === owner ? (state.cart.data?.count ?? 0) : 0,
  );

  // Load the current shopper's cart before they visit the cart page.
  useEffect(() => {
    if (!owner) return;
    dispatch(syncCart());

    if (owner !== "guest") return;
    const onStorage = (event) => {
      if (event.key === guestKey || event.key === null) dispatch(syncCart());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [dispatch, owner]);

  return (
    <nav className="navbar-wrapper">
      <div
        className="navbar"
        style={onProducts ? { gridTemplateColumns: "auto 1fr" } : undefined}>
        {/* Logo */}
        <a href="/" className="navbar-logo-link">
          <img className="logo" src={logo} alt="Company logo" />
        </a>

        {/* Search */}
        <NavbarSearch onProducts={onProducts} />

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
            <Link
              to="/wishlist"
              className="icon-with-text"
              aria-label={`Wishlist, ${wishlistCount} saved ${wishlistCount === 1 ? "product" : "products"}`}>
              <span className="navbar-icon icon-with-count">
                <Heart size={25} />
                <span className="icon-count">{wishlistCount}</span>
              </span>
              <span className="icon-label">Wishlist</span>
            </Link>
          </li>

          <li>
            <Link
              to="/cart"
              className="icon-with-text"
              aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}>
              <span className="navbar-icon icon-with-count">
                <ShoppingCart size={25} />
                <span className="icon-count">{cartCount}</span>
              </span>
              <span className="icon-label">Cart</span>
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
};

export default Navbar;
