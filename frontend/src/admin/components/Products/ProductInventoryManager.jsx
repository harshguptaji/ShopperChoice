
import {
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";

import {
  Package,
  Boxes,
  LockKeyhole,
  Warehouse,
  Plus,
  Minus,
  History,
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  X,
} from "lucide-react";

import {
  getProductByIdAPI,
  adjustStockAPI,
  getInventoryHistoryAPI,
} from "../../../features/admin/products/adminProductAPI";

import "../../styling/Products.css";

// ==========================================
// CONSTANTS
// ==========================================

const PAGE_SIZE = 20;

const TRANSACTION_LABELS = {
  OpeningStock: "Opening Stock",
  StockIn: "Stock In",
  StockOut: "Stock Out",
  OrderReserved: "Order Reserved",
  ReservationReleased: "Reservation Released",
  OrderCompleted: "Order Completed",
  OrderReturned: "Order Returned",
  Damaged: "Damaged Stock",
  ManualAdjustment: "Manual Adjustment",
};

const formatNumber = (value) =>
  new Intl.NumberFormat("en-IN").format(
    Number(value ?? 0),
  );

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
};

const getError = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Something went wrong";

const getAvailableStock = (variant) =>
  (variant?.variantStock ?? 0) -
  (variant?.variantReservedStock ?? 0);

const getVariantName = (variant) =>
  variant?.variantName ||
  variant?.variantSKU ||
  "Unnamed variant";

const getId = (value) =>
  typeof value === "object"
    ? value?._id
    : value;

const signedNumber = (value) => {
  const number = Number(value ?? 0);

  return number > 0
    ? `+${formatNumber(number)}`
    : formatNumber(number);
};

// ==========================================
// STOCK STATUS
// ==========================================

const getStockStatus = (variant) => {
  if (variant.variantStatus === "Archived") {
    return {
      label: "Archived",
      type: "archived",
    };
  }

  const available = getAvailableStock(variant);

  if (available <= 0) {
    return {
      label: "Out of Stock",
      type: "out",
    };
  }

  if (
    available <=
    (variant.variantLowStockThreshold ?? 5)
  ) {
    return {
      label: "Low Stock",
      type: "low",
    };
  }

  return {
    label: "In Stock",
    type: "available",
  };
};

// ==========================================
// STOCK STATUS BADGE
// ==========================================

const StockBadge = ({ variant }) => {
  const status = getStockStatus(variant);

  return (
    <span
      className={
        `ad-prod-stock-badge ` +
        `ad-prod-stock-${status.type}`
      }
    >
      <span className="ad-prod-status-dot" />

      {status.label}
    </span>
  );
};

// ==========================================
// STATISTICS CARD
// ==========================================

const StatCard = ({
  label,
  value,
  icon: Icon,
  type = "default",
  description,
}) => (
  <div
    className={
      `ad-prod-inventory-stat ` +
      `ad-prod-inventory-stat-${type}`
    }
  >
    <div className="ad-prod-inventory-stat-icon">
      <Icon size={23} />
    </div>

    <div>
      <span>{label}</span>

      <strong>{formatNumber(value)}</strong>

      {description && (
        <small>{description}</small>
      )}
    </div>
  </div>
);

// ==========================================
// CENTERED STOCK MODAL
// ==========================================

const StockModal = ({
  title,
  busy,
  onClose,
  children,
}) => {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="ad-prod-modal ad-prod-stock-modal"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();

        if (!busy) {
          onClose();
        }
      }}
    >
      <div className="ad-prod-modal-header">
        <h2>{title}</h2>

        <button
          type="button"
          className="ad-prod-icon-btn"
          disabled={busy}
          aria-label="Close stock adjustment"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      {children}
    </dialog>
  );
};

// ==========================================
// MAIN COMPONENT
// ==========================================

const ProductInventoryManager = ({
  productId,
  onRefresh,
}) => {
  const generation = useRef(0);

  const historyRequest = useRef(0);

  const mutationLock = useRef(false);

  const retryRequest = useRef(null);

  const [product, setProduct] = useState(null);

  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const [reloadKey, setReloadKey] = useState(0);

  // Inventory history state

  const [history, setHistory] = useState([]);

  const [historyLoading, setHistoryLoading] =
    useState(false);

  const [historyError, setHistoryError] =
    useState("");

  const [historyVersion, setHistoryVersion] =
    useState(0);

  const [page, setPage] = useState(1);

  const [variantFilter, setVariantFilter] =
    useState("");

  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  // Stock adjustment state

  const [modal, setModal] = useState(null);

  const [quantity, setQuantity] = useState("");

  const [reason, setReason] = useState("");

  const [modalError, setModalError] =
    useState("");

  const [uncertainOutcome, setUncertainOutcome] =
    useState(false);

  // ========================================
  // LOAD PRODUCT INVENTORY
  // ========================================

  useEffect(() => {
    const request = ++generation.current;

    const loadProduct = async () => {
      setLoading(true);
      setProduct(null);
      setError("");
      setSuccess("");
      setModal(null);
      setModalError("");
      setPage(1);
      setVariantFilter("");
      setHistory([]);
      setUncertainOutcome(false);

      retryRequest.current = null;

      try {
        const response =
          await getProductByIdAPI(productId);

        if (generation.current !== request) {
          return;
        }

        setProduct(response.data);
      } catch (err) {
        if (generation.current === request) {
          setError(getError(err));
        }
      } finally {
        if (generation.current === request) {
          setLoading(false);
        }
      }
    };

    loadProduct();

    return () => {
      generation.current += 1;
    };
  }, [productId, reloadKey]);

  // ========================================
  // LOAD INVENTORY TRANSACTIONS
  // ========================================

  const loadHistory = useCallback(async () => {
    const request = ++historyRequest.current;

    setHistoryLoading(true);
    setHistoryError("");
    setHistory([]);

    try {
      const filters = {
        page,
        limit: PAGE_SIZE,
      };

      if (variantFilter) {
        filters.variantId = variantFilter;
      }

      const response =
        await getInventoryHistoryAPI(
          productId,
          filters,
        );

      if (historyRequest.current !== request) {
        return;
      }

      const data = response.data;

      const nextPagination =
        data.pagination || {
          page,
          limit: PAGE_SIZE,
          total: 0,
          totalPages: 0,
        };

      setHistory(data.items || []);
      setPagination(nextPagination);

      // Handle pages that no longer exist.

      if (
        nextPagination.totalPages > 0 &&
        page > nextPagination.totalPages
      ) {
        setPage(nextPagination.totalPages);
      }
    } catch (err) {
      if (historyRequest.current === request) {
        setHistoryError(getError(err));
      }
    } finally {
      if (historyRequest.current === request) {
        setHistoryLoading(false);
      }
    }
  }, [productId, page, variantFilter]);

  useEffect(() => {
    if (loading || !product) return;

    loadHistory();

    return () => {
      historyRequest.current += 1;
    };
  }, [
    loadHistory,
    historyVersion,
    loading,
    product,
  ]);

  // ========================================
  // DERIVED INVENTORY DATA
  // ========================================

  const variants = product?.variants || [];

  const nonArchivedVariants = variants.filter(
    (variant) =>
      variant.variantStatus !== "Archived",
  );

  const activeVariants = variants.filter(
    (variant) =>
      variant.variantStatus === "Active",
  );

  const physicalStock =
    nonArchivedVariants.reduce(
      (total, variant) =>
        total + (variant.variantStock ?? 0),
      0,
    );

  const reservedStock =
    nonArchivedVariants.reduce(
      (total, variant) =>
        total +
        (variant.variantReservedStock ?? 0),
      0,
    );

  const availableStock =
    physicalStock - reservedStock;

  // Only active variants contribute to the
  // product's active-variant stock summary.

  const activeAvailableStock =
    activeVariants.reduce(
      (total, variant) =>
        total + getAvailableStock(variant),
      0,
    );

  const lowStockVariants =
    activeVariants.filter((variant) => {
      const available =
        getAvailableStock(variant);

      return (
        available > 0 &&
        available <=
          (variant.variantLowStockThreshold ?? 5)
      );
    }).length;

  const outOfStockVariants =
    activeVariants.filter(
      (variant) =>
        getAvailableStock(variant) <= 0,
    ).length;

  const archived =
    product?.productStatus === "Archived";

  // ========================================
  // STOCK ADJUSTMENT PREVIEW
  // ========================================

  const selectedVariant = modal?.variant;

  const currentStock =
    selectedVariant?.variantStock ?? 0;

  const currentReserved =
    selectedVariant?.variantReservedStock ?? 0;

  const enteredQuantity = Number(quantity);

  const validQuantity =
    quantity.trim() !== "" &&
    Number.isSafeInteger(enteredQuantity) &&
    enteredQuantity > 0;

  const stockChange = validQuantity
    ? modal?.type === "remove"
      ? -enteredQuantity
      : enteredQuantity
    : 0;

  const projectedStock =
    currentStock + stockChange;

  const projectedAvailable =
    projectedStock - currentReserved;

  const validAdjustment =
    validQuantity &&
    Number.isSafeInteger(projectedStock) &&
    projectedStock >= currentReserved;

  // ========================================
  // OPEN STOCK ADJUSTMENT MODAL
  // ========================================

  const openAdjustment = (variant, type) => {
    if (
      busy ||
      archived ||
      variant.variantStatus === "Archived"
    ) {
      return;
    }

    retryRequest.current = null;

    setQuantity("");
    setReason("");
    setModalError("");
    setUncertainOutcome(false);

    setModal({
      type,
      variant,
    });
  };

  const closeModal = () => {
    if (busy || mutationLock.current) {
      return;
    }

    // Do not discard the retry key while
    // the previous outcome is uncertain.

    if (uncertainOutcome) {
      setModalError(
        "The previous adjustment may have been saved. Retry the same request before closing.",
      );

      return;
    }

    retryRequest.current = null;

    setModal(null);
    setQuantity("");
    setReason("");
    setModalError("");
  };

  // ========================================
  // REFRESH PRODUCT AFTER STOCK UPDATE
  // ========================================

  const refreshProduct = async (request) => {
    const response =
      await getProductByIdAPI(productId);

    if (generation.current !== request) {
      return;
    }

    setProduct(response.data);

    if (typeof onRefresh === "function") {
      try {
        await onRefresh(response.data);
      } catch {
        if (generation.current === request) {
          setError(
            "Stock was updated, but the parent page could not refresh.",
          );
        }
      }
    }
  };

  // ========================================
  // SUBMIT STOCK ADJUSTMENT
  // ========================================

  const handleAdjustment = async (event) => {
    event.preventDefault();

    if (
      mutationLock.current ||
      busy ||
      archived ||
      !modal
    ) {
      return;
    }

    const trimmedReason = reason.trim();

    let payload;

    if (
      uncertainOutcome &&
      retryRequest.current
    ) {
      // Retry exactly the same adjustment.
      // Never generate a new key for this retry.

      payload = retryRequest.current.payload;
    } else {
      if (!validAdjustment) {
        setModalError(
          "Enter a valid quantity. Stock cannot be reduced below reserved stock.",
        );

        return;
      }

      if (
        !trimmedReason ||
        trimmedReason.length > 500
      ) {
        setModalError(
          "An adjustment reason of 1–500 characters is required.",
        );

        return;
      }

      const signature = JSON.stringify({
        productId,
        variantId: modal.variant._id,
        stockChange,
        reason: trimmedReason,
      });

      // Reuse the key when retrying an
      // unchanged adjustment.

      if (
        retryRequest.current?.signature ===
        signature
      ) {
        payload =
          retryRequest.current.payload;
      } else {
        payload = {
          stockChange,
          reason: trimmedReason,
          idempotencyKey:
            crypto.randomUUID(),
        };

        retryRequest.current = {
          signature,
          payload,
        };
      }
    }

    mutationLock.current = true;

    const request = generation.current;

    setBusy(true);
    setModalError("");
    setError("");
    setSuccess("");

    try {
      await adjustStockAPI(
        productId,
        modal.variant._id,
        payload,
      );

      if (generation.current !== request) {
        return;
      }

      retryRequest.current = null;

      setUncertainOutcome(false);
      setModal(null);
      setQuantity("");
      setReason("");

      setSuccess(
        payload.stockChange > 0
          ? `${payload.stockChange} units added successfully`
          : `${Math.abs(payload.stockChange)} units removed successfully`,
      );

      setPage(1);

      try {
        await refreshProduct(request);

        setHistoryVersion(
          (previous) => previous + 1,
        );
      } catch {
        if (generation.current === request) {
          setError(
            "Stock adjustment was saved, but refreshing failed. Reload before making another adjustment.",
          );

          // Prevent further mutations with
          // outdated inventory information.

          setProduct(null);
        }
      }
    } catch (err) {
      if (generation.current !== request) {
        return;
      }

      const status =
        err.status ||
        err.response?.status;

      // A network error or server error may
      // occur after the database commits.

      const unknown =
        uncertainOutcome ||
        !status ||
        status >= 500;

      setUncertainOutcome(unknown);

      setModalError(
        unknown
          ? "The adjustment outcome could not be confirmed. Retry the same request without changing its quantity or reason."
          : getError(err),
      );
    } finally {
      mutationLock.current = false;
      setBusy(false);
    }
  };

  // ========================================
  // TRANSACTION HELPERS
  // ========================================

  const findTransactionVariant = (transaction) =>
    variants.find(
      (variant) =>
        String(variant._id) ===
        String(getId(transaction.variantId)),
    );

  const hasPreviousPage = page > 1;

  const hasNextPage =
    page < pagination.totalPages;

  // ========================================
  // LOADING AND ERROR STATES
  // ========================================

  if (loading) {
    return (
      <div className="ad-prod-inventory-manager">
        <div className="ad-prod-empty">
          <LoaderCircle
            size={34}
            className="ad-prod-spin"
          />

          <h3>Loading inventory...</h3>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="ad-prod-inventory-manager">
        <div className="ad-prod-empty">
          <AlertCircle size={34} />

          <h3>Unable to load inventory</h3>

          <p>{error}</p>

          <button
            type="button"
            className="ad-prod-secondary"
            disabled={busy}
            onClick={() =>
              setReloadKey(
                (previous) => previous + 1,
              )
            }
          >
            <RefreshCw size={16} />
            Reload Inventory
          </button>
        </div>
      </div>
    );
  }

  // ========================================
  // MAIN RENDER
  // ========================================

  return (
    <div className="ad-prod-inventory-manager">

      {/* HEADER */}

      <div className="ad-prod-section-heading">
        <div>
          <h2>Inventory Management</h2>

          <p>
            Manage product stock and track
            inventory movements.
          </p>
        </div>

        <button
          type="button"
          className="ad-prod-secondary"
          disabled={busy || uncertainOutcome}
          onClick={() =>
            setReloadKey(
              (previous) => previous + 1,
            )
          }
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* STATISTICS */}

      <div className="ad-prod-inventory-stats">

        <StatCard
          label="Physical Stock"
          value={physicalStock}
          icon={Warehouse}
          description="Total physical units"
        />

        <StatCard
          label="Reserved Stock"
          value={reservedStock}
          icon={LockKeyhole}
          type="reserved"
          description="Allocated to orders"
        />

        <StatCard
          label="Available Stock"
          value={availableStock}
          icon={Boxes}
          type="available"
          description="All non-archived variants"
        />

        <StatCard
          label="Active Available Stock"
          value={activeAvailableStock}
          icon={Package}
          type="available"
          description="Active variants only"
        />

        <StatCard
          label="Low Stock Variants"
          value={lowStockVariants}
          icon={AlertCircle}
          type="low"
          description="Active variants below or at threshold"
        />

        <StatCard
          label="Out of Stock Variants"
          value={outOfStockVariants}
          icon={Package}
          type="out"
          description="Active variants with no available stock"
        />

      </div>

      {/* MESSAGES */}

      {error && (
        <div
          className="ad-prod-error"
          role="alert"
        >
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {success && (
        <div
          className="ad-prod-success"
          role="status"
        >
          <CheckCircle2 size={17} />
          {success}
        </div>
      )}

      {archived && (
        <div className="ad-prod-notice">
          <LockKeyhole size={17} />

          Archived product inventory is read-only.
        </div>
      )}

      {/* ==================================
          VARIANT STOCK TABLE
      ================================== */}

      <section className="ad-prod-form-section">

        <div className="ad-prod-section-heading">
          <div>
            <h2>Variant Inventory</h2>

            <p>
              Physical, reserved and available
              stock for each variant.
            </p>
          </div>
        </div>

        <div className="ad-prod-table-wrap">
          <table className="ad-prod-table ad-prod-stock-table">

            <thead>
              <tr>
                <th>Variant / SKU</th>
                <th>Variant Status</th>
                <th>Physical</th>
                <th>Reserved</th>
                <th>Available</th>
                <th>Threshold</th>
                <th>Stock Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {variants.map((variant) => {
                const available =
                  getAvailableStock(variant);

                const readOnly =
                  archived ||
                  variant.variantStatus ===
                    "Archived";

                return (
                  <tr key={variant._id}>

                    <td>
                      <div className="ad-prod-cell-stack">
                        <strong>
                          {getVariantName(variant)}
                        </strong>

                        <span>
                          {variant.variantSKU}
                        </span>

                        {(variant.variantAttributes || [])
                          .map((item) => (
                            <span
                              key={String(
                                getId(item.attributeId),
                              )}
                            >
                              {String(item.value)}
                            </span>
                          ))}
                      </div>
                    </td>

                    <td>
                      <span
                        className={
                          "ad-prod-status " +
                          "ad-prod-status-" +
                          variant.variantStatus.toLowerCase()
                        }
                      >
                        {variant.variantStatus}
                      </span>
                    </td>

                    <td>
                      <strong>
                        {formatNumber(
                          variant.variantStock,
                        )}
                      </strong>
                    </td>

                    <td>
                      <span className="ad-prod-stock-reserved-value">
                        {formatNumber(
                          variant.variantReservedStock,
                        )}
                      </span>
                    </td>

                    <td>
                      <strong className="ad-prod-stock-available-value">
                        {formatNumber(available)}
                      </strong>
                    </td>

                    <td>
                      {formatNumber(
                        variant.variantLowStockThreshold,
                      )}
                    </td>

                    <td>
                      <StockBadge variant={variant} />
                    </td>

                    <td>
                      {readOnly ? (
                        <span>Read-only</span>
                      ) : (
                        <div className="ad-prod-actions">

                          <button
                            type="button"
                            className="ad-prod-stock-add"
                            disabled={busy}
                            onClick={() =>
                              openAdjustment(
                                variant,
                                "add",
                              )
                            }
                          >
                            <Plus size={15} />
                            Add
                          </button>

                          <button
                            type="button"
                            className="ad-prod-stock-remove"
                            disabled={
                              busy || available <= 0
                            }
                            onClick={() =>
                              openAdjustment(
                                variant,
                                "remove",
                              )
                            }
                          >
                            <Minus size={15} />
                            Remove
                          </button>

                        </div>
                      )}
                    </td>

                  </tr>
                );
              })}

              {!variants.length && (
                <tr>
                  <td colSpan={8}>
                    No variants available.
                  </td>
                </tr>
              )}

            </tbody>

          </table>
        </div>

      </section>

      {/* ==================================
          INVENTORY TRANSACTION HISTORY
      ================================== */}

      <section className="ad-prod-form-section">

        <div className="ad-prod-section-heading">
          <div>
            <h2>
              <History size={19} />
              Inventory History
            </h2>

            <p>
              Complete record of inventory
              movements.
            </p>
          </div>

          <button
            type="button"
            className="ad-prod-secondary"
            disabled={historyLoading || busy}
            onClick={loadHistory}
          >
            <RefreshCw size={16} />
            Refresh History
          </button>
        </div>

        {/* HISTORY FILTERS */}

        <div className="ad-prod-inventory-filters">

          <div className="ad-prod-field">
            <label htmlFor="inventory-variant-filter">
              Filter by Variant
            </label>

            <select
              id="inventory-variant-filter"
              value={variantFilter}
              disabled={busy}
              onChange={(event) => {
                setVariantFilter(
                  event.target.value,
                );

                setPage(1);
              }}
            >
              <option value="">
                All Variants
              </option>

              {variants.map((variant) => (
                <option
                  key={variant._id}
                  value={variant._id}
                >
                  {getVariantName(variant)}
                  {" — "}
                  {variant.variantSKU}
                </option>
              ))}
            </select>
          </div>

        </div>

        {historyError && (
          <div className="ad-prod-error">
            <AlertCircle size={17} />
            {historyError}
          </div>
        )}

        {historyLoading ? (
          <div className="ad-prod-empty">
            <LoaderCircle
              size={28}
              className="ad-prod-spin"
            />

            <p>Loading transactions...</p>
          </div>
        ) : !historyError ? (
          <>
            <div className="ad-prod-table-wrap">

              <table className="ad-prod-table ad-prod-history-table">

                <thead>
                  <tr>
                    <th>Date & Time (IST)</th>
                    <th>Variant</th>
                    <th>Transaction</th>
                    <th>Stock Change</th>
                    <th>Previous Stock</th>
                    <th>New Stock</th>
                    <th>Reserved Change</th>
                    <th>Reason</th>
                    <th>Performed By</th>
                  </tr>
                </thead>

                <tbody>

                  {history.map((transaction) => {
                    const variant =
                      findTransactionVariant(
                        transaction,
                      );

                    const change =
                      transaction.stockChange ?? 0;

                    return (
                      <tr key={transaction._id}>

                        <td>
                          {formatDate(
                            transaction.createdAt,
                          )}
                        </td>

                        <td>
                          <div className="ad-prod-cell-stack">
                            <strong>
                              {variant
                                ? getVariantName(variant)
                                : "Unknown variant"}
                            </strong>

                            <span>
                              {variant?.variantSKU ||
                                getId(transaction.variantId)}
                            </span>
                          </div>
                        </td>

                        <td>
                          <span className="ad-prod-transaction-type">
                            {TRANSACTION_LABELS[
                              transaction.transactionType
                            ] ||
                              transaction.transactionType}
                          </span>
                        </td>

                        <td>
                          <span
                            className={
                              change > 0
                                ? "ad-prod-change-positive"
                                : change < 0
                                  ? "ad-prod-change-negative"
                                  : "ad-prod-change-neutral"
                            }
                          >
                            {change > 0 && (
                              <ArrowUpRight size={15} />
                            )}

                            {change < 0 && (
                              <ArrowDownRight size={15} />
                            )}

                            {signedNumber(change)}
                          </span>
                        </td>

                        <td>
                          {formatNumber(
                            transaction.previousStock,
                          )}
                        </td>

                        <td>
                          <strong>
                            {formatNumber(
                              transaction.newStock,
                            )}
                          </strong>
                        </td>

                        <td>
                          {signedNumber(
                            transaction.reservedStockChange,
                          )}
                        </td>

                        <td>
                          <div className="ad-prod-transaction-reason">
                            {transaction.transactionReason ||
                              "—"}
                          </div>
                        </td>

                        <td>
                          <div className="ad-prod-cell-stack">
                            <strong>
                              {transaction.performedByType ||
                                "—"}
                            </strong>

                            <span>
                              {transaction.performedBy
                                ?.userName ||
                                getId(transaction.performedBy) ||
                                "System"}
                            </span>
                          </div>
                        </td>

                      </tr>
                    );
                  })}

                  {!history.length && (
                    <tr>
                      <td colSpan={9}>
                        <div className="ad-prod-empty">
                          <History size={30} />

                          <h3>
                            No inventory transactions
                          </h3>

                          <p>
                            Stock movements will
                            appear here.
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}

                </tbody>

              </table>

            </div>

            {/* PAGINATION */}

            <div className="ad-prod-pagination">

              <span>
                {formatNumber(pagination.total)}
                {" transactions"}
              </span>

              <div className="ad-prod-actions">

                <button
                  type="button"
                  className="ad-prod-secondary"
                  disabled={
                    !hasPreviousPage ||
                    historyLoading ||
                    busy
                  }
                  onClick={() =>
                    setPage(
                      (previous) => previous - 1,
                    )
                  }
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>

                <span>
                  Page {page} of{" "}
                  {Math.max(
                    pagination.totalPages,
                    1,
                  )}
                </span>

                <button
                  type="button"
                  className="ad-prod-secondary"
                  disabled={
                    !hasNextPage ||
                    historyLoading ||
                    busy
                  }
                  onClick={() =>
                    setPage(
                      (previous) => previous + 1,
                    )
                  }
                >
                  Next
                  <ChevronRight size={16} />
                </button>

              </div>

            </div>
          </>
        ) : null}

      </section>

      {/* INVENTORY INFORMATION */}

      <div className="ad-prod-notice">
        <LockKeyhole size={19} />

        <div>
          <strong>Inventory Protection</strong>

          <p>
            Reserved stock is managed by order
            operations. Manual adjustments cannot
            reduce physical stock below reserved
            stock. Every successful adjustment
            creates an inventory transaction.
          </p>
        </div>
      </div>

      {/* ==================================
          STOCK ADJUSTMENT MODAL
      ================================== */}

      {modal && (
        <StockModal
          title={
            modal.type === "add"
              ? "Add Stock"
              : "Remove Stock"
          }
          busy={busy || uncertainOutcome}
          onClose={closeModal}
        >
          <form onSubmit={handleAdjustment}>

            <div className="ad-prod-modal-body">

              {/* VARIANT INFORMATION */}

              <div className="ad-prod-stock-variant-info">
                <Package size={24} />

                <div>
                  <strong>
                    {getVariantName(modal.variant)}
                  </strong>

                  <span>
                    {modal.variant.variantSKU}
                  </span>
                </div>
              </div>

              {/* CURRENT STOCK */}

              <div className="ad-prod-stock-summary">

                <div>
                  <span>Physical Stock</span>

                  <strong>
                    {formatNumber(currentStock)}
                  </strong>
                </div>

                <div>
                  <span>Reserved Stock</span>

                  <strong>
                    {formatNumber(currentReserved)}
                  </strong>
                </div>

                <div>
                  <span>Available Stock</span>

                  <strong>
                    {formatNumber(
                      currentStock - currentReserved,
                    )}
                  </strong>
                </div>

              </div>

              {/* QUANTITY */}

              <div className="ad-prod-field">
                <label htmlFor="stock-quantity">
                  {modal.type === "add"
                    ? "Quantity to Add"
                    : "Quantity to Remove"}

                  <span className="ad-prod-required">
                    {" *"}
                  </span>
                </label>

                <input
                  id="stock-quantity"
                  type="number"
                  min={1}
                  step={1}
                  max={
                    modal.type === "remove"
                      ? currentStock - currentReserved
                      : Number.MAX_SAFE_INTEGER -
                        currentStock
                  }
                  required
                  value={quantity}
                  disabled={busy || uncertainOutcome}
                  placeholder="Enter quantity"
                  onChange={(event) => {
                    setQuantity(event.target.value);
                    setModalError("");
                  }}
                />

                {modal.type === "remove" && (
                  <small>
                    Maximum removable stock:{" "}
                    {formatNumber(
                      currentStock - currentReserved,
                    )}
                  </small>
                )}
              </div>

              {/* ADJUSTMENT REASON */}

              <div className="ad-prod-field">
                <label htmlFor="stock-reason">
                  Adjustment Reason

                  <span className="ad-prod-required">
                    {" *"}
                  </span>
                </label>

                <textarea
                  id="stock-reason"
                  rows={4}
                  required
                  maxLength={500}
                  disabled={busy || uncertainOutcome}
                  value={reason}
                  placeholder={
                    modal.type === "add"
                      ? "Example: New supplier shipment received"
                      : "Example: Damaged items removed"
                  }
                  onChange={(event) => {
                    setReason(event.target.value);
                    setModalError("");
                  }}
                />

                <small>
                  {reason.length} / 500 characters
                </small>
              </div>

              {/* PROJECTED STOCK */}

              <div className="ad-prod-stock-projection">
                <h3>Stock After Adjustment</h3>

                <div className="ad-prod-stock-projection-row">
                  <span>Current Physical Stock</span>

                  <strong>
                    {formatNumber(currentStock)}
                  </strong>
                </div>

                <div className="ad-prod-stock-projection-row">
                  <span>Stock Change</span>

                  <strong
                    className={
                      stockChange >= 0
                        ? "ad-prod-change-positive"
                        : "ad-prod-change-negative"
                    }
                  >
                    {signedNumber(stockChange)}
                  </strong>
                </div>

                <div className="ad-prod-stock-projection-row">
                  <span>New Physical Stock</span>

                  <strong>
                    {formatNumber(projectedStock)}
                  </strong>
                </div>

                <div className="ad-prod-stock-projection-row">
                  <span>Reserved Stock</span>

                  <strong>
                    {formatNumber(currentReserved)}
                  </strong>
                </div>

                <div className="ad-prod-stock-projection-total">
                  <span>New Available Stock</span>

                  <strong>
                    {formatNumber(projectedAvailable)}
                  </strong>
                </div>

              </div>

              {validQuantity &&
                !validAdjustment && (
                  <div className="ad-prod-error">
                    <AlertCircle size={17} />

                    Invalid adjustment. Physical
                    stock cannot fall below reserved
                    stock or exceed the safe
                    integer limit.
                  </div>
                )}

              {uncertainOutcome && (
                <div className="ad-prod-notice">
                  The same adjustment reference
                  will be reused on retry to prevent
                  duplicate stock movements.
                </div>
              )}

              {modalError && (
                <div
                  className="ad-prod-error"
                  role="alert"
                >
                  <AlertCircle size={17} />
                  {modalError}
                </div>
              )}

            </div>

            {/* MODAL FOOTER */}

            <div className="ad-prod-modal-footer">

              <button
                type="button"
                className="ad-prod-secondary"
                disabled={busy || uncertainOutcome}
                onClick={closeModal}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={
                  modal.type === "remove"
                    ? "ad-prod-danger"
                    : "ad-prod-primary"
                }
                disabled={
                  busy ||
                  (
                    !uncertainOutcome &&
                    (
                      !validAdjustment ||
                      !reason.trim()
                    )
                  )
                }
              >
                {busy ? (
                  <LoaderCircle
                    size={17}
                    className="ad-prod-spin"
                  />
                ) : uncertainOutcome ? (
                  <RefreshCw size={17} />
                ) : modal.type === "add" ? (
                  <Plus size={17} />
                ) : (
                  <Minus size={17} />
                )}

                {busy
                  ? "Updating Stock..."
                  : uncertainOutcome
                    ? "Retry Same Adjustment"
                    : modal.type === "add"
                      ? "Confirm Add Stock"
                      : "Confirm Remove Stock"}
              </button>

            </div>

          </form>
        </StockModal>
      )}

    </div>
  );
};

export default ProductInventoryManager;
