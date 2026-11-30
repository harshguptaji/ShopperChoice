// import { useState } from "react";
// import { ShoppingCart } from "lucide-react";

// export default function AllProductCard({ product, onAdd, onOpen }) {
//   const [liked, setLiked] = useState(false);

//   return (
//     <article
//       className="product-card"
//       tabIndex={0}
//       onClick={() => onOpen(product)}
//       onKeyDown={(event) => {
//         if (event.key === "Enter" || event.key === " ") {
//           event.preventDefault();
//           onOpen(product);
//         }
//       }}
//     >
//       <div className="product-image-wrap">
//         <img className="product-image" src={product.image} alt={product.name} />
//         <span className="product-badge">{product.badge}</span>

//         <button
//           type="button"
//           className={`wishlist-button ${liked ? "is-liked" : ""}`}
//           onClick={(event) => {
//             event.stopPropagation();
//             setLiked((current) => !current);
//           }}
//           aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
//           aria-pressed={liked}
//         >
//           {liked ? "♥" : "♡"}
//         </button>
//       </div>

//       <div className="product-content">
//         <div className="product-meta">
//           <span>{product.category}</span>
//           <span className="product-rating">
//             ★ {product.rating} <i>({product.reviews})</i>
//           </span>
//         </div>

//         <h3>{product.name}</h3>
//         <p>{product.description}</p>

//         <div className="product-details">
//           {product.details.map((detail) => (
//             <span key={detail}>{detail}</span>
//           ))}
//         </div>

//         <div className="product-purchase">
//           <div className="product-price">
//             <div>
//               <strong>{product.price}</strong>
//               <del>{product.oldPrice}</del>
//             </div>
//             <small>{product.discount}</small>
//           </div>

//           <button
//             type="button"
//             className="quick-add"
//             onClick={(event) => {
//               event.stopPropagation();
//               onAdd(product);
//             }}
//           >
//             <ShoppingCart size={25} />
//           </button>
//         </div>
//       </div>
//     </article>
//   );
// }

import { useState } from "react";
import { useNavigate } from "react-router";
import { ShoppingCart } from "lucide-react";

export default function AllProductCard({
  product,
  onAdd,
  onOpen,
}) {
  const [liked, setLiked] = useState(false);
  const navigate = useNavigate();

  const openProduct = () => {
    // if (!product?.slug) {
    //   console.error(
    //     `Slug is missing for product: ${
    //       product?.name ?? "Unknown product"
    //     }`
    //   );

    //   return;
    // }

    /*
     * ProductFilter can control navigation through onOpen.
     * Otherwise, this component navigates directly.
     */
    // if (onOpen) {
    //   onOpen(product);
    //   return;
    // }

    navigate(
      `/products/${product.slug}`
    );
  };

  const handleCardKeyDown = (event) => {
    if (event.target.closest("button, a")) {
      return;
    }

    if (
      event.key === "Enter" ||
      event.key === " "
    ) {
      event.preventDefault();
      openProduct();
    }
  };

  return (
    <article
      className="product-card"
      tabIndex={0}
      role="link"
      aria-label={`View ${product.name}`}
      onClick={openProduct}
      onKeyDown={handleCardKeyDown}
    >
      <div className="product-image-wrap">
        <img
          className="product-image"
          src={product.image}
          alt={product.name}
        />

        {product.badge && (
          <span className="product-badge">
            {product.badge}
          </span>
        )}

        <button
          type="button"
          className={`wishlist-button ${
            liked ? "is-liked" : ""
          }`}
          onClick={(event) => {
            event.stopPropagation();

            setLiked((current) => !current);
          }}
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

        <h3>{product.name}</h3>

        <p>{product.description}</p>

        <div className="product-details">
          {product.details?.map((detail) => (
            <span key={detail}>{detail}</span>
          ))}
        </div>

        <div className="product-purchase">
          <div className="product-price">
            <div>
              <strong>{product.price}</strong>

              {product.oldPrice && (
                <del>{product.oldPrice}</del>
              )}
            </div>

            {product.discount && (
              <small>{product.discount}</small>
            )}
          </div>

          <button
            type="button"
            className="quick-add"
            aria-label={`Add ${product.name} to cart`}
            onClick={(event) => {
              event.stopPropagation();
              onAdd?.(product);
            }}
          >
            <ShoppingCart size={25} />
          </button>
        </div>
      </div>
    </article>
  );
}