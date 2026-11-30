import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Heart,
  RefreshCcw,
  ShieldCheck,
  ShoppingCart,
} from "lucide-react";

import catalogData from "../DATA/Wishlist.json"

import "../styling/Productcard.css";
import "../styling/Wishlist.css";

const defaultWishlistIds = [1, 4, 5];

function WishlistProductCard({
  product,
  onRemove,
  onMoveToCart,
}) {
  return (
    <article className="product-card wishlist-product-card">
      <div className="product-image-wrap">
        <img
          className="product-image"
          src={product.image}
          alt={product.name}
          loading="lazy"
        />

        <span className="product-badge">
          {product.badge}
        </span>

        <button
          type="button"
          className="wishlist-button is-liked"
          onClick={() => onRemove(product)}
          aria-label={`Remove ${product.name} from wishlist`}
          title="Remove from wishlist"
        >
          <Heart
            size={21}
            fill="currentColor"
            strokeWidth={2}
          />
        </button>
      </div>

      <div className="product-content">
        <div className="product-meta">
          <span>{product.category}</span>

          <span className="product-rating">
            ★ {product.rating}
            <i> ({product.reviews})</i>
          </span>
        </div>

        <h3 title={product.name}>
          {product.name}
        </h3>

        <p>{product.description}</p>

        <div className="product-details">
          {product.details?.map((detail) => (
            <span key={detail}>
              {detail}
            </span>
          ))}
        </div>

        <div className="product-purchase">
          <div className="product-price">
            <div>
              <strong>{product.price}</strong>
              <del>{product.oldPrice}</del>
            </div>

            <small>{product.discount}</small>
          </div>

          <button
            type="button"
            className="quick-add wishlist-cart-button"
            onClick={() => onMoveToCart(product)}
          >
            <span>Move to cart</span>
            <ShoppingCart size={17} />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function Wishlist({
  initialWishlistIds = defaultWishlistIds,
  onAddToCart,
}) {
  const [wishlistItems, setWishlistItems] = useState(() =>
    catalogData.products.filter((product) =>
      initialWishlistIds.includes(product.id)
    )
  );

  const [notice, setNotice] = useState("");
  const noticeTimer = useRef(null);

  useEffect(() => {
    return () => {
      if (noticeTimer.current) {
        window.clearTimeout(noticeTimer.current);
      }
    };
  }, []);

  const showNotice = (text) => {
    setNotice(text);

    if (noticeTimer.current) {
      window.clearTimeout(noticeTimer.current);
    }

    noticeTimer.current = window.setTimeout(() => {
      setNotice("");
    }, 2000);
  };

  const removeFromWishlist = (product) => {
    setWishlistItems((currentItems) =>
      currentItems.filter(
        (item) => item.id !== product.id
      )
    );

    showNotice(
      `${product.name} removed from wishlist`
    );
  };

  const moveToCart = (product) => {
    if (onAddToCart) {
      onAddToCart(product);
    }

    setWishlistItems((currentItems) =>
      currentItems.filter(
        (item) => item.id !== product.id
      )
    );

    showNotice(`${product.name} moved to cart`);
  };

  const clearWishlist = () => {
    setWishlistItems([]);
    showNotice("Wishlist cleared");
  };

  return (
    <main className="wishlist-page">
      {wishlistItems.length > 0 ? (
        <>
          <div className="wishlist-toolbar">
            <p>
              <strong>{wishlistItems.length}</strong>{" "}
              {wishlistItems.length === 1
                ? "item"
                : "items"}{" "}
              in your wishlist
            </p>

            <button
              type="button"
              onClick={clearWishlist}
            >
              Clear wishlist
            </button>
          </div>

          <section
            className="wishlist-grid"
            aria-label="Saved products"
          >
            {wishlistItems.map((product) => (
              <WishlistProductCard
                key={product.id}
                product={product}
                onRemove={removeFromWishlist}
                onMoveToCart={moveToCart}
              />
            ))}
          </section>
        </>
      ) : (
        <section className="wishlist-empty">
          <div className="wishlist-empty-icon">
            <Heart size={42} />
          </div>

          <p>Nothing saved yet</p>

          <h2>Your wishlist is empty.</h2>

          <span>
            Tap the heart button on any product to save
            it here.
          </span>

          <a href="/">
            Explore products
            <ArrowRight size={18} />
          </a>
        </section>
      )}

      <section className="wishlist-information">
        <div className="wishlist-information-item">
          <span>
            <ShieldCheck size={20} />
          </span>

          <p>
            <strong>Saved securely</strong>
            Your favourite products stay together.
          </p>
        </div>

        <div className="wishlist-information-item">
          <span>
            <ArrowUpRight size={20} />
          </span>

          <p>
            <strong>Easy checkout</strong>
            Move any saved product to your cart.
          </p>
        </div>

        <div className="wishlist-information-item">
          <span>
            <RefreshCcw size={20} />
          </span>

          <p>
            <strong>Simple changes</strong>
            Add or remove products at any time.
          </p>
        </div>
      </section>

      {notice && (
        <div
          className="wishlist-toast"
          role="status"
        >
          <span>✓</span>
          {notice}
        </div>
      )}
    </main>
  );
}