import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import ProductCard from "./Productcard";
import { getCustomerProductsAPI } from "../features/products/customerProductAPI";

import "../styling/Productgrid.css";
import "../styling/CustomerProductView.css";

export default function Productgrid({ onAdd }) {
  // Homepage data is independent of the catalogue's Redux query.
  // Searching/filtering on All Products must not change the homepage.
  const [resource, setResource] = useState({
    status: "loading",
    items: [],
    error: "",
  });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      try {
        // "Popular Products" is ranked by customer rating on the server.
        // Six public products, with the selected SKU and its gallery.
        const response = await getCustomerProductsAPI(
          { page: 1, limit: 6, sort: "rating", inStock: true },
          { signal: controller.signal },
        );

        if (!active || controller.signal.aborted) return;

        if (!Array.isArray(response.data?.items)) {
          throw new Error("Invalid product listing response");
        }

        setResource({
          status: "ready",
          items: response.data.items,
          error: "",
        });
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        setResource({
          status: "error",
          items: [],
          error: error.message || "Unable to load products.",
        });
      }
    }

    load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [revision]);

  const retry = () => {
    setResource({ status: "loading", items: [], error: "" });
    setRevision((value) => value + 1);
  };

  return (
    <section
      className="customer-home-products"
      aria-labelledby="popular-products-heading">
      <h3 className="Product_title" id="popular-products-heading">
        Popular Products
      </h3>

      {resource.status === "loading" && (
        <p className="customer-view-message" role="status">
          Loading products…
        </p>
      )}

      {resource.status === "error" && (
        <div className="customer-view-message" role="alert">
          <p>{resource.error}</p>
          <button type="button" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {resource.status === "ready" && !resource.items.length && (
        <p className="customer-view-message">
          No in-stock products available at the moment.
        </p>
      )}

      {resource.items.length > 0 && (
        <div className="product-grid">
          {resource.items.map((product) => (
            <ProductCard key={product._id} product={product} onAdd={onAdd} />
          ))}
        </div>
      )}

      <div className="explore-products">
        <Link to="/products" className="explore-products-button">
          <span>Explore More Products</span>
          <ArrowRight size={20} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
