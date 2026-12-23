// src/components/ProductReview.jsx

import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { Link } from "react-router";

import {
  fetchCustomerProductReviews,
  selectCustomerProductReviews,
  selectCustomerProductDetailsState,
} from "../features/products/customerProductSlice";

import {
  loadCustomerReview,
  submitCustomerReview,
  clearCustomerReview,
  clearCustomerReviewMessages,
  selectCustomerReview,
} from "../features/reviews/customerReviewSlice";

import "../styling/ProductReview.css";
import "../styling/CustomerProductView.css";

// ==========================================
// SHARED REVIEW HELPERS
// ==========================================

const MAX_IMAGES = 5;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

const emptyFields = () => ({
  reviewRating: 0,
  reviewTitle: "",
  reviewComment: "",
});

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

const getCustomerId = (auth) => {
  if (!auth?.isAuthenticated) return null;
  const user = auth.user;
  const id = user?._id || user?.id || user?.userId;
  return id ? String(id) : null;
};

function ReviewImages({ images = [] }) {
  if (!images.length) return null;
  return (
    <div className="customer-review-images">
      {images.map((image, index) => (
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
  );
}

// Local previews are never stored in Redux. Release them when removed.
function PhotoPreview({ file, onRemove, disabled }) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const objectURL = URL.createObjectURL(file);
    setUrl(objectURL);
    return () => URL.revokeObjectURL(objectURL);
  }, [file]);

  return (
    <div className="pr-photo-preview">
      {url && <img src={url} alt={file.name} />}
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label={`Remove ${file.name}`}>
        ×
      </button>
    </div>
  );
}

// ==========================================
// CUSTOMER REVIEW FORM
// ==========================================

function CustomerReviewForm({ product, customerId }) {
  const dispatch = useDispatch();
  const store = useStore();
  const reviewState = useSelector(selectCustomerReview);

  const productId = product._id;
  const variantId = product.selectedVariant?._id || null;
  const [fields, setFields] = useState(emptyFields);
  const [files, setFiles] = useState([]);
  const [open, setOpen] = useState(false);
  const [localError, setLocalError] = useState("");
  const [success, setSuccess] = useState(false);
  const [retry, setRetry] = useState(0);
  const mounted = useRef(false);

  const ownsState =
    reviewState.context?.customerId === customerId &&
    reviewState.context?.productId === productId;

  const exactContext = ownsState && reviewState.context.variantId === variantId;

  const myReview = ownsState ? reviewState.myReview : null;
  const submitting = ownsState && reviewState.submitStatus === "loading";
  const checking = !exactContext || reviewState.loadStatus === "loading";
  const eligibility = exactContext ? reviewState.eligibility : null;
  const checkError = exactContext ? reviewState.loadError : null;
  const submitError = ownsState ? reviewState.submitError : null;

  // The component is keyed by account and product. Clear private data
  // on unmount, including logout and navigation to another product.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      dispatch(clearCustomerReview());
    };
  }, [dispatch]);

  // Recheck eligibility when the selected variant changes.
  // The existing review remains product-wide, regardless of SKU.
  useEffect(() => {
    const task = dispatch(
      loadCustomerReview({
        customerId,
        productId,
        variantId,
      }),
    );
    return () => task.abort();
  }, [dispatch, customerId, productId, variantId, retry]);

  const canReview =
    exactContext &&
    reviewState.loadStatus === "succeeded" &&
    eligibility?.canReview === true &&
    !myReview;

  const updateField = (name, value) => {
    setFields((old) => ({ ...old, [name]: value }));
    setLocalError("");
    if (submitError) dispatch(clearCustomerReviewMessages());
  };

  const selectFiles = (event) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    if (!selected.length) return;

    setLocalError("");

    if (files.length + selected.length > MAX_IMAGES) {
      setLocalError("You can upload a maximum of five images.");
      return;
    }

    if (selected.some((file) => !IMAGE_TYPES.includes(file.type))) {
      setLocalError("Please select JPEG, PNG, WebP or AVIF images.");
      return;
    }

    if (selected.some((file) => file.size > MAX_IMAGE_SIZE)) {
      setLocalError("Each image must be 5 MB or smaller.");
      return;
    }

    setFiles((old) => [...old, ...selected]);
  };

  const retryEligibility = () => {
    setLocalError("");
    dispatch(clearCustomerReviewMessages());
    setRetry((value) => value + 1);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!canReview || submitting) return;

    if (fields.reviewRating < 1 || fields.reviewRating > 5) {
      setLocalError("Please select a star rating.");
      return;
    }

    setLocalError("");
    dispatch(clearCustomerReviewMessages());

    const result = await dispatch(
      submitCustomerReview({
        customerId,
        productId,
        variantId,
        fields,
        files,
      }),
    );

    if (submitCustomerReview.fulfilled.match(result)) {
      if (mounted.current) {
        setSuccess(true);
        setOpen(false);
        setFields(emptyFields());
        setFiles([]);
      }

      // Refresh public reviews only if this product is still open.
      // The server returns the updated count, average and distribution.
      const current = selectCustomerProductDetailsState(store.getState());
      if (current.status === "succeeded" && current.data?._id === productId) {
        dispatch(fetchCustomerProductReviews({ page: 1, limit: 5 }));
      }
      return;
    }

    if (!mounted.current || result.meta.aborted || result.meta.condition) {
      return;
    }

    // Eligibility can change between GET and POST. Ask the server
    // again rather than locally overriding a duplicate/ownership error.
    if ([403, 409].includes(result.payload?.status)) {
      setRetry((value) => value + 1);
    }
  };

  if (myReview) {
    return (
      <div className="pr-write-panel pr-own-review">
        {success && (
          <p className="pr-success" role="status">
            Thank you! Your review has been submitted.
          </p>
        )}

        <div className="pr-write-heading">
          <h3>Your review</h3>
          <span className="pr-review-status">
            {myReview.reviewStatus === "Approved"
              ? "Published"
              : myReview.reviewStatus}
          </span>
        </div>

        <span
          className="pr-stars"
          aria-label={`${myReview.reviewRating} out of 5 stars`}>
          {stars(myReview.reviewRating)}
        </span>

        {myReview.reviewTitle && <h4>{myReview.reviewTitle}</h4>}
        {myReview.reviewComment && <p>{myReview.reviewComment}</p>}

        <ReviewImages images={myReview.reviewImages} />

        <p className="pr-muted">
          You can submit one review for this product, including all variants.
        </p>
      </div>
    );
  }

  return (
    <div className="pr-write-panel" aria-busy={checking || submitting}>
      <div className="pr-write-heading">
        <div>
          <h3>Write a review</h3>
          <p className="pr-muted">
            {checking
              ? "Checking review eligibility…"
              : canReview
                ? "Share your experience with this product."
                : checkError
                  ? "Unable to check review eligibility."
                  : eligibility?.message ||
                    "Check whether you can review this product."}
          </p>
        </div>
        {canReview && (
          <button
            className="pr-button"
            type="button"
            disabled={submitting}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}>
            {open ? "Cancel" : "Write a review"}
          </button>
        )}
      </div>

      {checkError && (
        <p className="pr-error" role="alert">
          {checkError.message}
        </p>
      )}
      {submitError && (
        <p className="pr-error" role="alert">
          {submitError.message}
        </p>
      )}

      {!checking &&
        !canReview &&
        (checkError || reviewState.loadStatus === "idle") && (
          <button
            className="pr-secondary"
            type="button"
            onClick={retryEligibility}>
            Retry eligibility check
          </button>
        )}

      {open && (canReview || submitting) && (
        <form className="pr-form" onSubmit={handleSubmit}>
          <fieldset disabled={submitting} className="pr-fields">
            <legend>Overall rating</legend>

            <div
              className="pr-star-picker"
              role="group"
              aria-label="Overall rating">
              {[1, 2, 3, 4, 5].map((rating) => (
                <button
                  key={rating}
                  type="button"
                  className={rating <= fields.reviewRating ? "is-selected" : ""}
                  onClick={() => updateField("reviewRating", rating)}
                  aria-pressed={rating === fields.reviewRating}
                  aria-label={`${rating} star${rating === 1 ? "" : "s"}`}>
                  ★
                </button>
              ))}
              <span className="pr-muted">
                {fields.reviewRating
                  ? `${fields.reviewRating}/5`
                  : "Select stars"}
              </span>
            </div>

            <label>
              Review title (optional)
              <input
                type="text"
                value={fields.reviewTitle}
                maxLength={150}
                onChange={(event) =>
                  updateField("reviewTitle", event.target.value)
                }
                placeholder="Summarize your experience"
              />
            </label>

            <label>
              Your review (optional)
              <textarea
                value={fields.reviewComment}
                maxLength={2000}
                rows={4}
                onChange={(event) =>
                  updateField("reviewComment", event.target.value)
                }
                placeholder="What did you like or dislike?"
              />
              <small className="pr-muted">
                {fields.reviewComment.length}/2000
              </small>
            </label>

            <label className="pr-file-upload">
              Add product photos ({files.length}/{MAX_IMAGES})
              <input
                type="file"
                accept={IMAGE_TYPES.join(",")}
                multiple
                disabled={files.length >= MAX_IMAGES}
                onChange={selectFiles}
              />
              <small className="pr-muted">
                JPEG, PNG, WebP or AVIF · up to 5 MB each
              </small>
            </label>

            <div className="pr-photo-grid">
              {files.map((file, index) => (
                <PhotoPreview
                  key={`${file.name}-${file.lastModified}-${index}`}
                  file={file}
                  disabled={submitting}
                  onRemove={() => {
                    setFiles((old) => old.filter((_, i) => index !== i));
                    setLocalError("");
                  }}
                />
              ))}
            </div>
          </fieldset>

          {localError && (
            <p className="pr-error" role="alert">
              {localError}
            </p>
          )}

          <button
            className="pr-button"
            type="submit"
            disabled={submitting || !canReview || !fields.reviewRating}>
            {submitting ? "Submitting…" : "Submit review"}
          </button>
        </form>
      )}
    </div>
  );
}

// ==========================================
// PUBLIC PRODUCT REVIEWS
// ==========================================

export default function ProductReview({ product }) {
  const dispatch = useDispatch();
  const resource = useSelector(selectCustomerProductReviews);
  const reviewState = useSelector(selectCustomerReview);
  const auth = useSelector((state) => state.auth);
  const scrollRef = useRef(null);

  const customerId = getCustomerId(auth);
  const checkingAuth = !customerId && auth?.isAuthChecked === false;

  // Public review list is provided by the product-details API, then
  // updated by the existing paginated reviews endpoint.
  const data = resource.data || product.reviews;
  const items = data?.items || [];
  const pagination = data?.pagination;
  const loading = resource.status === "loading";

  const submittedHere =
    Boolean(customerId) &&
    reviewState.context?.customerId === customerId &&
    reviewState.context?.productId === product._id &&
    reviewState.submitStatus === "succeeded";

  // Use the backend's fresh summary while the public list reloads.
  const summary =
    submittedHere && resource.status !== "succeeded"
      ? reviewState.ratingSummary || data
      : data;

  const total = summary?.totalReviews || 0;
  const average = summary?.averageRating || 0;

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
            Based on {total} review{total === 1 ? "" : "s"}
          </p>
        </div>

        <div className="review-bars">
          {(summary?.distribution || []).map((row) => (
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

      {checkingAuth ? (
        <p className="pr-muted" role="status">
          Checking your account…
        </p>
      ) : customerId ? (
        <CustomerReviewForm
          key={`${customerId}:${product._id}`}
          customerId={customerId}
          product={product}
        />
      ) : (
        <div className="pr-write-panel pr-write-heading">
          <div>
            <h3>Write a review</h3>
            <p className="pr-muted">
              Sign in to share your product experience.
            </p>
          </div>
          <Link className="pr-button" to="/profile">
            Sign in
          </Link>
        </div>
      )}

      <div className="all-reviews-heading">
        <h2>All reviews</h2>
        <b>{total} reviews</b>
      </div>

      {resource.status === "failed" && (
        <div className="customer-view-error" role="alert">
          <p>{resource.error?.message || "Unable to load reviews."}</p>
          <button
            className="pr-secondary"
            type="button"
            onClick={() => changePage(pagination?.page || 1)}>
            Retry
          </button>
        </div>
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

                <ReviewImages images={review.reviewImages} />

                <footer>
                  <div className="review-avatar" aria-hidden="true">
                    C
                  </div>
                  <div>
                    <b>
                      {review.reviewSource === "Dummy"
                        ? "Sample customer (test)"
                        : "Customer"}
                    </b>
                    {review.reviewSource === "AdminEntered" && (
                      <span>Entered by staff on behalf of customer</span>
                    )}
                    {review.reviewSource !== "Dummy" &&
                      review.isVerifiedPurchase && (
                        <span>✓ Verified buyer</span>
                      )}
                  </div>
                </footer>
              </article>
            ))}
          </div>
        </div>
      ) : !loading && resource.status !== "failed" ? (
        <p className="customer-view-muted">No reviews yet.</p>
      ) : null}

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
