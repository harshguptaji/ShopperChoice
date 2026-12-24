import { useWishlist } from "../features/wishlist/useWishlist";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDispatch, useSelector, useStore } from "react-redux";
import { addSelection, cartOwner } from "../features/cart/cartSlice";
import { Link, useNavigate } from "react-router";
import { ShoppingCart, ImageOff } from "lucide-react";

import { formatProductPrice } from "../features/products/customerProductAPI";

const displayValue = (value) => {
  if (Array.isArray(value)) return value.map(displayValue).join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value ?? "");
};

function QuickAdd({ product, variant, available, onAdd }) {
  const dispatch = useDispatch();
  const store = useStore();
  const owner = useSelector(cartOwner);
  const busy = useSelector(
    (state) => state.cart.busy && state.cart.owner === owner,
  );
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState(null);
  const pending = useRef(false);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(
      () => setNotice(null),
      notice.error ? 5000 : 2600,
    );
    return () => window.clearTimeout(timer);
  }, [notice]);

  const disabled = !available || !owner || busy || adding;
  const label = !available
    ? "Out of stock"
    : adding
      ? "Adding to cart…"
      : !owner || busy
        ? "Updating cart…"
        : `Add ${product.productName} to cart`;

  async function handleAdd(event) {
    event.stopPropagation();
    if (disabled || pending.current) return;
    pending.current = true;
    setAdding(true);
    setNotice(null);
    try {
      // Use one handler only. ProductFilter may already supply a Redux callback.
      if (typeof onAdd === "function") {
        const result = await onAdd(product, variant);
        if (result === false || result?.meta?.requestStatus === "rejected") {
          throw new Error(
            store.getState().cart.error ||
              "Could not add this item. Please try again.",
          );
        }
      } else {
        await dispatch(addSelection({ variantId: variant._id, quantity: 1 }));
      }
      setNotice({ owner, message: product.productName + " added to cart" });
    } catch (error) {
      setNotice({
        owner,
        error: true,
        message: error?.message || "Could not add this item.",
      });
    } finally {
      pending.current = false;
      setAdding(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="quick-add"
        disabled={disabled}
        aria-busy={adding}
        aria-label={label}
        title={label}
        onClick={handleAdd}>
        <ShoppingCart size={22} aria-hidden="true" />
      </button>
      {notice &&
        notice.owner === owner &&
        createPortal(
          <div
            role={notice.error ? "alert" : "status"}
            onClick={(event) => event.stopPropagation()}
            style={{
              position: "fixed",
              bottom: "calc(22px + env(safe-area-inset-bottom, 0px))",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 9999,
              width: "max-content",
              maxWidth: "92vw",
              boxSizing: "border-box",
              padding: "14px 18px",
              borderRadius: 14,
              fontSize: 14,
              background: notice.error ? "#842a1d" : "#181915",
              color: "#fff",
              boxShadow: "0 10px 30px #0002",
              overflowWrap: "anywhere",
            }}>
            {notice.message}{" "}
            <Link to="/cart" style={{ color: "#ffd2ad", whiteSpace: "nowrap" }}>
              View cart
            </Link>
          </div>,
          document.body,
        )}
    </>
  );
}

export default function AllProductCard({ product, onAdd, onOpen }) {
  const { liked, toggle, disabled } = useWishlist(product?._id);
  const [failedImage, setFailedImage] = useState(null);
  const navigate = useNavigate();

  // Images, stock and prices belong to the backend-selected SKU.
  // Never take a different variant's image or use the product minimum price.
  const variant = product?.selectedVariant;

  if (!variant?._id || !product?.productSlug) return null;

  const name = product.productName;
  const image = product.primaryImage || product.images?.[0] || null;
  const imageURL = image?.url || "";
  const hasImage = Boolean(imageURL && failedImage !== imageURL);

  const destination = `/products/${encodeURIComponent(product.productSlug)}?variantId=${encodeURIComponent(variant._id)}`;
  const sellingPrice = variant.variantSellingPrice;
  const mrp = variant.variantMRP;
  const hasDiscount = Number.isFinite(mrp) && mrp > sellingPrice;
  const discount = Number.isFinite(variant.discountPercentage)
    ? Math.floor(variant.discountPercentage)
    : 0;

  const available =
    variant.isInStock === true && variant.variantAvailableStock > 0;
  const badge = !available
    ? "Out of stock"
    : variant.isLowStock
      ? "Low stock"
      : product.productFeatured
        ? "Featured"
        : "";

  const details = (variant.variantAttributes || [])
    .map((item) => displayValue(item.value))
    .filter(Boolean);

  const openProduct = () => {
    if (typeof onOpen === "function") onOpen(product);
    else navigate(destination);
  };

  return (
    <article
      className="product-card"
      onClick={(event) => {
        if (!event.target.closest("button, a")) openProduct();
      }}>
      <div className="product-image-wrap">
        {hasImage ? (
          <img
            className="product-image"
            src={imageURL}
            alt={image.altText || name}
            loading="lazy"
            decoding="async"
            onError={() => setFailedImage(imageURL)}
          />
        ) : (
          <div
            className="catalog-image-placeholder"
            role="img"
            aria-label="Image unavailable">
            <ImageOff size={30} />
            <span>Image unavailable</span>
          </div>
        )}

        {badge && <span className="product-badge">{badge}</span>}

        <button
          type="button"
          className={`wishlist-button ${liked ? "is-liked" : ""}`}
          onClick={(event) => {
            event.stopPropagation();
            toggle();
          }}
          disabled={disabled}
          title={liked ? "Remove from wishlist" : "Add to wishlist"}
          aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={liked}>
          {liked ? "♥" : "♡"}
        </button>
      </div>

      <div className="product-content">
        <div className="product-meta">
          <span>{product.productCategory?.categoryName || "Product"}</span>
          <span className="product-rating">
            {product.productTotalReviews > 0 ? (
              <>
                ★ {Number(product.productAvgRating || 0).toFixed(1)}{" "}
                <i>({product.productTotalReviews})</i>
              </>
            ) : (
              <i>No reviews</i>
            )}
          </span>
        </div>

        <h3 title={name}>
          <Link
            className="catalog-product-name"
            to={destination}
            onClick={(event) => {
              event.stopPropagation();
              if (
                typeof onOpen === "function" &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.shiftKey &&
                !event.altKey &&
                event.button === 0
              ) {
                event.preventDefault();
                onOpen(product);
              }
            }}>
            {name}
          </Link>
        </h3>

        {product.productShortDescription && (
          <p title={product.productShortDescription}>
            {product.productShortDescription}
          </p>
        )}

        <div className="product-details">
          {details.map((detail, index) => (
            <span key={`${index}-${detail}`} title={detail}>
              {detail}
            </span>
          ))}
        </div>

        <div className="product-purchase">
          <div className="product-price">
            <div>
              <strong>{formatProductPrice(sellingPrice)}</strong>
              {hasDiscount && <del>{formatProductPrice(mrp)}</del>}
            </div>
            {hasDiscount && discount > 0 && <small>{discount}% off</small>}
          </div>

          <QuickAdd
            key={variant._id}
            product={product}
            variant={variant}
            available={available}
            onAdd={onAdd}
          />
        </div>
      </div>
    </article>
  );
}
