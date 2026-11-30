import { useRef, useState } from "react";
import "../styling/ProductReview.css";

export default function ProductReview({ product }) {
  const [visibleCount, setVisibleCount] = useState(3);
  const reviewsContainerRef = useRef(null);
  const visibleReviews = product.reviews.slice(0, visibleCount);
  const hasMoreReviews = visibleCount < product.reviews.length;

  const loadMoreReviews = () => {
    setVisibleCount((current) => Math.min(current + 3, product.reviews.length));
    window.setTimeout(() => {
      reviewsContainerRef.current?.scrollTo({
        top: reviewsContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }, 100);
  };

  return (
    <section className="reviews-wrap" id="reviews">
      <div className="reviews-summary">
        <div className="review-score">
          <span>CUSTOMER REVIEWS</span>
          <strong>{product.rating.average}</strong>
          <div>★★★★★</div>
          <p>Based on {product.rating.totalReviews} verified purchases</p>
        </div>
        <div className="review-bars">
          {product.rating.distribution.map((row) => (
            <div key={row.stars}>
              <span>{row.stars}★</span>
              <i>
                <b style={{ width: `${row.percentage}%` }} />
              </i>
              <small>{row.count}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="all-reviews-heading">
        <div>
          <span>REAL EXPERIENCES</span>
          <h2>All reviews</h2>
        </div>
        <b>{product.reviews.length} reviews</b>
      </div>
      <div className="reviews-scroll-container" ref={reviewsContainerRef}>
        <div className="all-reviews-grid">
          {visibleReviews.map((review) => (
            <article key={review.id}>
              <div className="review-card-top">
                <span>
                  {"★".repeat(review.rating)}
                  {"☆".repeat(5 - review.rating)}
                </span>
                <time>{review.date}</time>
              </div>
              <h3>{review.title}</h3>
              <p>“{review.comment}”</p>
              <footer>
                <div className="review-avatar">
                  {review.customerName.charAt(0)}
                </div>
                <div>
                  <b>{review.customerName}</b>
                  <span>
                    {review.verifiedPurchase ? "✓ Verified buyer" : "Customer"}
                  </span>
                </div>
                <button type="button">Helpful · {review.helpful}</button>
              </footer>
            </article>
          ))}
        </div>
      </div>

      {hasMoreReviews && (
        <button
          type="button"
          className="load-more-reviews"
          onClick={loadMoreReviews}>
          Load more reviews <span>↓</span>
        </button>
      )}
    </section>
  );
}
