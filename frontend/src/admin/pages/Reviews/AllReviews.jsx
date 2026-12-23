import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Search,
  SlidersHorizontal,
  RefreshCw,
  Plus,
  Eye,
  EyeOff,
  X,
  Star,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  fetchAdminReviews,
  fetchAdminReviewDetails,
  createAdminReview,
  createAdminDummyReview,
  hideAdminReview,
  setAdminReviewFilters,
  setAdminReviewPage,
  resetAdminReviewFilters,
  clearAdminReviewDetails,
  clearAdminReviewMutation,
  selectAdminReviewQuery,
  selectAdminReviewList,
  selectAdminReviewDetails,
  selectAdminReviewMutation,
  selectAdminReviewDummyEnabled,
  selectAdminReviewRevision,
} from "../../../features/admin/review/adminReviewSlice";

import {
  searchReviewProductsAPI,
  searchReviewCustomersAPI,
  getReviewProductVariantsAPI,
} from "../../../features/admin/review/adminReviewAPI";

// Uses the existing Admin.css. Dedicated review styling can be added separately.

const grid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
  gap: 12,
};

const rowStyle = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  flexWrap: "wrap",
};

const errorText = (error) =>
  typeof error === "string"
    ? error
    : error?.message || "Unable to complete request.";

const recordId = (record) =>
  typeof record === "string" ? record : record?._id || "";
const recordName = (record, field) =>
  record?.[field] || recordId(record) || "—";

const formatDate = (value) => {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime())
    ? date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "—";
};

const sourceLabel = (source) =>
  ({
    Customer: "Customer",
    AdminEntered: "Staff-entered feedback",
    Dummy: "Sample (test only)",
  })[source || "Customer"] || source;

function Rating({ value }) {
  const rating = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  return (
    <span
      className="ar-rating"
      aria-label={rating + " out of 5 stars"}
      style={{ color: "#b36b00", whiteSpace: "nowrap" }}>
      {"★".repeat(rating)}
      {"☆".repeat(5 - rating)} {rating}/5
    </span>
  );
}

function StatusBadge({ value }) {
  const cls =
    value === "Approved"
      ? "active"
      : value === "Hidden" || value === "Rejected"
        ? "inactive"
        : "draft";
  return <span className={"ad-badge " + cls}>{value || "—"}</span>;
}

function ErrorMessage({ error }) {
  return error ? (
    <p className="ad-error" role="alert">
      {errorText(error)}
    </p>
  ) : null;
}

function Pagination({ pagination, busy, onPage }) {
  if (!pagination) return null;
  const page = Number(pagination.page) || 1;
  const totalPages = pagination.totalPages;
  return (
    <div
      className="ar-pagination"
      style={{
        ...rowStyle,
        justifyContent: "space-between",
        padding: "12px 16px",
      }}>
      <span className="ad-muted">
        {pagination.total != null ? pagination.total + " records · " : ""}
        Page {page}
        {totalPages != null ? " of " + Math.max(1, totalPages) : ""}
      </span>
      <div style={rowStyle}>
        <button
          type="button"
          aria-label="Previous page"
          disabled={busy || !pagination.hasPreviousPage}
          onClick={() => onPage(page - 1)}>
          <ChevronLeft size={17} />
        </button>
        <button
          type="button"
          aria-label="Next page"
          disabled={busy || !pagination.hasNextPage}
          onClick={() => onPage(page + 1)}>
          <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}

// Native dialog stays above the admin sidebar and handles focus trapping.
function Modal({ title, onClose, busy = false, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.showModal();
    return () => {
      if (element.open) element.close();
    };
  }, []);

  return (
    <dialog
      className="ar-dialog ad-modal"
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      style={{
        width: "min(760px, calc(100% - 24px))",
        maxWidth: 760,
        maxHeight: "88dvh",
        border: "1px solid #dedfe3",
        padding: 20,
        margin: "auto",
        color: "#333",
      }}>
      <div className="ad-heading">
        <h2 style={{ margin: 0 }}>{title}</h2>
        <button
          type="button"
          aria-label="Close dialog"
          disabled={busy}
          onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

// Search real records through the existing admin list endpoints.
// Selection is kept when changing pages; no hard-coded product/customer data.
function RecordPicker({ kind, selected, onSelect, disabled }) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState({ search: "", page: 1, retry: 0 });
  const [resource, setResource] = useState({
    loading: true,
    data: null,
    error: null,
  });

  const isProduct = kind === "product";
  const label = isProduct ? "Product" : "Customer";
  const nameField = isProduct ? "productName" : "userName";
  const searchAPI = isProduct
    ? searchReviewProductsAPI
    : searchReviewCustomersAPI;

  useEffect(() => {
    const controller = new AbortController();
    setResource({ loading: true, data: null, error: null });
    searchAPI(query.search, query.page, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted)
          setResource({ loading: false, data, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResource({ loading: false, data: null, error });
      });
    return () => controller.abort();
  }, [query, searchAPI]);

  return (
    <fieldset
      className="ar-picker"
      disabled={disabled}
      style={{
        minWidth: 0,
        border: "1px solid #e5e5e5",
        borderRadius: 9,
        padding: 12,
      }}>
      <legend>{label} (required)</legend>
      {selected && (
        <div style={{ ...rowStyle, justifyContent: "space-between" }}>
          <strong>{recordName(selected, nameField)}</strong>
          <button type="button" onClick={() => onSelect(null)}>
            Change
          </button>
        </div>
      )}
      {!selected && (
        <>
          <div className="ad-toolbar">
            <input
              aria-label={"Find " + label.toLowerCase()}
              value={input}
              maxLength={100}
              placeholder={
                isProduct ? "Product name or code" : "Customer name or email"
              }
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  setQuery((q) => ({
                    search: input.trim(),
                    page: 1,
                    retry: q.retry + 1,
                  }));
                }
              }}
            />
            <button
              type="button"
              onClick={() =>
                setQuery((q) => ({
                  search: input.trim(),
                  page: 1,
                  retry: q.retry + 1,
                }))
              }>
              <Search size={16} /> Search
            </button>
          </div>
          <ErrorMessage error={resource.error} />
          {resource.error && (
            <button
              type="button"
              onClick={() => setQuery((q) => ({ ...q, retry: q.retry + 1 }))}>
              Retry
            </button>
          )}
          {resource.loading ? (
            <p role="status">Loading {kind}s…</p>
          ) : (
            resource.data && (
              <>
                <div
                  className="ar-picker-results"
                  style={{
                    display: "grid",
                    gap: 6,
                    maxHeight: 220,
                    overflowY: "auto",
                    marginTop: 10,
                  }}>
                  {resource.data.items
                    .filter((item) => recordId(item))
                    .map((item) => (
                      <button
                        className="ar-picker-result"
                        key={recordId(item)}
                        type="button"
                        style={{
                          display: "block",
                          textAlign: "left",
                          overflowWrap: "anywhere",
                        }}
                        onClick={() => onSelect(item)}>
                        <strong>{recordName(item, nameField)}</strong>
                        <span className="ad-muted" style={{ display: "block" }}>
                          {isProduct
                            ? item.productCode
                            : item.userEmail || item.userMobile}
                        </span>
                      </button>
                    ))}
                  {!resource.data.items.length && (
                    <p className="ad-muted">No matching {kind}s.</p>
                  )}
                </div>
                <Pagination
                  pagination={resource.data.pagination}
                  busy={resource.loading}
                  onPage={(page) => setQuery((q) => ({ ...q, page }))}
                />
              </>
            )
          )}
        </>
      )}
    </fieldset>
  );
}

// CREATE REVIEW — customer feedback or clearly marked isolated test data.
function CreateReviewDialog({ dummyEnabled, onClose, onSuccess }) {
  const dispatch = useDispatch();
  const mutation = useSelector(selectAdminReviewMutation);
  const busy = mutation.status === "loading";
  const [product, setProduct] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [variantId, setVariantId] = useState("");
  const [variants, setVariants] = useState({
    items: [],
    loading: false,
    error: null,
  });
  const [variantRetry, setVariantRetry] = useState(0);
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [mode, setMode] = useState("real");
  const [files, setFiles] = useState([]);
  const [error, setError] = useState(null);
  const productId = recordId(product);
  const userId = recordId(customer);
  const dummy = mode === "dummy";

  useEffect(() => {
    setVariantId("");
    if (!productId) {
      setVariants({ items: [], loading: false, error: null });
      return;
    }
    const controller = new AbortController();
    setVariants({ items: [], loading: true, error: null });
    getReviewProductVariantsAPI(productId, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted)
          setVariants({ items, loading: false, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setVariants({ items: [], loading: false, error });
      });
    return () => controller.abort();
  }, [productId, variantRetry]);

  useEffect(() => {
    if (!dummyEnabled && mode === "dummy") setMode("real");
  }, [dummyEnabled, mode]);

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!productId || !userId || rating < 1) {
      setError("Select a product, customer and rating.");
      return;
    }
    if (dummy && !dummyEnabled) {
      setError("Test review mode is not enabled.");
      return;
    }
    if (!dummy && !confirmed) {
      setError("Confirm that this is feedback from the selected customer.");
      return;
    }

    const fields = {
      productId,
      userId,
      variantId,
      reviewRating: rating,
      reviewTitle: title.trim(),
      reviewComment: comment.trim(),
      ...(!dummy ? { confirmedCustomerFeedback: true } : {}),
    };
    const thunk = dummy ? createAdminDummyReview : createAdminReview;
    try {
      await dispatch(thunk({ fields, files })).unwrap();
      onSuccess(dummy ? "Test review created." : "Customer feedback recorded.");
    } catch (error) {
      setError(error);
    }
  };

  return (
    <Modal title="Create review" busy={busy} onClose={onClose}>
      <form onSubmit={submit}>
        <fieldset
          disabled={busy}
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          {dummyEnabled && (
            <label>
              Review type
              <select
                value={mode}
                onChange={(event) => {
                  setMode(event.target.value);
                  setConfirmed(false);
                }}>
                <option value="real">Real customer feedback</option>
                <option value="dummy">
                  Sample review (test database only)
                </option>
              </select>
            </label>
          )}
          {dummy ? (
            <p className="ad-muted">
              Use seeded test customers and products only. Sample reviews are
              labeled and must not be migrated into production.
            </p>
          ) : (
            <p className="ad-muted">
              Record actual feedback provided by the customer. Staff-entered
              reviews are identified as such; purchase verification is
              determined by the backend.
            </p>
          )}
          <div style={grid}>
            <RecordPicker
              kind="product"
              selected={product}
              disabled={busy}
              onSelect={(item) => {
                setProduct(item);
                setVariantId("");
                setConfirmed(false);
              }}
            />
            <RecordPicker
              kind="customer"
              selected={customer}
              disabled={busy}
              onSelect={(item) => {
                setCustomer(item);
                setConfirmed(false);
              }}
            />
          </div>

          <label>
            Product variant (optional)
            <select
              value={variantId}
              disabled={!productId || variants.loading}
              onChange={(event) => setVariantId(event.target.value)}>
              <option value="">
                {variants.loading
                  ? "Loading variants…"
                  : "Product-level review"}
              </option>
              {variants.items
                .filter((v) => recordId(v))
                .map((variant) => (
                  <option key={recordId(variant)} value={recordId(variant)}>
                    {variant.variantSKU || recordId(variant)}
                    {Array.isArray(variant.variantAttributes) &&
                    variant.variantAttributes.length
                      ? " · " +
                        variant.variantAttributes
                          .map((a) => String(a.value))
                          .join(" / ")
                      : ""}
                  </option>
                ))}
            </select>
          </label>
          <ErrorMessage error={variants.error} />
          {variants.error && (
            <button type="button" onClick={() => setVariantRetry((n) => n + 1)}>
              Retry variants
            </button>
          )}

          <fieldset
            style={{ border: 0, padding: 0, margin: "12px 0", minWidth: 0 }}>
            <legend>Rating (required)</legend>
            <div style={rowStyle} aria-label="Choose star rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  aria-label={n + " stars"}
                  aria-pressed={rating === n}
                  onClick={() => setRating(n)}
                  style={{ padding: 9, minHeight: 42 }}>
                  <Star
                    size={23}
                    fill={n <= rating ? "#f59e0b" : "none"}
                    color={n <= rating ? "#b36b00" : "#87909a"}
                  />
                </button>
              ))}
              <span>{rating ? rating + "/5" : "Select rating"}</span>
            </div>
          </fieldset>
          <label>
            Review title
            <input
              value={title}
              maxLength={150}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Short title"
            />
          </label>
          <label>
            Review comment
            <textarea
              value={comment}
              maxLength={2000}
              rows={4}
              onChange={(event) => setComment(event.target.value)}
            />
            <small className="ad-muted">{comment.length}/2000</small>
          </label>
          <label>
            Review photos (optional)
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={(event) => {
                const next = Array.from(event.target.files || []);
                if (
                  next.length > 5 ||
                  next.some(
                    (file) =>
                      file.size > 5 * 1024 * 1024 ||
                      ![
                        "image/jpeg",
                        "image/png",
                        "image/webp",
                        "image/avif",
                      ].includes(file.type),
                  )
                ) {
                  setError(
                    "Select up to five JPEG, PNG, WebP or AVIF images, each at most 5 MB.",
                  );
                  setFiles([]);
                  event.target.value = "";
                  return;
                }
                setFiles(next);
                setError(null);
              }}
            />
            <small className="ad-muted">Up to five images, 5 MB each.</small>
          </label>
          {files.length > 0 && (
            <ul>
              {files.map((f, i) => (
                <li key={i}>{f.name}</li>
              ))}
            </ul>
          )}
          {!dummy && (
            <label className="ad-check">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                required
              />
              I confirm this feedback came from the selected customer.
            </label>
          )}
        </fieldset>
        <ErrorMessage error={error || mutation.error} />
        <div style={{ ...rowStyle, justifyContent: "flex-end" }}>
          <button type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button
            className="ad-primary"
            type="submit"
            disabled={
              busy || !productId || !userId || !rating || (!dummy && !confirmed)
            }>
            {busy ? "Saving…" : dummy ? "Create test review" : "Save review"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ReviewDetailsDialog({ reviewId, onClose, onSuccess }) {
  const dispatch = useDispatch();
  const detail = useSelector(selectAdminReviewDetails);
  const mutation = useSelector(selectAdminReviewMutation);
  const revision = useSelector(selectAdminReviewRevision);
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [confirmHide, setConfirmHide] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState(null);
  const busy = mutation.status === "loading";

  useEffect(() => {
    const request = dispatch(
      fetchAdminReviewDetails({ reviewId, page, limit: 20 }),
    );
    return () => request.abort();
  }, [dispatch, reviewId, page, retry, revision]);

  const data = detail.reviewId === reviewId ? detail.data : null;
  const review = data?.review;
  const loading = detail.status === "loading";

  const submitHide = async (event) => {
    event.preventDefault();
    if (busy || !review || review._id !== reviewId || !reason.trim()) return;
    setError(null);
    try {
      await dispatch(
        hideAdminReview({ reviewId, reason: reason.trim() }),
      ).unwrap();
      setConfirmHide(false);
      setReason("");
      setPage(1);
      onSuccess("Review hidden successfully.");
    } catch (error) {
      setError(error);
    }
  };

  return (
    <Modal title="Review details" busy={busy} onClose={onClose}>
      <ErrorMessage error={detail.error} />
      {detail.status === "failed" && (
        <button type="button" onClick={() => setRetry((n) => n + 1)}>
          Retry
        </button>
      )}
      {loading && <p role="status">Loading review…</p>}
      {review && (
        <>
          <div style={{ ...rowStyle, justifyContent: "space-between" }}>
            <Rating value={review.reviewRating} />
            <StatusBadge value={review.reviewStatus} />
          </div>
          <h2 style={{ marginTop: 12 }}>
            {review.reviewTitle || "Untitled review"}
          </h2>
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {review.reviewComment || "No written comment."}
          </p>
          {review.reviewImages?.length > 0 && (
            <div className="ad-image-grid">
              {review.reviewImages.map((image, index) => (
                <a
                  key={image.publicId || index}
                  href={image.url}
                  target="_blank"
                  rel="noreferrer">
                  <img
                    src={image.url}
                    loading="lazy"
                    alt={"Review photo " + (index + 1)}
                  />
                </a>
              ))}
            </div>
          )}
          <div className="ad-subcard">
            {[
              ["Product", recordName(review.productId, "productName")],
              ["Product code", review.productId?.productCode || "—"],
              ["Variant SKU", recordName(review.variantId, "variantSKU")],
              ["Customer", recordName(review.userId, "userName")],
              ["Email", review.userId?.userEmail || "—"],
              ["Mobile", review.userId?.userMobile || "—"],
              ["Source", sourceLabel(review.reviewSource)],
              [
                "Purchase",
                review.isVerifiedPurchase && review.reviewSource !== "Dummy"
                  ? "Verified buyer"
                  : "Not verified",
              ],
              ["Submitted by", recordName(review.submittedBy, "userName")],
              ["Created", formatDate(review.createdAt)],
              ["Order", recordId(review.orderId) || "—"],
              ["Moderated by", recordName(review.moderatedBy, "userName")],
              ["Moderated at", formatDate(review.moderatedAt)],
              ["Moderation reason", review.moderationReason || "—"],
              ["Review ID", review._id],
            ].map(([label, value]) => (
              <div className="ad-line" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>

          {review.reviewStatus !== "Hidden" && !confirmHide && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmHide(true)}>
              <EyeOff size={17} /> Hide review
            </button>
          )}
          {confirmHide && review.reviewStatus !== "Hidden" && (
            <form className="ad-subcard" onSubmit={submitHide}>
              <h2>Hide this review?</h2>
              <p>
                This removes it from public reviews and rating calculations. The
                moderation record is retained.
              </p>
              <label>
                Reason
                <textarea
                  value={reason}
                  maxLength={500}
                  required
                  rows={3}
                  disabled={busy}
                  onChange={(event) => setReason(event.target.value)}
                />
                <small className="ad-muted">{reason.length}/500</small>
              </label>
              <ErrorMessage error={error || mutation.error} />
              <div style={rowStyle}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setConfirmHide(false);
                    setError(null);
                  }}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ad-primary"
                  disabled={busy || !reason.trim()}>
                  {busy ? "Hiding…" : "Confirm hide"}
                </button>
              </div>
            </form>
          )}

          <div className="ad-subcard">
            <h2>Moderation history</h2>
            {data.history?.length ? (
              data.history.map((entry) => (
                <article
                  key={entry._id}
                  style={{ borderBottom: "1px solid #eee", padding: "10px 0" }}>
                  <strong>
                    {entry.action === "Created"
                      ? "Review created"
                      : "Status changed"}
                  </strong>
                  <p style={{ margin: "4px 0" }}>
                    {entry.previousStatus ? entry.previousStatus + " → " : ""}
                    {entry.newStatus}
                  </p>
                  {entry.reason && (
                    <p
                      style={{
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                      }}>
                      {entry.reason}
                    </p>
                  )}
                  <small className="ad-muted">
                    {recordName(entry.performedBy, "userName")} ·{" "}
                    {formatDate(entry.createdAt)}
                  </small>
                </article>
              ))
            ) : (
              <p className="ad-muted">No moderation history.</p>
            )}
            <Pagination
              pagination={data.historyPagination}
              busy={loading || busy}
              onPage={setPage}
            />
          </div>
        </>
      )}
    </Modal>
  );
}

function FiltersDialog({ query, onClose, onApply, onReset }) {
  const [draft, setDraft] = useState({ ...query });
  const [error, setError] = useState(null);
  const update = (event) =>
    setDraft((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  return (
    <Modal title="Review filters" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (
            [draft.productId, draft.userId].some(
              (id) => id.trim() && !/^[a-f0-9]{24}$/i.test(id.trim()),
            )
          ) {
            setError(
              "Product and customer IDs must be valid 24-character IDs.",
            );
            return;
          }
          onApply(draft);
        }}>
        <div style={grid}>
          <label>
            Status
            <select name="status" value={draft.status} onChange={update}>
              <option value="">All statuses</option>
              {["Approved", "Hidden", "Pending", "Rejected"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Source
            <select name="source" value={draft.source} onChange={update}>
              <option value="">All sources</option>
              {["Customer", "AdminEntered", "Dummy"].map((s) => (
                <option key={s} value={s}>
                  {sourceLabel(s)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Rating
            <select name="rating" value={draft.rating} onChange={update}>
              <option value="">All ratings</option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} stars
                </option>
              ))}
            </select>
          </label>
          <label>
            Product ID (optional)
            <input
              name="productId"
              value={draft.productId}
              maxLength={24}
              onChange={update}
            />
          </label>
          <label>
            Customer ID (optional)
            <input
              name="userId"
              value={draft.userId}
              maxLength={24}
              onChange={update}
            />
          </label>
        </div>
        <ErrorMessage error={error} />
        <div style={{ ...rowStyle, justifyContent: "space-between" }}>
          <button type="button" onClick={onReset}>
            Reset all
          </button>
          <button type="submit" className="ad-primary">
            Apply filters
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ==========================================
// MAIN ADMIN REVIEW PAGE
// ==========================================

// Keep the original header inside its horizontally scrolling table.
function StickyReviewHeader({ children }) {
  const ref = useRef(null);

  useEffect(() => {
    const header = ref.current;
    const table = header.closest("table");
    const topbar = table.closest(".ad-root")?.querySelector(".ad-header");
    const mobile = window.matchMedia("(max-width: 800px)");
    let frame = 0;

    function update() {
      frame = 0;
      if (mobile.matches || !header.offsetHeight) {
        header.style.removeProperty("transform");
        return;
      }

      let top = 0;
      if (
        topbar &&
        ["sticky", "fixed"].includes(getComputedStyle(topbar).position)
      ) {
        const bar = topbar.getBoundingClientRect();
        if (bar.top <= 0) top = Math.max(0, bar.bottom);
      }
      const bounds = table.getBoundingClientRect();
      const distance = Math.min(
        Math.max(0, top - bounds.top),
        Math.max(0, bounds.height - header.offsetHeight),
      );
      const transform = distance ? `translateY(${distance}px)` : "";
      if (header.style.transform !== transform)
        header.style.transform = transform;
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    const observer = new ResizeObserver(schedule);
    observer.observe(table);
    observer.observe(header);
    observer.observe(table.parentElement);
    const page = table.closest(".ar-page");
    if (page) observer.observe(page);
    if (topbar) observer.observe(topbar);

    window.addEventListener("scroll", schedule, {
      capture: true,
      passive: true,
    });
    window.addEventListener("resize", schedule);
    update();

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.cancelAnimationFrame(frame);
      header.style.removeProperty("transform");
    };
  }, []);

  return <thead ref={ref}>{children}</thead>;
}

export default function AllReviews() {
  const dispatch = useDispatch();
  const query = useSelector(selectAdminReviewQuery);
  const list = useSelector(selectAdminReviewList);
  const mutation = useSelector(selectAdminReviewMutation);
  const dummyEnabled = useSelector(selectAdminReviewDummyEnabled);
  const revision = useSelector(selectAdminReviewRevision);
  const [search, setSearch] = useState(query.search);
  const [refresh, setRefresh] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [reviewId, setReviewId] = useState(null);
  const [notice, setNotice] = useState("");
  const loading = list.status === "loading";
  const busy = mutation.status === "loading";
  const items = list.data?.items || [];
  const pagination = list.data?.pagination;
  const filterCount = [
    "status",
    "source",
    "rating",
    "productId",
    "userId",
  ].filter((key) => query[key] !== "" && query[key] != null).length;

  useEffect(() => {
    const request = dispatch(fetchAdminReviews());
    return () => request.abort();
  }, [dispatch, query, revision, refresh]);

  useEffect(() => {
    setSearch(query.search);
  }, [query.search]);

  const closeDetails = () => {
    if (busy) return;
    setReviewId(null);
    dispatch(clearAdminReviewDetails());
    dispatch(clearAdminReviewMutation());
  };

  const closeCreate = () => {
    if (busy) return;
    setShowCreate(false);
    dispatch(clearAdminReviewMutation());
  };

  const openDetails = (id) => {
    dispatch(clearAdminReviewDetails());
    dispatch(clearAdminReviewMutation());
    setNotice("");
    setReviewId(id);
  };

  return (
    <section className="ar-page">
      <style>{`
        @media (min-width: 801px) {
          .ad-root .ar-page .ar-table > thead {
            position: relative;
            z-index: 3;
            background: #f7f9fb;
            box-shadow: 0 2px 5px rgba(15, 23, 42, .08);
          }
        }
      `}</style>
      <div className="ad-heading">
        <div>
          <h1>Product reviews</h1>
          <p className="ad-muted">
            Manage customer feedback and review visibility.
          </p>
        </div>
        <button
          type="button"
          className="ad-primary"
          disabled={busy}
          onClick={() => {
            dispatch(clearAdminReviewMutation());
            setNotice("");
            setShowCreate(true);
          }}>
          <Plus size={18} /> Create review
        </button>
      </div>

      {notice && (
        <div className="ad-card" role="status" style={{ color: "#17643b" }}>
          {notice}
        </div>
      )}
      {dummyEnabled && (
        <p className="ad-muted" role="status">
          Test database mode is enabled.
        </p>
      )}

      <div className="ad-card">
        <form
          className="ad-toolbar ar-toolbar"
          style={{ alignItems: "center" }}
          onSubmit={(event) => {
            event.preventDefault();
            dispatch(setAdminReviewFilters({ search }));
          }}>
          <input
            aria-label="Search review text"
            maxLength={100}
            placeholder="Search review title or comment…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <button type="submit">
            <Search size={17} /> Search
          </button>
          <button type="button" onClick={() => setShowFilters(true)}>
            <SlidersHorizontal size={17} /> Filters
            {filterCount ? " (" + filterCount + ")" : ""}
          </button>
          <button
            type="button"
            title="Refresh reviews"
            aria-label="Refresh reviews"
            disabled={loading}
            onClick={() => setRefresh((n) => n + 1)}>
            <RefreshCw size={17} />
          </button>
          <select
            aria-label="Sort reviews"
            value={query.sort}
            onChange={(event) =>
              dispatch(setAdminReviewFilters({ sort: event.target.value }))
            }>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="highest">Highest rating</option>
            <option value="lowest">Lowest rating</option>
          </select>
        </form>
        <div
          style={{
            ...rowStyle,
            justifyContent: "space-between",
            marginTop: 12,
          }}>
          <span className="ad-muted">
            {pagination ? pagination.total + " matching reviews" : "Reviews"}
          </span>
          <label style={{ ...rowStyle, margin: 0 }}>
            Rows
            <select
              style={{ width: "auto" }}
              value={query.limit}
              onChange={(event) =>
                dispatch(
                  setAdminReviewFilters({ limit: Number(event.target.value) }),
                )
              }>
              {[10, 20, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
        <ErrorMessage error={list.error} />
        {list.status === "failed" && (
          <button type="button" onClick={() => setRefresh((n) => n + 1)}>
            Retry
          </button>
        )}
      </div>

      <div className="ad-card ad-table-card" aria-busy={loading}>
        {loading && (
          <p className="ad-empty" role="status">
            Loading reviews…
          </p>
        )}
        {!loading && list.status === "succeeded" && !items.length && (
          <div className="ad-empty">
            <strong>No reviews found.</strong>
            {query.search || filterCount ? (
              <p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    dispatch(resetAdminReviewFilters());
                  }}>
                  Clear filters
                </button>
              </p>
            ) : null}
          </div>
        )}
        {items.length > 0 && (
          <table className="ar-table">
            <StickyReviewHeader>
              <tr>
                {[
                  "Product",
                  "Customer",
                  "Review",
                  "Rating",
                  "Source",
                  "Status",
                  "Created",
                  "Actions",
                ].map((label) => (
                  <th scope="col" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </StickyReviewHeader>
            <tbody>
              {items.map((review) => (
                <tr key={review._id}>
                  <td data-label="Product">
                    <div>
                      <strong>
                        {recordName(review.productId, "productName")}
                      </strong>
                      {review.productId?.productCode && (
                        <div className="ad-muted">
                          {review.productId.productCode}
                        </div>
                      )}
                      {review.variantId?.variantSKU && (
                        <div className="ad-muted">
                          {review.variantId.variantSKU}
                        </div>
                      )}
                    </div>
                  </td>
                  <td data-label="Customer">
                    <div>
                      <strong>{recordName(review.userId, "userName")}</strong>
                      {review.userId?.userEmail && (
                        <div className="ad-muted">
                          {review.userId.userEmail}
                        </div>
                      )}
                      {review.isVerifiedPurchase &&
                        review.reviewSource !== "Dummy" && (
                          <span className="ad-badge active">Verified</span>
                        )}
                    </div>
                  </td>
                  <td data-label="Review" style={{ maxWidth: 320 }}>
                    <div style={{ overflowWrap: "anywhere", minWidth: 0 }}>
                      <strong>{review.reviewTitle || "Untitled review"}</strong>
                      <div className="ad-muted">
                        {(review.reviewComment || "No comment").slice(0, 100)}
                        {review.reviewComment?.length > 100 ? "…" : ""}
                      </div>
                      {review.reviewImages?.length > 0 && (
                        <small>{review.reviewImages.length} photo(s)</small>
                      )}
                    </div>
                  </td>
                  <td data-label="Rating">
                    <Rating value={review.reviewRating} />
                  </td>
                  <td data-label="Source">
                    {sourceLabel(review.reviewSource)}
                  </td>
                  <td data-label="Status">
                    <StatusBadge value={review.reviewStatus} />
                  </td>
                  <td data-label="Created">{formatDate(review.createdAt)}</td>
                  <td data-label="Actions">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => openDetails(review._id)}
                      aria-label={
                        "View review for " +
                        recordName(review.productId, "productName")
                      }>
                      <Eye size={16} /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pagination
          pagination={pagination}
          busy={loading}
          onPage={(page) => dispatch(setAdminReviewPage(page))}
        />
      </div>

      {showFilters && (
        <FiltersDialog
          query={query}
          onClose={() => setShowFilters(false)}
          onApply={(filters) => {
            dispatch(setAdminReviewFilters(filters));
            setShowFilters(false);
          }}
          onReset={() => {
            setSearch("");
            dispatch(resetAdminReviewFilters());
            setShowFilters(false);
          }}
        />
      )}
      {showCreate && (
        <CreateReviewDialog
          dummyEnabled={dummyEnabled}
          onClose={closeCreate}
          onSuccess={(message) => {
            setShowCreate(false);
            setNotice(message);
            dispatch(clearAdminReviewMutation());
          }}
        />
      )}
      {reviewId && (
        <ReviewDetailsDialog
          key={reviewId}
          reviewId={reviewId}
          onClose={closeDetails}
          onSuccess={(message) => {
            setNotice(message);
            dispatch(clearAdminReviewMutation());
          }}
        />
      )}
    </section>
  );
}
