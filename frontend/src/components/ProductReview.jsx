import { useRef } from "react";
import { useDispatch, useSelector } from "react-redux";

import {
  fetchCustomerProductReviews,
  selectCustomerProductReviews,
} from "../features/products/customerProductSlice";

import "../styling/ProductReview.css";
import "../styling/CustomerProductView.css";

const stars = (rating) => {
  const n = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  return "★".repeat(n) + "☆".repeat(5 - n);
};

const formatDate = (value) => {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";
};

export default function ProductReview({ product }) {
  const dispatch = useDispatch();
  const resource = useSelector(selectCustomerProductReviews);
  const scrollRef = useRef(null);

  // Product details already includes the approved review summary and first
  // five reviews. Additional pages are fetched only when requested.
  const data = resource.data || product.reviews;
  const items = data?.items || [];
  const total = data?.totalReviews || 0;
  const average = data?.averageRating || 0;
  const pagination = data?.pagination;
  const loading = resource.status === "loading";

  const changePage = async (page) => {
    if (!Number.isSafeInteger(page) || page < 1 || loading) return;
    const result = await dispatch(
      fetchCustomerProductReviews({
        page,
        limit: pagination?.limit || 5,
      }),
    );

    if (fetchCustomerProductReviews.fulfilled.match(result)) {
      scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <section className="reviews-wrap" id="reviews" aria-busy={loading}>
      <div className="reviews-summary">
        <div className="review-score">
          <span>Customer reviews</span>
          <strong>{Number(average).toFixed(1)}</strong>
          <div aria-label={`${average} out of 5 stars`}>{stars(average)}</div>
          <p>
            Based on {total} approved review{total === 1 ? "" : "s"}
          </p>
        </div>
        <div className="review-bars">
          {(data?.distribution || []).map((row) => (
            <div key={row.rating}>
              <span>{row.rating}★</span>
              <i>
                <b
                  style={{ width: `${total ? (row.count / total) * 100 : 0}%` }}
                />
              </i>
              <small>{row.count}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="all-reviews-heading">
        <h2>All reviews</h2>
        <b>{total} reviews</b>
      </div>

      {resource.status === "failed" && (
        <p role="alert" className="customer-view-error">
          {resource.error?.message || "Unable to load reviews."} Select a page
          to retry.
        </p>
      )}
      {loading && (
        <p role="status" className="customer-view-muted">
          Loading reviews…
        </p>
      )}

      {items.length ? (
        <div className="reviews-scroll-container" ref={scrollRef}>
          <div className="all-reviews-grid">
            {items.map((review) => (
              <article key={review._id}>
                <div className="review-card-top">
                  <span aria-label={`${review.reviewRating} stars`}>
                    {stars(review.reviewRating)}
                  </span>
                  <time dateTime={review.createdAt}>
                    {formatDate(review.createdAt)}
                  </time>
                </div>
                {review.reviewTitle && <h3>{review.reviewTitle}</h3>}
                {review.reviewComment && <p>{review.reviewComment}</p>}
                {review.reviewImages?.length > 0 && (
                  <div className="customer-review-images">
                    {review.reviewImages.map((image, index) => (
                      <a
                        key={`${image.url}-${index}`}
                        href={image.url}
                        target="_blank"
                        rel="noreferrer">
                        <img
                          src={image.url}
                          alt={image.altText || `Review photo ${index + 1}`}
                          loading="lazy"
                        />
                      </a>
                    ))}
                  </div>
                )}
                <footer>
                  {/* The public API intentionally does not expose user IDs or names. */}
                  <div className="review-avatar" aria-hidden="true">
                    C
                  </div>
                  <div>
                    <b>Customer</b>
                    {review.isVerifiedPurchase && <span>✓ Verified buyer</span>}
                  </div>
                </footer>
              </article>
            ))}
          </div>
        </div>
      ) : (
        <p className="customer-view-muted">No approved reviews yet.</p>
      )}

      {pagination && (pagination.totalPages > 1 || pagination.page > 1) && (
        <nav className="customer-review-pagination" aria-label="Review pages">
          <button
            type="button"
            disabled={loading || !pagination.hasPreviousPage}
            onClick={() => changePage(pagination.page - 1)}>
            Previous
          </button>
          <span>
            Page {pagination.page} of {Math.max(1, pagination.totalPages)}
          </span>
          <button
            type="button"
            disabled={loading || !pagination.hasNextPage}
            onClick={() => changePage(pagination.page + 1)}>
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
