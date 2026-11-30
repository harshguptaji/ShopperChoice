import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import "../styling/RelatedProduct.css";

function RelatedProductCard({
  item,
  openProduct,
}) {
  const [liked, setLiked] = useState(false);

  const handleWishlist = (event) => {
    event.stopPropagation();

    setLiked((current) => !current);
  };

  const handleKeyDown = (event) => {
    if (
      event.key === "Enter" ||
      event.key === " "
    ) {
      event.preventDefault();
      openProduct(item);
    }
  };

  const formatPrice = (value) => {
    if (typeof value === "number") {
      return `₹${value.toLocaleString(
        "en-IN"
      )}`;
    }

    return value || "";
  };

  return (
    <article
      className="related-card"
      role="link"
      tabIndex={0}
      aria-label={`Open ${item.name}`}
      onClick={() => openProduct(item)}
      onKeyDown={handleKeyDown}
    >
      <div className="related-image">
        <img
          src={item.image}
          alt={item.name}
          loading="lazy"
        />

        <span>{item.badge}</span>

        {/* <button
          type="button"
          className={
            liked ? "is-liked" : ""
          }
          onClick={handleWishlist}
          aria-label={
            liked
              ? `Remove ${item.name} from wishlist`
              : `Add ${item.name} to wishlist`
          }
          aria-pressed={liked}
        >
          {liked ? "♥" : "♡"}
        </button> */}
        <button
          type="button"
          className={`wishlist-button ${
            liked ? "is-liked" : ""
          }`}
          onClick={handleWishlist}
          aria-label={
            liked
              ? "Remove from wishlist"
              : "Add to wishlist"
          }
          aria-pressed={liked}
        >
          {liked ? "♥" : "♡"}
        </button>
      </div>

      <div className="related-meta">
        <span>
          {item.colour ||
            item.color ||
            item.category?.subcategory
              ?.name}
        </span>

        <span>
          ★ {item.rating}
          {item.reviews !== undefined && (
            <i> ({item.reviews})</i>
          )}
        </span>
      </div>

      <h3 title={item.name}>
        {item.name}
      </h3>

      <div className="related-price">
        <b>
          {formatPrice(item.price)}
        </b>

        {(item.originalPrice ||
          item.oldPrice) && (
          <del>
            {formatPrice(
              item.originalPrice ||
                item.oldPrice
            )}
          </del>
        )}

        {item.discount && (
          <small>{item.discount}</small>
        )}
      </div>
    </article>
  );
}

export default function RelatedProducts({
  product,
  catalog,
}) {
  const trackRef = useRef(null);
  const navigate = useNavigate();

  const currentSubcategory =
    product?.category?.subcategory;

  const relatedProducts =
    currentSubcategory
      ? catalog.filter(
          (item) =>
            item.subcategoryId ===
              currentSubcategory.id &&
            item.id !== product.id
        )
      : [];

  const openProduct = (
    selectedProduct
  ) => {
    if (!selectedProduct.slug) {
      console.error(
        `Slug is missing for product: ${selectedProduct.name}`
      );

      return;
    }

    navigate(
      `/products/${selectedProduct.slug}`
    );

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const move = (direction) => {
    trackRef.current?.scrollBy({
      left: direction * 360,
      behavior: "smooth",
    });
  };

  if (!relatedProducts.length) {
    return null;
  }

  return (
    <section
      className="related-section"
      id="related"
    >
      <div className="related-title-row">
        <div>
          <span>
            SAME{" "}
            {currentSubcategory.name.toUpperCase()}{" "}
            COLLECTION
          </span>

          <h2>You may also like</h2>

          {/* <p>
            Automatically selected from
            the same subcategory.
          </p> */}
        </div>

        <div className="carousel-controls">
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label="Previous products"
          >
            ←
          </button>

          <button
            type="button"
            onClick={() => move(1)}
            aria-label="Next products"
          >
            →
          </button>
        </div>
      </div>

      <div
        className="related-carousel"
        ref={trackRef}
      >
        {relatedProducts.map((item) => (
          <RelatedProductCard
            key={item.id}
            item={item}
            openProduct={openProduct}
          />
        ))}
      </div>
    </section>
  );
}