import { useState } from "react";
import { useNavigate } from "react-router";
import "../styling/Productcard.css";

export default function Productcard({
  product,
  onAdd,
}) {
  const [liked, setLiked] =
    useState(false);

  const navigate = useNavigate();

  const openProduct = () => {
    if (!product.slug) {
      console.error(
        `Slug is missing for product: ${product.name}`
      );

      return;
    }

    navigate(`/products/${product.slug}`);
  };

  const handleCardKeyDown = (event) => {
    if (
      event.key === "Enter" ||
      event.key === " "
    ) {
      event.preventDefault();
      openProduct();
    }
  };

  const handleWishlist = (event) => {
    // Prevent the product page from opening.
    event.stopPropagation();

    setLiked((current) => !current);
  };

  const handleAdd = (event) => {
    // Prevent the product page from opening.
    event.stopPropagation();

    if (onAdd) {
      onAdd(product);
    }
  };

  return (
    <article
      className="product-card"
      role="link"
      tabIndex={0}
      aria-label={`View ${product.name}`}
      onClick={openProduct}
      onKeyDown={handleCardKeyDown}
    >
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

      <div className="product-content">
        <div className="product-meta">
          <span>{product.category}</span>

          <span className="product-rating">
            ★ {product.rating}{" "}
            <i>({product.reviews})</i>
          </span>
        </div>

        <h3 title={product.name}>
          {product.name}
        </h3>

        <p>{product.description}</p>

        <div className="product-details">
          {product.details?.map(
            (detail) => (
              <span key={detail}>
                {detail}
              </span>
            )
          )}
        </div>

        <div className="product-purchase">
          <div className="product-price">
            <div>
              <strong>
                {product.price}
              </strong>

              <del>
                {product.oldPrice}
              </del>
            </div>

            <small>
              {product.discount}
            </small>
          </div>

          <button
            type="button"
            className="quick-add"
            onClick={handleAdd}
          >
            Quick add <b>+</b>
          </button>
        </div>
      </div>
    </article>
  );
}