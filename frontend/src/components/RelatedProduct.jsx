import { useWishlist } from "../features/wishlist/useWishlist";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { ImageOff } from "lucide-react";

import {
  fetchCustomerRelatedProducts,
  selectCustomerRelatedProducts,
} from "../features/products/customerProductSlice";
import { formatProductPrice } from "../features/products/customerProductAPI";

import "../styling/RelatedProduct.css";
import "../styling/CustomerProductView.css";

function RelatedProductCard({ item }) {
  const { liked, toggle, disabled } = useWishlist(item?._id);
  const [failedUrl, setFailedUrl] = useState(null);

  const variant = item.selectedVariant;
  if (!variant?._id || !item.productSlug) return null;

  const url = item.primaryImage?.url || item.images?.[0]?.url;
  const destination = `/products/${encodeURIComponent(item.productSlug)}?variantId=${encodeURIComponent(variant._id)}`;
  const discount = variant.variantMRP > variant.variantSellingPrice;

  return (
    <article className="related-card">
      <div className="related-image">
        <Link to={destination} aria-label={`View ${item.productName}`}>
          {url && failedUrl !== url ? (
            <img
              src={url}
              alt={item.primaryImage?.altText || item.productName}
              loading="lazy"
              onError={() => setFailedUrl(url)}
            />
          ) : (
            <div className="customer-image-placeholder">
              <ImageOff size={25} aria-hidden="true" />
              <span>Image unavailable</span>
            </div>
          )}
        </Link>
        {!variant.isInStock && <span>Out of stock</span>}
        <button
          type="button"
          className={`wishlist-button ${liked ? "is-liked" : ""}`}
          aria-pressed={liked}
          aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
          disabled={disabled}
          title={liked ? "Remove from wishlist" : "Add to wishlist"}
          onClick={() => toggle()}>
          {liked ? "♥" : "♡"}
        </button>
      </div>
      <div className="related-meta">
        <span>{item.productCategory?.categoryName}</span>
        <span>
          {item.productTotalReviews > 0
            ? `★ ${Number(item.productAvgRating).toFixed(1)} (${item.productTotalReviews})`
            : "No reviews"}
        </span>
      </div>
      <h3 title={item.productName}>
        <Link className="customer-product-name" to={destination}>
          {item.productName}
        </Link>
      </h3>
      <div className="related-price">
        <b>{formatProductPrice(variant.variantSellingPrice)}</b>
        {discount && <del>{formatProductPrice(variant.variantMRP)}</del>}
        {discount && variant.discountPercentage > 0 && (
          <small>{Math.floor(variant.discountPercentage)}% off</small>
        )}
      </div>
    </article>
  );
}

export default function RelatedProducts({ product }) {
  const dispatch = useDispatch();
  const resource = useSelector(selectCustomerRelatedProducts);
  const track = useRef(null);
  const [revision, setRevision] = useState(0);
  const selectedId = product.selectedVariant?._id;
  const slug = product.productSlug;

  useEffect(() => {
    if (!slug || !selectedId) return;

    let task;
    // Recalculate only if the selected variant really changes.
    // Cancel rapid swatch changes before making unnecessary API calls.
    const timer = window.setTimeout(() => {
      task = dispatch(fetchCustomerRelatedProducts({ limit: 8 }));
    }, 250);

    return () => {
      window.clearTimeout(timer);
      task?.abort();
    };
  }, [dispatch, slug, selectedId, revision]);

  const matched =
    resource.data?.sourceProductId === product._id &&
    resource.data?.sourceVariantId === selectedId;
  const items = matched ? resource.data.items || [] : [];

  if (resource.status === "succeeded" && !items.length) return null;

  return (
    <section
      className="related-section"
      id="related"
      aria-busy={resource.status === "loading" || resource.status === "idle"}>
      <div className="related-title-row">
        <div>
          <h2>You may also like</h2>
        </div>
        {items.length > 0 && (
          <div className="carousel-controls">
            <button
              type="button"
              aria-label="Previous products"
              onClick={() =>
                track.current?.scrollBy({ left: -360, behavior: "smooth" })
              }>
              ←
            </button>
            <button
              type="button"
              aria-label="Next products"
              onClick={() =>
                track.current?.scrollBy({ left: 360, behavior: "smooth" })
              }>
              →
            </button>
          </div>
        )}
      </div>
      {resource.status === "failed" ? (
        <div className="customer-view-message" role="alert">
          <p>{resource.error?.message || "Unable to load related products."}</p>
          <button type="button" onClick={() => setRevision((n) => n + 1)}>
            Retry
          </button>
        </div>
      ) : !items.length ? (
        <p role="status" className="customer-view-muted">
          Loading related products…
        </p>
      ) : (
        <div className="related-carousel" ref={track}>
          {items.map((item) => (
            <RelatedProductCard item={item} key={item._id} />
          ))}
        </div>
      )}
    </section>
  );
}
