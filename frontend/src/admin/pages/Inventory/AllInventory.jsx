import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router";
import {
  Search,
  Filter,
  RefreshCw,
  Plus,
  Minus,
  History,
  Package,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  fetchInventory,
  fetchInventoryStats,
} from "../../../features/admin/inventory/adminInventorySlice";
import "../../styling/Inventory.css";
import StockAdjustmentModal from "../../components/Inventory/StockAdjustmentModal";

const defaults = {
  productStatus: "",
  variantStatus: "",
  productType: "",
  stockStatus: "",
};
const fields = [
  [
    "productStatus",
    "Product status",
    ["Active", "Draft", "Inactive", "Archived"],
  ],
  [
    "variantStatus",
    "Variant status",
    ["Active", "Draft", "Inactive", "Archived"],
  ],
  ["productType", "Product type", ["Simple", "Variable"]],
  ["stockStatus", "Stock status", ["InStock", "LowStock", "OutOfStock"]],
];
const labels = {
  InStock: "In Stock",
  LowStock: "Low Stock",
  OutOfStock: "Out of Stock",
};
const metrics = [
  ["totalSKUs", "Total SKUs"],
  ["physicalStock", "Physical Stock"],
  ["reservedStock", "Reserved Stock"],
  ["availableStock", "Available Inventory"],
  ["sellableStock", "Sellable Stock"],
  ["lowStockSKUs", "Low Stock SKUs"],
  ["outOfStockSKUs", "Out of Stock SKUs"],
];
const format = (n) => (Number.isFinite(n) ? n.toLocaleString("en-IN") : "—");

const editableStatuses = new Set(["Active", "Draft", "Inactive"]);
const canAdjustStock = (row) =>
  row.canAdjust !== false &&
  editableStatuses.has(row.product?.productStatus) &&
  editableStatuses.has(row.variantStatus) &&
  Boolean(row.productId && row._id) &&
  Number.isSafeInteger(row.variantStock) &&
  Number.isSafeInteger(row.variantReservedStock) &&
  row.variantReservedStock >= 0 &&
  row.variantStock >= row.variantReservedStock;

// Move the real header within its table to preserve horizontal alignment.
function InventoryHeader({ children }) {
  const headerRef = useRef(null);

  useEffect(() => {
    const header = headerRef.current;
    const table = header.closest("table");
    const page = table.closest(".ad-inv-page");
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
        ["fixed", "sticky"].includes(getComputedStyle(topbar).position)
      ) {
        const bar = topbar.getBoundingClientRect();
        if (bar.top <= 0) top = Math.max(0, bar.bottom);
      }

      const bounds = table.getBoundingClientRect();
      const offset = Math.min(
        Math.max(0, top - bounds.top),
        Math.max(0, bounds.height - header.offsetHeight),
      );
      const transform = offset ? `translateY(${offset}px)` : "";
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

  return (
    <thead ref={headerRef} className="ad-inv-sticky-head">
      {children}
    </thead>
  );
}

export default function AllInventory() {
  const [adjustment, setAdjustment] = useState(null);
  const onAdjust = (row, direction) => {
    if (
      !canAdjustStock(row) ||
      (direction === "out" && row.variantStock <= row.variantReservedStock)
    )
      return;
    setAdjustment({ row: { ...row, canAdjust: true }, direction });
  };
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const {
    items,
    pagination,
    stats,
    isLoading,
    isStatsLoading,
    error,
    statsError,
    refreshVersion,
  } = useSelector((s) => s.adminInventory);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(defaults);
  const [draft, setDraft] = useState(defaults);
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState("latest");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    const request = dispatch(
      fetchInventory({
        page,
        limit,
        sort,
        search: query,
        ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
      }),
    );
    return () => request.abort();
  }, [dispatch, page, limit, sort, query, filters, refreshVersion, refresh]);
  useEffect(() => {
    const request = dispatch(fetchInventoryStats());
    return () => request.abort();
  }, [dispatch, refreshVersion, refresh]);
  useEffect(() => {
    if (
      !isLoading &&
      !error &&
      pagination.page === page &&
      page > Math.max(1, pagination.totalPages)
    )
      setPage(Math.max(1, pagination.totalPages));
  }, [isLoading, error, pagination, page]);
  const count = Object.values(filters).filter(Boolean).length;
  return (
    <div className="ad-inv-page">
      <style>{`
        @media (min-width: 801px) {
          .ad-root .ad-inv-page .ad-inv-table > .ad-inv-sticky-head {
            position: relative;
            z-index: 2;
            background: #f8fafc;
            box-shadow: 0 2px 5px rgba(15, 23, 42, .08);
          }
        }
      `}</style>
      <header className="ad-inv-header">
        <div>
          <h1>Inventory Management</h1>
          <p>Manage stock across all products and variants.</p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/admin/inventory/history")}>
          <History size={18} /> Transaction History
        </button>
      </header>
      <section
        className="ad-inv-stats"
        aria-label="Global inventory statistics">
        {metrics.map(([key, label]) => (
          <div className="ad-inv-stat" key={key}>
            <Package size={19} />
            <span>{label}</span>
            <strong>
              {isStatsLoading && !stats ? "…" : format(stats?.[key])}
            </strong>
          </div>
        ))}
      </section>
      <p className="ad-inv-caption">
        Statistics cover all non-archived products and variants, independent of
        filters.
      </p>
      {statsError && <p role="alert">{statsError.message}</p>}
      <section className="ad-inv-panel">
        <div className="ad-inv-toolbar">
          <div className="ad-inv-search">
            <Search size={18} />
            <input
              aria-label="Search inventory"
              placeholder="Search product, SKU or barcode..."
              maxLength={100}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setDraft({ ...filters });
              setShowFilters(true);
            }}>
            <Filter size={17} /> Filters {count || ""}
          </button>
          <button
            type="button"
            aria-label="Refresh inventory"
            disabled={isLoading}
            onClick={() => setRefresh((v) => v + 1)}>
            <RefreshCw size={17} />
          </button>
          <select
            aria-label="Sort inventory"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}>
            <option value="latest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Product name</option>
            <option value="stockLow">Stock: Low to high</option>
            <option value="stockHigh">Stock: High to low</option>
          </select>
        </div>
        {showFilters && (
          <div className="ad-inv-overlay" onClick={() => setShowFilters(false)}>
            <section
              className="ad-inv-dialog"
              role="dialog"
              aria-modal="true"
              aria-label="Inventory filters"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key === "Escape") setShowFilters(false);
              }}>
              <h2>Inventory Filters</h2>
              {fields.map(([key, label, options]) => (
                <label key={key}>
                  {label}
                  <select
                    value={draft[key]}
                    onChange={(e) =>
                      setDraft((v) => ({ ...v, [key]: e.target.value }))
                    }>
                    <option value="">All</option>
                    {options.map((o) => (
                      <option key={o} value={o}>
                        {labels[o] || o}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <footer>
                <button onClick={() => setDraft({ ...defaults })}>Reset</button>
                <button onClick={() => setShowFilters(false)}>Cancel</button>
                <button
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
        {count > 0 && (
          <div className="ad-inv-chips">
            {Object.entries(filters)
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <button
                  key={k}
                  onClick={() => {
                    setFilters((f) => ({ ...f, [k]: "" }));
                    setPage(1);
                  }}>
                  {labels[v] || v} ×
                </button>
              ))}
          </div>
        )}
        {error ? (
          <p role="alert">
            {error.message}{" "}
            <button onClick={() => setRefresh((v) => v + 1)}>Retry</button>
          </p>
        ) : isLoading ? (
          <p role="status">Loading inventory…</p>
        ) : (
          <div className="ad-inv-table-wrap">
            <table className="ad-inv-table">
              <InventoryHeader>
                <tr>
                  {[
                    "Product / Variant",
                    "SKU / Barcode",
                    "Physical",
                    "Reserved",
                    "Available",
                    "Stock Status",
                    "Actions",
                  ].map((h) => (
                    <th scope="col" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </InventoryHeader>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={7}>No inventory found.</td>
                  </tr>
                ) : (
                  items.map((row) => {
                    const p = row.product || {};
                    const image =
                      row.variantImages?.[0]?.url || p.productImages?.[0]?.url;
                    return (
                      <tr key={row._id}>
                        <td>
                          <div className="ad-inv-identity">
                            {image ? (
                              <img src={image} alt="" loading="lazy" />
                            ) : (
                              <Package size={32} />
                            )}
                            <div>
                              <button
                                className="ad-inv-product-name"
                                onClick={() =>
                                  navigate(`/admin/products/${row.productId}`)
                                }>
                                {p.productName}
                              </button>
                              <small>
                                {row.variantName ||
                                  (row.variantAttributes || [])
                                    .map((a) => String(a.value))
                                    .join(" / ") ||
                                  "Default variant"}
                              </small>
                              <small>
                                {p.productCode} · {p.productStatus} /{" "}
                                {row.variantStatus}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <strong>{row.variantSKU}</strong>
                          <small>{row.variantBarcode || "—"}</small>
                        </td>
                        <td>{format(row.variantStock)}</td>
                        <td>{format(row.variantReservedStock)}</td>
                        <td>
                          <strong>{format(row.variantAvailableStock)}</strong>
                          <small>
                            Threshold: {format(row.variantLowStockThreshold)}
                          </small>
                        </td>
                        <td>
                          <span className={`ad-inv-status ${row.stockStatus}`}>
                            {labels[row.stockStatus] || row.stockStatus}
                          </span>
                        </td>
                        <td>
                          <div className="ad-inv-actions">
                            <button
                              title="Stock in"
                              aria-label="Stock in"
                              disabled={!canAdjustStock(row)}
                              onClick={() => onAdjust(row, "in")}>
                              <Plus size={17} />
                            </button>
                            <button
                              title="Stock out"
                              aria-label="Stock out"
                              disabled={
                                !canAdjustStock(row) ||
                                row.variantStock <= row.variantReservedStock
                              }
                              onClick={() => onAdjust(row, "out")}>
                              <Minus size={17} />
                            </button>
                            <button
                              title="History"
                              aria-label="Variant history"
                              onClick={() =>
                                navigate(
                                  `/admin/inventory/history?variantId=${encodeURIComponent(row._id)}`,
                                )
                              }>
                              <History size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
        <footer className="ad-inv-pagination">
          <span>{format(pagination.total)} SKUs</span>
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
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <button
              aria-label="Previous page"
              disabled={isLoading || page <= 1}
              onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft size={17} />
            </button>
            <span>
              {page} / {Math.max(1, pagination.totalPages)}
            </span>
            <button
              aria-label="Next page"
              disabled={isLoading || page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}>
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      </section>
      {adjustment && (
        <StockAdjustmentModal
          row={adjustment.row}
          direction={adjustment.direction}
          onClose={() => setAdjustment(null)}
        />
      )}
    </div>
  );
}
