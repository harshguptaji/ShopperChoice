import { useWishlist } from "../features/wishlist/useWishlist";
import { Fragment, useRef, useState } from "react";
import { Link } from "react-router";
import { ImageOff } from "lucide-react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { addSelection, cartOwner } from "../features/cart/cartSlice";

import { formatProductPrice } from "../features/products/customerProductAPI";
import { setCustomerProductFilters } from "../features/products/customerProductSlice";

import "../styling/ProductDetail.css";
import "../styling/CustomerProductView.css";

const labelFor = (value) =>
  typeof value === "boolean" ? (value ? "Yes" : "No") : String(value ?? "");

function ProductImage({ image, name, decorative = false, lazy = false }) {
  const [failed, setFailed] = useState(false);

  if (!image?.url || failed) {
    return (
      <div
        className="customer-image-placeholder"
        role={decorative ? undefined : "img"}
        aria-hidden={decorative || undefined}
        aria-label={decorative ? undefined : "Image unavailable"}>
        <ImageOff size={decorative ? 18 : 35} aria-hidden="true" />
        {!decorative && <span>Image unavailable</span>}
      </div>
    );
  }

  return (
    <img
      src={image.url}
      alt={decorative ? "" : image.altText || name}
      loading={lazy ? "lazy" : "eager"}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

// The key of this component changes when the selected gallery changes.
// No stale thumbnail index can point to a different variant's gallery.
function ProductGallery({ product, liked, onLike, disabled }) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const images = product.images || [];
  const currentIndex = Math.min(
    activeImageIndex,
    Math.max(0, images.length - 1),
  );
  const image = images[currentIndex] || product.primaryImage || null;
  const variant = product.selectedVariant;
  const badge = !variant.isInStock
    ? "Out of stock"
    : variant.isLowStock
      ? "Low stock"
      : product.productFeatured
        ? "Featured"
        : "";

  return (
    <div className="gallery-column">
      <div className="thumbnail-list" aria-label="Product gallery">
        {images.map((item, index) => (
          <button
            type="button"
            key={`${item.url}-${index}`}
            className={currentIndex === index ? "active" : ""}
            aria-pressed={index === currentIndex}
            aria-label={`View image ${index + 1}`}
            onClick={() => setActiveImageIndex(index)}>
            <ProductImage image={item} name="" decorative lazy />
          </button>
        ))}
      </div>

      <div className="main-image-panel">
        {badge && <span className="image-badge">{badge}</span>}
        <button
          type="button"
          className={`gallery-heart ${liked ? "liked" : ""}`}
          onClick={onLike}
          aria-pressed={liked}
          disabled={disabled}
          title={liked ? "Remove from wishlist" : "Add to wishlist"}
          aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}>
          {liked ? "♥" : "♡"}
        </button>
        <ProductImage
          key={image?.url || "missing"}
          image={image}
          name={product.productName}
        />
        {images.length > 0 && (
          <div className="gallery-count">
            {currentIndex + 1} / {images.length}
          </div>
        )}
      </div>
    </div>
  );
}

function VariantOptions({ product, onVariantChange }) {
  return (
    <>
      {(product.variantOptions || []).map((group) => {
        const options = group.options || [];
        const selected = options.find((option) => option.selected);
        return (
          <div className="selector-block" key={group.attributeId}>
            <div className="selector-title">
              <span>
                {group.attributeName}:{" "}
                <b>
                  {selected?.label || labelFor(group.selectedValue)}
                  {group.attributeUnit ? ` ${group.attributeUnit}` : ""}
                </b>
              </span>
            </div>
            <div className="size-options customer-variant-options">
              {options.map((option) => {
                const validColor =
                  group.attributeType === "Color" &&
                  /^#[0-9a-f]{6}$/i.test(option.colorCode || "");
                const label = option.label || labelFor(option.value);

                // recommendedVariantId always refers to a real active SKU.
                // Clicking an incompatible option can adjust other attributes
                // to that real SKU, rather than inventing a combination.
                // Allow viewing sold-out SKUs, but prevent purchasing them.
                return (
                  <button
                    type="button"
                    key={JSON.stringify(option.value)}
                    className={`${option.selected ? "selected" : ""} ${option.isInStock ? "" : "customer-option-soldout"}`}
                    disabled={!option.recommendedVariantId}
                    aria-pressed={Boolean(option.selected)}
                    title={
                      option.isCompatible
                        ? option.isCompatibleInStock
                          ? label
                          : `${label} — out of stock for current selection`
                        : `${label} — other options may change`
                    }
                    onClick={() =>
                      onVariantChange(option.recommendedVariantId)
                    }>
                    {validColor && (
                      <i
                        aria-hidden="true"
                        style={{ backgroundColor: option.colorCode }}
                      />
                    )}
                    {label}
                    {!option.isInStock && <small>Sold out</small>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );
}

function PurchaseActions({ product, onAdd, onBuy }) {
  const variant = product.selectedVariant;
  const price = variant.variantSellingPrice;
  const availableStock = Number.isSafeInteger(variant.variantAvailableStock)
    ? variant.variantAvailableStock
    : 0;
  const maxQuantity =
    Number.isSafeInteger(price) && price > 0
      ? Math.min(availableStock, Math.floor(Number.MAX_SAFE_INTEGER / price))
      : 0;
  const available = variant.isInStock === true && maxQuantity > 0;
  const [requestedQuantity, setQuantity] = useState(1);
  const quantity = available
    ? Math.max(1, Math.min(requestedQuantity, maxQuantity))
    : 0;

  const dispatch = useDispatch();
  const store = useStore();
  const owner = useSelector(cartOwner);
  const syncing = useSelector(
    (state) => state.cart.owner === owner && state.cart.busy,
  );
  const pending = useRef(false);
  const [busy, setBusy] = useState("");
  const [feedback, setFeedback] = useState(null);
  const canAdd = Boolean(owner && variant._id && !syncing);
  const add =
    typeof onAdd === "function"
      ? onAdd
      : (selection) => dispatch(addSelection(selection));

  const invoke = async (mode, handler) => {
    if (!available || pending.current || busy || typeof handler !== "function")
      return;
    if (mode === "cart" && !canAdd) return;
    pending.current = true;
    setBusy(mode);
    setFeedback(null);
    try {
      const result = await handler({
        productId: product._id,
        variantId: variant._id,
        quantity,
      });
      if (result === false || result?.meta?.requestStatus === "rejected") {
        const reason = mode === "cart" ? store.getState().cart.error : "";
        throw new Error(
          reason || result?.error?.message || "Unable to complete this action.",
        );
      }
      if (mode === "cart") {
        setFeedback({
          owner,
          message: `${quantity} × ${product.productName} added to cart.`,
        });
        setQuantity(1);
      }
    } catch (failure) {
      setFeedback({
        owner,
        error: true,
        message: failure?.message || "Unable to complete this action.",
      });
    } finally {
      pending.current = false;
      setBusy("");
    }
  };

  const canBuy = typeof onBuy === "function";

  return (
    <>
      <div className="purchase-actions">
        <div className="quantity-control" aria-label="Quantity">
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={!available || quantity <= 1 || Boolean(busy)}
            onClick={() => setQuantity(Math.max(1, quantity - 1))}>
            −
          </button>
          <span>{quantity}</span>
          <button
            type="button"
            aria-label="Increase quantity"
            disabled={!available || quantity >= maxQuantity || Boolean(busy)}
            onClick={() => setQuantity(Math.min(quantity + 1, maxQuantity))}>
            +
          </button>
        </div>

        <button
          type="button"
          className="add-to-bag"
          disabled={!available || !canAdd || Boolean(busy)}
          aria-busy={busy === "cart"}
          onClick={() => invoke("cart", add)}>
          {!available
            ? "Out of stock"
            : busy === "cart"
              ? "Adding…"
              : `Add to bag · ${formatProductPrice(price * quantity)}`}
        </button>
      </div>
      <button
        type="button"
        className="buy-now"
        disabled={!available || !canBuy || Boolean(busy)}
        onClick={() => invoke("buy", onBuy)}>
        {busy === "buy" ? "Please wait…" : "Buy now"}
      </button>

      {available && variant.isLowStock && (
        <p className="customer-view-muted">
          Only {availableStock} left in stock.
        </p>
      )}
      {feedback && feedback.owner === owner && (
        <p
          className={
            feedback.error ? "customer-view-error" : "customer-view-muted"
          }
          role={feedback.error ? "alert" : "status"}>
          {feedback.message}{" "}
          {!feedback.error && <Link to="/cart">View cart</Link>}
        </p>
      )}
    </>
  );
}

export default function ProductDetails({
  product,
  onVariantChange,
  onAdd,
  onBuy,
}) {
  const dispatch = useDispatch();
  const { liked, toggle, disabled } = useWishlist(product?._id);
  const [openPanel, setOpenPanel] = useState("specifications");
  const [notice, setNotice] = useState("");

  const variant = product?.selectedVariant;
  if (!variant) return null;

  const name = product.productName;
  const policy = product.productReturnPolicy || {};
  const available =
    variant.isInStock === true && variant.variantAvailableStock > 0;
  const hasDiscount = variant.variantMRP > variant.variantSellingPrice;
  const specifications = [
    ...(product.productAttributes || []),
    ...(variant.variantAttributes || []),
  ];
  const makeCategoryClick = (category) => (event) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    dispatch(
      setCustomerProductFilters({
        category: [category.categorySlug],
        categoryId: [],
        brand: [],
        brandId: [],
        attributes: {},
        search: "",
        minPrice: null,
        maxPrice: null,
        minRating: null,
        inStock: null,
        featured: null,
      }),
    );
  };

  const shareProduct = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set("variantId", variant._id);
    try {
      if (navigator.share) {
        await navigator.share({
          title: name,
          text: product.productShortDescription,
          url: url.href,
        });
        setNotice("Product shared.");
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url.href);
        setNotice("Product link copied.");
      } else {
        setNotice("Copy the product link from your browser address bar.");
      }
    } catch (error) {
      if (error?.name !== "AbortError")
        setNotice("Unable to share the product.");
    }
  };

  const panels = [
    { id: "specifications", title: "Specifications", type: "specifications" },
    { id: "policy", title: "Returns and replacement", type: "policy" },
  ];

  return (
    <>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span>/</span>
        <Link to="/products">Products</Link>
        {(product.breadcrumbs || []).map((category) => (
          <Fragment key={category._id}>
            <span>/</span>
            <Link to="/products" onClick={makeCategoryClick(category)}>
              {category.categoryName}
            </Link>
          </Fragment>
        ))}
        <span>/</span>
        <b aria-current="page">{name}</b>
      </nav>

      <section className="product-layout">
        <ProductGallery
          key={product.galleryId || variant.galleryId || variant._id}
          product={product}
          liked={liked}
          onLike={toggle}
          disabled={disabled}
        />

        <aside className="product-summary">
          <div className="product-label-row">
            <span>{product.productCategory?.categoryName || "Product"}</span>
            <span className={`stock-dot ${available ? "" : "out-of-stock"}`}>
              {available ? "In stock" : "Out of stock"}
            </span>
          </div>

          <div className="product-title-row">
            <h1>{name}</h1>
            <button
              type="button"
              className="share-product-button"
              onClick={shareProduct}
              aria-label={`Share ${name}`}>
              <span>↗</span> Share
            </button>
          </div>
          {product.productBrand?.brandName && (
            <p className="customer-view-muted">
              {product.productBrand.brandName}
            </p>
          )}
          {product.productShortDescription && (
            <p className="product-subtitle">
              {product.productShortDescription}
            </p>
          )}

          <a className="rating-pill" href="#reviews">
            <b>★ {Number(product.productAvgRating || 0).toFixed(1)}</b>
            <span>{product.productTotalReviews || 0} reviews</span>
            <span>›</span>
          </a>

          <div className="price-line">
            <strong>{formatProductPrice(variant.variantSellingPrice)}</strong>
            {hasDiscount && <del>{formatProductPrice(variant.variantMRP)}</del>}
            {hasDiscount && variant.discountPercentage > 0 && (
              <span>{Math.floor(variant.discountPercentage)}% off</span>
            )}
          </div>

          <p className="customer-view-muted">SKU: {variant.variantSKU}</p>

          <VariantOptions product={product} onVariantChange={onVariantChange} />

          <PurchaseActions
            key={variant._id}
            product={product}
            onAdd={onAdd}
            onBuy={onBuy}
          />

          <div className="trust-row">
            <div>
              <b>↺</b>
              <span>
                {policy.isReturnable
                  ? `${policy.returnDays}-day returns`
                  : "Not returnable"}
              </span>
            </div>
            <div>
              <b>⇄</b>
              <span>
                {policy.isReplaceable
                  ? `${policy.replacementDays}-day replacement`
                  : "No replacement"}
              </span>
            </div>
          </div>
        </aside>
      </section>

      {product.productDescription && (
        <section className="details-section" id="details">
          <div className="details-copy">
            <h2>Product Details</h2>
            {product.productDescription && (
              <p className="customer-description">
                {product.productDescription}
              </p>
            )}
          </div>
          <div className="detail-image">
            <ProductImage
              key={product.primaryImage?.url || "missing-primary"}
              image={product.primaryImage}
              name={name}
              lazy
            />
          </div>
        </section>
      )}

      <section className="accordion-section">
        {panels.map((panel) => {
          const open = openPanel === panel.id;
          return (
            <article key={panel.id} className={open ? "open" : ""}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenPanel(open ? "" : panel.id)}>
                <span>{panel.title}</span>
                <b>{open ? "−" : "+"}</b>
              </button>
              {open &&
                panel.type === "specifications" &&
                (specifications.length ? (
                  <dl className="customer-specifications">
                    {specifications.map((attribute, index) => (
                      <div key={`${attribute.attributeId}-${index}`}>
                        <dt>{attribute.attributeName || "Option"}</dt>
                        <dd>
                          {attribute.displayValue ?? labelFor(attribute.value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p>No additional specifications.</p>
                ))}
              {open && panel.type === "policy" && (
                <p>
                  {policy.isReturnable
                    ? `Returns within ${policy.returnDays} days. `
                    : "This product is not returnable. "}
                  {policy.isReplaceable
                    ? `Replacement within ${policy.replacementDays} days.`
                    : "Replacement is not available."}
                </p>
              )}
            </article>
          );
        })}
      </section>

      {notice && (
        <div className="toast visible" role="status" aria-live="polite">
          {notice}{" "}
          <button
            type="button"
            className="customer-notice-close"
            onClick={() => setNotice("")}
            aria-label="Dismiss message">
            ×
          </button>
        </div>
      )}
    </>
  );
}
