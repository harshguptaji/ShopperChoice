import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useDispatch, useSelector, useStore } from "react-redux";
import {
  ArrowRight,
  ArrowUpRight,
  Heart,
  ImageOff,
  RefreshCcw,
  ShieldCheck,
  ShoppingCart,
} from "lucide-react";
import {
  formatProductPrice,
  getCustomerProductDetailsAPI,
} from "../features/products/customerProductAPI";
import { loadCards } from "../features/wishlist/wishlistAPI";
import {
  clearSaved,
  refreshWishlist,
  removeSaved,
} from "../features/wishlist/wishlistSlice";
import { addSelection, cartOwner } from "../features/cart/cartSlice";
import "../styling/Productcard.css";
import "../styling/Wishlist.css";

const PAGE_SIZE = 12;
const inStock = (variant) =>
  Boolean(
    variant?._id && variant.isInStock && variant.variantAvailableStock > 0,
  );
const detailsFor = (variant) =>
  (variant.variantAttributes || [])
    .map((item) => item.displayValue ?? item.value)
    .filter((value) => value != null && value !== "")
    .map((value) => (Array.isArray(value) ? value.join(", ") : String(value)));

function ChooseVariant({ product, cancel, choose, busy }) {
  const dialog = useRef(null);
  const [variants, setVariants] = useState(null);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const selected = variants?.find((v) => v._id === selectedId);

  useEffect(() => {
    const node = dialog.current;
    const controller = new AbortController();
    const { signal } = controller;
    node.showModal();
    getCustomerProductDetailsAPI(product.productSlug, { signal })
      .then(({ data }) => {
        if (signal.aborted) return;
        if (data?._id !== product._id || !Array.isArray(data.variants)) {
          throw new Error("Product options are unavailable.");
        }
        setVariants(data.variants);
      })
      .catch(() => {
        if (!signal.aborted)
          setError("Could not load options. Close and try again.");
      });
    return () => {
      controller.abort();
      node.close();
    };
  }, [product.productSlug, product._id]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="wishlist-choose-title"
      onCancel={(event) => {
        event.preventDefault();
        cancel();
      }}
      style={{
        width: "min(420px, 92vw)",
        margin: "auto",
        border: 0,
        borderRadius: 20,
        padding: 22,
        boxShadow: "0 18px 80px #0003",
        boxSizing: "border-box",
      }}>
      <h2
        id="wishlist-choose-title"
        style={{ fontSize: 20, overflowWrap: "anywhere" }}>
        {product.productName}
      </h2>
      {error ? (
        <p role="alert">{error}</p>
      ) : !variants ? (
        <p role="status">Loading options…</p>
      ) : !variants.some(inStock) ? (
        <p>All options are out of stock.</p>
      ) : (
        <label style={{ display: "block", margin: "16px 0" }}>
          Choose an option
          <select
            value={selectedId}
            onChange={(event) => setSelectedId(event.target.value)}
            style={{
              width: "100%",
              padding: 10,
              marginTop: 8,
              borderRadius: 8,
              fontSize: 16,
            }}>
            <option value="">Select an option</option>
            {variants.map((v) => (
              <option key={v._id} value={v._id} disabled={!inStock(v)}>
                {detailsFor(v).join(" / ") || v.variantName || v.variantSKU}
                {" — "}
                {formatProductPrice(v.variantSellingPrice)}
                {!inStock(v) && " (Out of stock)"}
              </option>
            ))}
          </select>
        </label>
      )}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}>
        <button type="button" onClick={cancel} style={{ padding: "8px 14px" }}>
          Cancel
        </button>
        <button
          type="button"
          className="quick-add wishlist-cart-button"
          disabled={!inStock(selected) || busy}
          onClick={() => choose(product, selected)}>
          Move to cart
        </button>
      </div>
    </dialog>
  );
}

function WishlistProductCard({
  product,
  id,
  onRemove,
  busy,
  cartBusy,
  moving,
  added,
  onMove,
  onChoose,
}) {
  const [failedUrl, setFailedUrl] = useState(null);
  const variant = product?.selectedVariant;
  if (!variant?._id || !product.productSlug) {
    return (
      <article className="wishlist-unavailable">
        <p>This product is currently unavailable.</p>
        <button
          type="button"
          className="quick-add"
          disabled={busy}
          onClick={() => onRemove(id, "Product")}>
          Remove from wishlist
        </button>
      </article>
    );
  }

  const name = product.productName;
  const image = product.primaryImage || product.images?.[0];
  const destination =
    "/products/" +
    encodeURIComponent(product.productSlug) +
    "?variantId=" +
    encodeURIComponent(variant._id);
  const price = variant.variantSellingPrice;
  const mrp = variant.variantMRP;
  const discount = Math.floor(variant.discountPercentage || 0);
  const choose = product.matchedVariantCount !== 1;
  const available = inStock(variant);
  const badge = !available
    ? choose
      ? "Option sold out"
      : "Out of stock"
    : variant.isLowStock
      ? "Low stock"
      : product.productFeatured
        ? "Featured"
        : "";
  const label = added
    ? "Retry removal"
    : moving
      ? "Moving…"
      : choose
        ? "Choose options"
        : available
          ? "Move to cart"
          : "Out of stock";

  return (
    <article className="product-card wishlist-product-card">
      <div className="product-image-wrap">
        <Link to={destination} aria-label={`View ${name}`}>
          {image?.url && image.url !== failedUrl ? (
            <img
              className="product-image"
              src={image.url}
              alt={image.altText || name}
              loading="lazy"
              onError={() => setFailedUrl(image.url)}
            />
          ) : (
            <div className="catalog-image-placeholder">
              <ImageOff size={28} aria-hidden="true" />
              <span>Image unavailable</span>
            </div>
          )}
        </Link>
        {badge && <span className="product-badge">{badge}</span>}
        <button
          type="button"
          className="wishlist-button is-liked"
          disabled={busy}
          onClick={() => onRemove(id, name)}
          aria-label={`Remove ${name} from wishlist`}
          title="Remove from wishlist">
          <Heart size={21} fill="currentColor" strokeWidth={2} />
        </button>
      </div>

      <div className="product-content">
        <div className="product-meta">
          <span>{product.productCategory?.categoryName || "Product"}</span>
          <span className="product-rating">
            {product.productTotalReviews > 0 ? (
              <>
                ★ {Number(product.productAvgRating || 0).toFixed(1)}
                <i> ({product.productTotalReviews})</i>
              </>
            ) : (
              <i>No reviews</i>
            )}
          </span>
        </div>
        <h3 title={name}>
          <Link className="catalog-product-name" to={destination}>
            {name}
          </Link>
        </h3>
        {product.productShortDescription && (
          <p>{product.productShortDescription}</p>
        )}
        <div className="product-details">
          {detailsFor(variant).map((detail, index) => (
            <span key={index}>{detail}</span>
          ))}
        </div>
        <div className="product-purchase">
          <div className="product-price">
            <div>
              <strong>{formatProductPrice(price)}</strong>
              {mrp > price && <del>{formatProductPrice(mrp)}</del>}
            </div>
            {mrp > price && discount > 0 && <small>{discount}% off</small>}
          </div>
          <button
            type="button"
            className="quick-add wishlist-cart-button"
            disabled={busy || (!added && (cartBusy || (!choose && !available)))}
            onClick={() => {
              if (added) onRemove(id, name);
              else if (choose) onChoose(product);
              else onMove(product, variant);
            }}
            aria-label={`${label} — ${name}`}
            aria-busy={moving}>
            <span>{label}</span>
            {!added && <ShoppingCart size={17} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function Wishlist() {
  const owner = useSelector((state) => state.wishlist.owner);
  return <WishlistContent key={owner} />;
}

async function moveLine({ dispatch, getState, owner, id, variant }) {
  const sameOwner = () => {
    const state = getState();
    return (
      owner && state.wishlist.owner === owner && cartOwner(state) === owner
    );
  };
  if (
    !sameOwner() ||
    !getState().wishlist.ids.includes(id) ||
    !inStock(variant)
  )
    return "cancelled";
  await dispatch(addSelection({ variantId: variant._id, quantity: 1 }));
  if (!sameOwner()) return "cancelled";
  if (!getState().wishlist.ids.includes(id)) return "moved";
  try {
    return (await dispatch(removeSaved(id))) ? "moved" : "added";
  } catch {
    return "added";
  }
}

function WishlistContent() {
  const dispatch = useDispatch();
  const store = useStore();
  const {
    ids,
    ready,
    busy: saving,
    error,
    owner,
    notice: syncNotice,
  } = useSelector((state) => state.wishlist);
  const cartBusy = useSelector(
    (state) => !owner || cartOwner(state) !== owner || state.cart.busy,
  );
  const [notice, setNotice] = useState("");
  const [warning, setWarning] = useState("");
  const [chooser, setChooser] = useState(null);
  const [moving, setMoving] = useState(null);
  const [addedIds, setAddedIds] = useState([]);
  const lock = useRef(false);
  const busy = saving || Boolean(moving);
  const [requestedPage, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState(null);
  const pages = Math.ceil(ids.length / PAGE_SIZE);
  const page = Math.min(requestedPage, pages || 1);
  const visible = ids
    .slice()
    .reverse()
    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const query = visible.join(",");
  const requestKey = query + ":" + retry;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3000);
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

  function afterRemoval(id, message) {
    setAddedIds((current) => current.filter((value) => value !== id));
    setNotice(message);
    setWarning("");
    if (visible.length === 1 && page > 1) setPage(page - 1);
  }

  async function moveToCart(product, variant) {
    if (lock.current || busy || cartBusy || addedIds.includes(product._id))
      return;
    lock.current = true;
    const id = product._id;
    setChooser(null);
    setMoving(id);
    setWarning("");
    setNotice("");
    try {
      const status = await moveLine({
        dispatch,
        getState: store.getState,
        owner,
        id,
        variant,
      });
      if (status === "added") {
        setAddedIds((current) => [...current, id]);
        setWarning(
          product.productName +
            " is in your cart. Retry removal from the wishlist.",
        );
      } else if (status === "moved") {
        afterRemoval(id, product.productName + " moved to cart");
      }
    } catch (failure) {
      setWarning(failure?.message || "Check your cart before trying again.");
    } finally {
      setMoving(null);
      lock.current = false;
    }
  }

  async function removeFromWishlist(id, name) {
    if (!busy && (await dispatch(removeSaved(id))))
      afterRemoval(id, name + " removed from wishlist");
  }

  async function clearWishlist() {
    if (busy || !window.confirm("Remove all products from your wishlist?"))
      return;
    if (await dispatch(clearSaved())) {
      setAddedIds([]);
      setWarning("");
      setPage(1);
      setNotice("Wishlist cleared");
    }
  }

  return (
    <main className="wishlist-page">
      {chooser && ids.includes(chooser._id) && ready && (
        <ChooseVariant
          product={chooser}
          cancel={() => setChooser(null)}
          choose={moveToCart}
          busy={busy || cartBusy}
        />
      )}
      {warning && (
        <div role="alert" className="wishlist-toolbar">
          <p>
            {warning} <Link to="/cart">View cart</Link>
          </p>
          <button type="button" onClick={() => setWarning("")}>
            Dismiss
          </button>
        </div>
      )}
      {error && (
        <div role="alert" className="wishlist-toolbar">
          <p>{error}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => dispatch(refreshWishlist())}>
            Reload wishlist
          </button>
        </div>
      )}
      {syncNotice && <p role="status">{syncNotice}</p>}
      {!ready ? (
        !error && <p role="status">Loading wishlist…</p>
      ) : ids.length > 0 ? (
        <>
          <div className="wishlist-toolbar">
            <p>
              <strong>{ids.length}</strong>{" "}
              {ids.length === 1 ? "item" : "items"} in your wishlist
            </p>
            <button type="button" disabled={busy} onClick={clearWishlist}>
              Clear wishlist
            </button>
          </div>
          {result?.requestKey !== requestKey ? (
            <p role="status">Loading saved products…</p>
          ) : result.failed ? (
            <div className="wishlist-toolbar" role="alert">
              <p>Unable to load saved products.</p>
              <button type="button" onClick={() => setRetry((n) => n + 1)}>
                Retry
              </button>
            </div>
          ) : (
            <section className="wishlist-grid" aria-label="Saved products">
              {visible.map((id) => (
                <WishlistProductCard
                  key={id}
                  id={id}
                  busy={busy}
                  cartBusy={cartBusy}
                  moving={moving === id}
                  added={addedIds.includes(id)}
                  product={result.items.find((item) => item._id === id)}
                  onMove={moveToCart}
                  onChoose={setChooser}
                  onRemove={removeFromWishlist}
                />
              ))}
            </section>
          )}
          {pages > 1 && (
            <nav className="wishlist-toolbar" aria-label="Wishlist pages">
              <button
                type="button"
                disabled={page === 1 || busy}
                onClick={() => setPage(page - 1)}>
                Previous
              </button>
              <p>
                Page {page} of {pages}
              </p>
              <button
                type="button"
                disabled={page === pages || busy}
                onClick={() => setPage(page + 1)}>
                Next
              </button>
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

          <span>Tap the heart button on any product to save it here.</span>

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
            <strong>
              {owner === "guest"
                ? "Saved in this browser"
                : "Saved to your account"}
            </strong>
            {owner === "guest"
              ? "Sign in to sync across devices."
              : "Your favourite products stay together."}
          </p>
        </div>

        <div className="wishlist-information-item">
          <span>
            <ArrowUpRight size={20} />
          </span>

          <p>
            <strong>Explore options</strong>
            Choose your preferred size or colour before moving to cart.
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
        <div className="wishlist-toast" role="status">
          <span>✓</span>
          {notice}
          <Link style={{ color: "white" }} to="/cart">
            View cart
          </Link>
        </div>
      )}
    </main>
  );
}
