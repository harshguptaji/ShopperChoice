import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowRight, ArrowUpRight, Heart, ImageOff, RefreshCcw, ShieldCheck,
} from "lucide-react";
import { formatProductPrice } from "../features/products/customerProductAPI";
import { loadCards } from "../features/wishlist/wishlistAPI";
import { clearSaved, refreshWishlist, removeSaved } from "../features/wishlist/wishlistSlice";
import "../styling/Productcard.css";
import "../styling/Wishlist.css";

const PAGE_SIZE = 12;

function WishlistProductCard({ product, id, onRemove, busy }) {
  const navigate = useNavigate();
  const [failedUrl, setFailedUrl] = useState(null);
  const variant = product?.selectedVariant;
  if (!variant || !product.productSlug) {
    return (
      <article className="wishlist-unavailable">
        <p>This product is currently unavailable.</p>
        <button type="button" className="quick-add" disabled={busy}
          onClick={() => onRemove(id, "Product")}>Remove from wishlist</button>
      </article>
    );
  }

  const name = product.productName;
  const image = product.primaryImage || product.images?.[0];
  const destination = "/products/" + encodeURIComponent(product.productSlug);
  const price = variant.variantSellingPrice;
  const mrp = variant.variantMRP;
  const discount = Math.floor(variant.discountPercentage || 0);
  const badge = !variant.isInStock ? "Out of stock" : variant.isLowStock
    ? "Low stock" : product.productFeatured ? "Featured" : "";
  const details = (variant.variantAttributes || [])
    .map(item => item.displayValue ?? item.value)
    .filter(value => value != null && value !== "")
    .map(value => Array.isArray(value) ? value.join(", ") : String(value));

  return (
    <article className="product-card wishlist-product-card">
      <div className="product-image-wrap">
        <Link to={destination} aria-label={`View ${name}`}>
          {image?.url && image.url !== failedUrl ? (
            <img className="product-image" src={image.url} alt={image.altText || name}
              loading="lazy" onError={() => setFailedUrl(image.url)} />
          ) : (
            <div className="catalog-image-placeholder">
              <ImageOff size={28} aria-hidden="true" />
              <span>Image unavailable</span>
            </div>
          )}
        </Link>
        {badge && <span className="product-badge">{badge}</span>}
        <button type="button" className="wishlist-button is-liked"
          disabled={busy} onClick={() => onRemove(id, name)}
          aria-label={`Remove ${name} from wishlist`} title="Remove from wishlist">
          <Heart size={21} fill="currentColor" strokeWidth={2} />
        </button>
      </div>

      <div className="product-content">
        <div className="product-meta">
          <span>{product.productCategory?.categoryName || "Product"}</span>
          <span className="product-rating">
            {product.productTotalReviews > 0 ? (
              <>★ {Number(product.productAvgRating || 0).toFixed(1)}
                <i> ({product.productTotalReviews})</i></>
            ) : <i>No reviews</i>}
          </span>
        </div>
        <h3 title={name}>
          <Link className="catalog-product-name" to={destination}>{name}</Link>
        </h3>
        {product.productShortDescription && <p>{product.productShortDescription}</p>}
        <div className="product-details">
          {details.map((detail, index) => <span key={index}>{detail}</span>)}
        </div>
        <div className="product-purchase">
          <div className="product-price">
            <div>
              <strong>{formatProductPrice(price)}</strong>
              {mrp > price && <del>{formatProductPrice(mrp)}</del>}
            </div>
            {mrp > price && discount > 0 && <small>{discount}% off</small>}
          </div>
          {/* SingleProduct handles variant choice and removes only after a successful add. */}
          <button type="button" className="quick-add wishlist-cart-button"
            disabled={busy} onClick={() => navigate(destination)}
            aria-label={`View product details for ${name}`}>
            <span>View product</span>
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function Wishlist() {
  const owner = useSelector(state => state.wishlist.owner);
  return <WishlistContent key={owner} />;
}

function WishlistContent() {
  const dispatch = useDispatch();
  const { ids, ready, busy, error, owner, notice: syncNotice } = useSelector(state => state.wishlist);
  const [notice, setNotice] = useState("");
  const [requestedPage, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState(null);
  const pages = Math.ceil(ids.length / PAGE_SIZE);
  const page = Math.min(requestedPage, pages || 1);
  const visible = ids.slice().reverse().slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const query = visible.join(",");
  const requestKey = query + ":" + retry;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!ready || !query) return;
    const controller = new AbortController();
    const { signal } = controller;
    loadCards(query.split(","), signal)
      .then(({ items }) => {
        if (!Array.isArray(items)) throw new Error("Invalid product list");
        if (!signal.aborted) setResult({ requestKey, items });
      })
      .catch(() => {
        if (!signal.aborted) setResult({ requestKey, failed: true });
      });
    return () => controller.abort();
  }, [ready, query, requestKey]);

  async function removeFromWishlist(id, name) {
    if (await dispatch(removeSaved(id))) {
      setNotice(name + " removed from wishlist");
      if (visible.length === 1 && page > 1) setPage(page - 1);
    }
  }

  async function clearWishlist() {
    if (!window.confirm("Remove all products from your wishlist?")) return;
    if (await dispatch(clearSaved())) {
      setPage(1);
      setNotice("Wishlist cleared");
    }
  }

  return (
    <main className="wishlist-page">
      {error && (
        <div role="alert" className="wishlist-toolbar">
          <p>{error}</p>
          <button type="button" onClick={() => dispatch(refreshWishlist())}>Reload wishlist</button>
        </div>
      )}
      {syncNotice && <p role="status">{syncNotice}</p>}
      {!ready ? (
        !error && <p role="status">Loading wishlist…</p>
      ) : ids.length > 0 ? (
        <>
          <div className="wishlist-toolbar">
            <p><strong>{ids.length}</strong> {ids.length === 1 ? "item" : "items"} in your wishlist</p>
            <button type="button" disabled={busy} onClick={clearWishlist}>Clear wishlist</button>
          </div>
          {result?.requestKey !== requestKey ? (
            <p role="status">Loading saved products…</p>
          ) : result.failed ? (
            <div className="wishlist-toolbar" role="alert">
              <p>Unable to load saved products.</p>
              <button type="button" onClick={() => setRetry(n => n + 1)}>Retry</button>
            </div>
          ) : (
            <section className="wishlist-grid" aria-label="Saved products">
              {visible.map(id => (
                <WishlistProductCard key={id} id={id} busy={busy}
                  product={result.items.find(item => item._id === id)}
                  onRemove={removeFromWishlist} />
              ))}
            </section>
          )}
          {pages > 1 && (
            <nav className="wishlist-toolbar" aria-label="Wishlist pages">
              <button type="button" disabled={page === 1 || busy} onClick={() => setPage(page - 1)}>Previous</button>
              <p>Page {page} of {pages}</p>
              <button type="button" disabled={page === pages || busy} onClick={() => setPage(page + 1)}>Next</button>
            </nav>
          )}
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

          <Link to="/products">
            Explore products
            <ArrowRight size={18} />
          </Link>
        </section>
      )}

      <section className="wishlist-information">
        <div className="wishlist-information-item">
          <span>
            <ShieldCheck size={20} />
          </span>

          <p>
            <strong>{owner === "guest" ? "Saved in this browser" : "Saved to your account"}</strong>
            {owner === "guest" ? "Sign in to sync across devices." : "Your favourite products stay together."}
          </p>
        </div>

        <div className="wishlist-information-item">
          <span>
            <ArrowUpRight size={20} />
          </span>

          <p>
            <strong>Explore options</strong>
            Check sizes, colours and availability on the product page.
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