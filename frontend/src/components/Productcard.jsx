import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ImageOff } from "lucide-react";

import { formatProductPrice } from "../features/products/customerProductAPI";
import "../styling/Productcard.css";

const displayValue = (value) => {
  if (Array.isArray(value)) return value.map(displayValue).join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value ?? "");
};

export default function Productcard({ product, onAdd, onOpen }) {
  const [liked, setLiked] = useState(false);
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

        {/* Temporary local preference until the wishlist API is implemented. */}
        <button
          type="button"
          className={`wishlist-button ${liked ? "is-liked" : ""}`}
          onClick={(event) => {
            event.stopPropagation();
            setLiked((current) => !current);
          }}
          title="Temporary wishlist selection"
          aria-label={
            liked ? "Unmark saved product" : "Mark product for this visit"
          }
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

          <button
            type="button"
            className="quick-add"
            disabled={!available}
            aria-label={
              typeof onAdd === "function"
                ? `Add ${name} to cart`
                : `View options for ${name}`
            }
            title={
              !available
                ? "Out of stock"
                : typeof onAdd === "function"
                  ? "Add to cart"
                  : "View product options"
            }
            onClick={(event) => {
              event.stopPropagation();
              if (!available) return;
              // The future cart handler receives the real product and its selected SKU.
              if (typeof onAdd === "function") onAdd(product, variant);
              else openProduct();
            }}>
            {!available
              ? "Out of stock"
              : typeof onAdd === "function"
                ? "Quick add"
                : "View product"}
            {available && (
              <b aria-hidden="true">
                {typeof onAdd === "function" ? "+" : "→"}
              </b>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
