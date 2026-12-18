import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router";
import {
  ArrowLeft,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Filter,
} from "lucide-react";
import { fetchInventoryHistory } from "../../../features/admin/inventory/adminInventorySlice";
import "../../styling/Inventory.css";

const TYPES = [
  "OpeningStock",
  "StockIn",
  "StockOut",
  "OrderReserved",
  "ReservationReleased",
  "OrderCompleted",
  "OrderReturned",
  "Damaged",
  "ManualAdjustment",
];
const emptyFilters = { transactionType: "", startDate: "", endDate: "" };
const number = (n) => (Number.isFinite(n) ? n.toLocaleString("en-IN") : "—");
const signed = (n) =>
  Number.isFinite(n) ? `${n > 0 ? "+" : ""}${number(n)}` : "—";
const typeLabel = (t) => t?.replace(/([a-z])([A-Z])/g, "$1 $2") || "—";
const dateLabel = (value) =>
  value && Number.isFinite(Date.parse(value))
    ? new Date(value).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

export default function InventoryHistory() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const variantId = params.get("variantId") || "";
  const productId = params.get("productId") || "";
  const {
    history,
    historyPagination,
    isHistoryLoading,
    historyError,
    refreshVersion,
  } = useSelector((s) => s.adminInventory);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [draft, setDraft] = useState(emptyFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [refresh, setRefresh] = useState(0);
  const [ready, setReady] = useState(false);
  const invalidDates =
    draft.startDate && draft.endDate && draft.startDate > draft.endDate;
  const filterCount = Object.values(filters).filter(Boolean).length;
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    setPage(1);
  }, [variantId, productId]);
  useEffect(() => {
    setReady(false);
    const request = dispatch(
      fetchInventoryHistory({
        page,
        limit,
        ...(query ? { search: query } : {}),
        ...(variantId ? { variantId } : {}),
        ...(productId ? { productId } : {}),
        ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
      }),
    );
    let active = true;
    request.then((action) => {
      if (active && fetchInventoryHistory.fulfilled.match(action))
        setReady(true);
    });
    return () => {
      active = false;
      request.abort();
    };
  }, [
    dispatch,
    page,
    limit,
    query,
    variantId,
    productId,
    filters,
    refresh,
    refreshVersion,
  ]);
  useEffect(() => {
    if (
      ready &&
      !isHistoryLoading &&
      !historyError &&
      page > Math.max(1, historyPagination.totalPages)
    )
      setPage(Math.max(1, historyPagination.totalPages));
  }, [
    ready,
    isHistoryLoading,
    historyError,
    page,
    historyPagination.totalPages,
  ]);
  const clearScope = () => {
    const next = new URLSearchParams(params);
    next.delete("variantId");
    next.delete("productId");
    setParams(next);
    setPage(1);
  };
  return (
    <div className="ad-inv-page ad-inv-history-page">
      <header className="ad-inv-header">
        <div>
          <h1>Inventory Transaction History</h1>
          <p>
            Audit physical and reserved stock movements. All dates are in IST.
          </p>
        </div>
        <button type="button" onClick={() => navigate("/admin/inventory")}>
          <ArrowLeft size={18} /> Back to Inventory
        </button>
      </header>
      <section className="ad-inv-panel">
        <div className="ad-inv-toolbar">
          <div className="ad-inv-search">
            <Search size={18} />
            <input
              aria-label="Search transaction history"
              placeholder="Search product, SKU, barcode or reason..."
              value={search}
              maxLength={100}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setDraft({ ...filters });
              setShowFilters(true);
            }}>
            <Filter size={17} /> Filters {filterCount || ""}
          </button>
          <button
            type="button"
            aria-label="Refresh history"
            disabled={isHistoryLoading}
            onClick={() => setRefresh((v) => v + 1)}>
            <RefreshCw size={17} />
          </button>
        </div>
        {showFilters && (
          <div className="ad-inv-overlay" onClick={() => setShowFilters(false)}>
            <section
              className="ad-inv-dialog"
              role="dialog"
              aria-modal="true"
              aria-label="History filters"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key === "Escape") setShowFilters(false);
              }}>
              <h2>Transaction Filters</h2>
              <label>
                Transaction type
                <select
                  value={draft.transactionType}
                  onChange={(e) =>
                    setDraft((v) => ({ ...v, transactionType: e.target.value }))
                  }>
                  <option value="">All types</option>
                  {TYPES.map((t) => (
                    <option key={t} value={t}>
                      {typeLabel(t)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Start date
                <input
                  type="date"
                  value={draft.startDate}
                  onChange={(e) =>
                    setDraft((v) => ({ ...v, startDate: e.target.value }))
                  }
                />
              </label>
              <label>
                End date (inclusive)
                <input
                  type="date"
                  value={draft.endDate}
                  onChange={(e) =>
                    setDraft((v) => ({ ...v, endDate: e.target.value }))
                  }
                />
              </label>
              {invalidDates && (
                <p role="alert">Start date cannot be after end date.</p>
              )}
              <footer>
                <button
                  type="button"
                  onClick={() => setDraft({ ...emptyFilters })}>
                  Reset
                </button>
                <button type="button" onClick={() => setShowFilters(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!!invalidDates}
                  onClick={() => {
                    setFilters({ ...draft });
                    setPage(1);
                    setShowFilters(false);
                  }}>
                  Apply Filters
                </button>
              </footer>
            </section>
          </div>
        )}
        {(filterCount > 0 || variantId || productId) && (
          <div className="ad-inv-chips">
            {(variantId || productId) && (
              <button onClick={clearScope}>
                Selected {variantId ? "variant" : "product"} ×
              </button>
            )}
            {Object.entries(filters)
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <button
                  key={k}
                  onClick={() => {
                    setFilters((f) => ({ ...f, [k]: "" }));
                    setPage(1);
                  }}>
                  {k === "transactionType"
                    ? typeLabel(v)
                    : `${k === "startDate" ? "From" : "To"}: ${v}`}{" "}
                  ×
                </button>
              ))}
          </div>
        )}
        {historyError ? (
          <p role="alert">
            {historyError.message}{" "}
            <button onClick={() => setRefresh((v) => v + 1)}>Retry</button>
          </p>
        ) : isHistoryLoading || !ready ? (
          <p role="status">Loading transaction history…</p>
        ) : (
          <div className="ad-inv-table-wrap">
            <table className="ad-inv-table ad-inv-history-table">
              <thead>
                <tr>
                  {[
                    "Date / Time",
                    "Product / Variant",
                    "Transaction",
                    "Physical Stock",
                    "Reserved Stock",
                    "Available Stock",
                    "Reason",
                    "Performed By",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={8}>No transactions found.</td>
                  </tr>
                ) : (
                  history.map((row) => (
                    <tr key={row._id}>
                      <td>{dateLabel(row.createdAt)}</td>
                      <td>
                        <button
                          className="ad-inv-product-name"
                          disabled={!row.product}
                          onClick={() =>
                            navigate(`/admin/products/${row.productId}`)
                          }>
                          {row.product?.productName || "Product unavailable"}
                        </button>
                        <small>
                          {row.variant?.variantName ||
                            row.variant?.variantAttributes
                              ?.map((a) => String(a.value))
                              .join(" / ") ||
                            "Default / unavailable variant"}
                        </small>
                        <small>
                          {row.variant?.variantSKU ||
                            String(row.variantId || "—")}
                        </small>
                      </td>
                      <td>
                        <strong>
                          {row.transactionType === "ManualAdjustment"
                            ? row.stockChange > 0
                              ? "Stock In"
                              : "Stock Out"
                            : typeLabel(row.transactionType)}
                        </strong>
                        <small>
                          {typeLabel(row.transactionType)} · Qty:{" "}
                          {number(row.quantity)}
                        </small>
                        {row.orderId && <small>Order: {row.orderId}</small>}
                      </td>
                      {[
                        [row.previousStock, row.newStock, row.stockChange],
                        [
                          row.previousReservedStock,
                          row.newReservedStock,
                          row.reservedStockChange,
                        ],
                        [
                          row.previousAvailableStock,
                          row.newAvailableStock,
                          row.availableStockChange,
                        ],
                      ].map(([before, after, change], i) => (
                        <td key={i}>
                          <span>
                            {number(before)} → {number(after)}
                          </span>
                          <small
                            className={`ad-inv-movement ${change > 0 ? "positive" : change < 0 ? "negative" : "neutral"}`}>
                            {signed(change)}
                          </small>
                        </td>
                      ))}
                      <td className="ad-inv-reason">
                        {row.transactionReason || "—"}
                      </td>
                      <td>
                        {row.actor?.userName ||
                          (row.performedByType === "System"
                            ? "System"
                            : "Unavailable user")}
                        <small>{row.performedByType}</small>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        <footer className="ad-inv-pagination">
          <span>
            {ready && !historyError
              ? `${number(historyPagination.total)} transactions`
              : "Transactions"}
          </span>
          <div>
            <label>
              Rows{" "}
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}>
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button
              aria-label="Previous page"
              disabled={!ready || isHistoryLoading || page <= 1}
              onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft size={17} />
            </button>
            <span>
              {page} / {ready ? Math.max(1, historyPagination.totalPages) : "—"}
            </span>
            <button
              aria-label="Next page"
              disabled={
                !ready ||
                isHistoryLoading ||
                page >= historyPagination.totalPages
              }
              onClick={() => setPage((p) => p + 1)}>
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
