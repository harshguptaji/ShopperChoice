import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router";

import {
  Package,
  Plus,
  Search,
  RefreshCw,
  Filter,
  X,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Eye,
  Pencil,
  AlertCircle,
  Layers,
  PackageCheck,
  PackageX,
  Star,
  ArrowUpRight,
  LoaderCircle,
} from "lucide-react";

import { getAllProducts } from "../../../features/admin/products/adminProductSlice";

import { getAllCategories } from "../../../features/admin/categories/adminCategorySlice";

import { getAllBrands } from "../../../features/admin/brands/adminBrandSlice";

import "../../styling/Products.css";

// ==========================================
// CONFIGURATION
// ==========================================

const DEFAULT_FILTERS = {
  productStatus: "",
  productType: "",
  categoryId: "",
  brandId: "",
  productInStock: "",
  productFeatured: "",
  sort: "latest",
};

const PRODUCT_STATUSES = ["Draft", "Active", "Inactive", "Archived"];

const SORT_OPTIONS = [
  { value: "latest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Product name" },
  { value: "priceLow", label: "Price: Low to high" },
  { value: "priceHigh", label: "Price: High to low" },
  { value: "stockLow", label: "Stock: Low to high" },
  { value: "stockHigh", label: "Stock: High to low" },
];

// ==========================================
// FORMAT CURRENCY
// ==========================================

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const formatMoney = (value) => {
  if (!Number.isFinite(value)) return "—";

  return currencyFormatter.format(value / 100);
};

const formatPriceRange = (min, max) => {
  if (!Number.isFinite(min)) return "—";

  if (!Number.isFinite(max) || min === max) {
    return formatMoney(min);
  }

  return `${formatMoney(min)} – ${formatMoney(max)}`;
};

const formatNumber = (value) =>
  Number.isFinite(value) ? value.toLocaleString("en-IN") : "—";

// ==========================================
// PRODUCT THUMBNAIL
// ==========================================

const ProductThumbnail = ({ product }) => {
  const images = product.productImages || [];

  const image = images.find((item) => item.isPrimary) || images[0];

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [image?.url]);

  return (
    <div className="ad-prod-thumbnail">
      {image?.url && !failed ? (
        <img
          src={image.url}
          alt={image.altText || product.productName}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <ImageOff size={20} />
      )}
    </div>
  );
};

// ==========================================
// STATUS BADGE
// ==========================================

const StatusBadge = ({ status }) => (
  <span
    className={`ad-prod-status ad-prod-status-${String(
      status || "Draft",
    ).toLowerCase()}`}>
    <span className="ad-prod-status-dot" />
    {status || "Draft"}
  </span>
);

// ==========================================
// STAT CARD
// ==========================================

const StatCard = ({ label, value, description, icon: Icon, tone = "blue" }) => (
  <div className="ad-prod-stat">
    <div className={`ad-prod-stat-icon ${tone}`}>
      <Icon size={22} />
    </div>

    <div className="ad-prod-stat-content">
      <span>{label}</span>
      <strong>{formatNumber(value)}</strong>
      <small>{description}</small>
    </div>
  </div>
);

// ==========================================
// MAIN COMPONENT
// ==========================================

// Move the real header within its table to preserve horizontal alignment.
function ProductTableHeader({ children }) {
  const headerRef = useRef(null);

  useEffect(() => {
    const header = headerRef.current;
    const table = header.closest("table");
    const page = table.closest(".ad-prod-page");
    const topbar = table.closest(".ad-root")?.querySelector(".ad-header");
    let frame = 0;

    function update() {
      frame = 0;
      if (!header.offsetHeight) {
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
    <thead ref={headerRef} className="ad-prod-sticky-head">
      {children}
    </thead>
  );
}

const AllProducts = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // ========================================
  // REDUX STATE
  // ========================================

  const { products, pagination, isLoading, error, needsRefresh } = useSelector(
    (state) => state.adminProduct,
  );

  const categories = useSelector(
    (state) => state.adminCategory?.categories || [],
  );

  const brands = useSelector((state) => state.adminBrand?.brands || []);

  // ========================================
  // LOCAL STATE
  // ========================================

  const [search, setSearch] = useState("");

  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [filters, setFilters] = useState({
    ...DEFAULT_FILTERS,
  });

  const [page, setPage] = useState(1);

  const [limit, setLimit] = useState(20);

  const [showFilters, setShowFilters] = useState(false);
  const [draftFilters, setDraftFilters] = useState({ ...DEFAULT_FILTERS });
  const filterDialog = useRef(null);
  const openFilters = () => {
    setDraftFilters({ ...filters });
    filterDialog.current?.showModal();
    setShowFilters(true);
  };
  const closeFilters = () => filterDialog.current?.close();
  const applyFilters = () => {
    setFilters((previous) => ({ ...draftFilters, sort: previous.sort }));
    setPage(1);
    closeFilters();
  };
  const updateDraft = (key, value) =>
    setDraftFilters((previous) => ({ ...previous, [key]: value }));

  // ========================================
  // SEARCH DEBOUNCE
  // ========================================

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  // ========================================
  // FETCH FILTER OPTIONS
  // ========================================

  useEffect(() => {
    dispatch(
      getAllCategories({
        page: 1,
        limit: 100,
        sort: "name",
      }),
    );

    dispatch(
      getAllBrands({
        page: 1,
        limit: 100,
        sort: "name",
      }),
    );
  }, [dispatch]);

  // ========================================
  // BUILD QUERY PARAMETERS
  // ========================================

  const buildQuery = () => {
    const query = {
      page,
      limit,
      sort: filters.sort,
    };

    if (debouncedSearch) {
      query.search = debouncedSearch;
    }

    Object.entries(filters).forEach(([key, value]) => {
      if (
        key !== "sort" &&
        value !== "" &&
        value !== undefined &&
        value !== null
      ) {
        query[key] = value;
      }
    });

    return query;
  };

  // ========================================
  // FETCH PRODUCTS
  // ========================================

  useEffect(() => {
    dispatch(getAllProducts(buildQuery()));
  }, [dispatch, page, limit, debouncedSearch, filters]);

  // ========================================
  // REFRESH AFTER PRODUCT MUTATION
  // ========================================

  useEffect(() => {
    if (needsRefresh && !isLoading) {
      dispatch(getAllProducts(buildQuery()));
    }
  }, [
    dispatch,
    needsRefresh,
    isLoading,
    page,
    limit,
    debouncedSearch,
    filters,
  ]);

  // ========================================
  // HANDLE OUT-OF-RANGE PAGE
  // ========================================

  useEffect(() => {
    if (
      !isLoading &&
      !error &&
      pagination.totalPages > 0 &&
      page > pagination.totalPages
    ) {
      setPage(pagination.totalPages);
    }
  }, [isLoading, error, pagination.totalPages, page]);

  // ========================================
  // FILTER HANDLERS
  // ========================================

  const updateFilter = (key, value) => {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
    }));

    setPage(1);
  };

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setFilters({ ...DEFAULT_FILTERS });
    setPage(1);
  };

  const refreshProducts = () => {
    dispatch(getAllProducts(buildQuery()));
  };

  const activeFilterCount = Object.entries(filters).filter(
    ([key, value]) => key !== "sort" && value !== "",
  ).length;

  // ========================================
  // CURRENT PAGE STATISTICS
  // ========================================

  const activeProducts = products.filter(
    (item) => item.productStatus === "Active",
  ).length;

  const outOfStockProducts = products.filter(
    (item) => item.productStatus === "Active" && item.productInStock === false,
  ).length;

  const variableProducts = products.filter(
    (item) => item.productType === "Variable",
  ).length;

  const startRecord =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;

  const endRecord = Math.min(
    pagination.page * pagination.limit,
    pagination.total,
  );

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="ad-prod-page ad-prod-list-page">
      {/* ==================================
          PAGE HEADER
      ================================== */}

      <div className="ad-prod-header">
        <div className="ad-prod-heading">
          <h1>Products</h1>

          <p>Manage your product catalogue, pricing, variants and inventory.</p>
        </div>

        <button
          type="button"
          className="ad-prod-primary"
          onClick={() => navigate("/admin/products/create")}>
          <Plus size={18} />
          Create Product
        </button>
      </div>

      {/* ==================================
          STATISTICS
      ================================== */}

      <div className="ad-prod-stats">
        <StatCard
          label="Matching Products"
          value={pagination.total}
          description="All matching records"
          icon={Package}
          tone="blue"
        />

        <StatCard
          label="Active Products"
          value={activeProducts}
          description="On this page"
          icon={PackageCheck}
          tone="green"
        />

        <StatCard
          label="Variable Products"
          value={variableProducts}
          description="On this page"
          icon={Layers}
          tone="orange"
        />

        <StatCard
          label="Out of Stock"
          value={outOfStockProducts}
          description="Active products on this page"
          icon={PackageX}
          tone="red"
        />
      </div>

      {/* ==================================
          PRODUCT TABLE PANEL
      ================================== */}

      <section className="ad-prod-panel">
        {/* ================================
            TOOLBAR
        ================================ */}

        <div className="ad-prod-toolbar">
          <div className="ad-prod-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Search product name, code or slug..."
              value={search}
              maxLength={100}
              aria-label="Search products"
              onChange={(event) => setSearch(event.target.value)}
            />

            {search && (
              <button
                type="button"
                className="ad-prod-icon-btn"
                aria-label="Clear search"
                onClick={() => setSearch("")}>
                <X size={16} />
              </button>
            )}
          </div>

          <div className="ad-prod-toolbar-actions">
            <select
              className="ad-prod-select"
              value={filters.sort}
              aria-label="Sort products"
              onChange={(event) => updateFilter("sort", event.target.value)}>
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className={`ad-prod-secondary ${
                showFilters ? "ad-prod-filter-active" : ""
              }`}
              aria-expanded={showFilters}
              onClick={openFilters}>
              <Filter size={16} />
              Filters
              {activeFilterCount > 0 && (
                <span className="ad-prod-filter-count">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <button
              type="button"
              className="ad-prod-secondary"
              title="Refresh products"
              disabled={isLoading}
              onClick={refreshProducts}>
              <RefreshCw
                size={17}
                className={isLoading ? "ad-prod-spin" : ""}
              />
            </button>
          </div>
        </div>

        {/* ================================
            ADVANCED FILTERS
        ================================ */}

        <dialog
          ref={filterDialog}
          className="ad-prod-filter-dialog"
          aria-labelledby="product-filter-title"
          onClose={() => setShowFilters(false)}>
          <div className="ad-prod-filter-dialog-header">
            <div>
              <h2 id="product-filter-title">Filter Products</h2>
              <p>Refine your product catalogue.</p>
            </div>
            <button
              type="button"
              className="ad-prod-icon-btn"
              aria-label="Close filters"
              onClick={closeFilters}>
              <X size={20} />
            </button>
          </div>
          <div className="ad-prod-filter-dialog-body">
            <div className="ad-prod-filter-grid">
              <div className="ad-prod-field">
                <label htmlFor="product-status">Product Status</label>

                <select
                  id="product-status"
                  value={draftFilters.productStatus}
                  onChange={(event) =>
                    updateDraft("productStatus", event.target.value)
                  }>
                  <option value="">All statuses</option>

                  {PRODUCT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ad-prod-field">
                <label htmlFor="product-type">Product Type</label>

                <select
                  id="product-type"
                  value={draftFilters.productType}
                  onChange={(event) =>
                    updateDraft("productType", event.target.value)
                  }>
                  <option value="">All types</option>
                  <option value="Simple">Simple</option>
                  <option value="Variable">Variable</option>
                </select>
              </div>

              <div className="ad-prod-field">
                <label htmlFor="product-category">Category</label>

                <select
                  id="product-category"
                  value={draftFilters.categoryId}
                  onChange={(event) =>
                    updateDraft("categoryId", event.target.value)
                  }>
                  <option value="">All categories</option>

                  {categories.map((category) => (
                    <option key={category._id} value={category._id}>
                      {category.categoryName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ad-prod-field">
                <label htmlFor="product-brand">Brand</label>

                <select
                  id="product-brand"
                  value={draftFilters.brandId}
                  onChange={(event) =>
                    updateDraft("brandId", event.target.value)
                  }>
                  <option value="">All brands</option>

                  {brands.map((brand) => (
                    <option key={brand._id} value={brand._id}>
                      {brand.brandName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ad-prod-field">
                <label htmlFor="product-stock">Stock Availability</label>

                <select
                  id="product-stock"
                  value={draftFilters.productInStock}
                  onChange={(event) =>
                    updateDraft("productInStock", event.target.value)
                  }>
                  <option value="">All products</option>
                  <option value="true">In stock</option>
                  <option value="false">Out of stock</option>
                </select>
              </div>

              <div className="ad-prod-field">
                <label htmlFor="product-featured">Featured</label>

                <select
                  id="product-featured"
                  value={draftFilters.productFeatured}
                  onChange={(event) =>
                    updateDraft("productFeatured", event.target.value)
                  }>
                  <option value="">All products</option>
                  <option value="true">Featured</option>
                  <option value="false">Not featured</option>
                </select>
              </div>
            </div>
          </div>
          <div className="ad-prod-filter-dialog-footer">
            <button
              type="button"
              className="ad-prod-secondary"
              onClick={() =>
                setDraftFilters({ ...DEFAULT_FILTERS, sort: filters.sort })
              }>
              Reset Filters
            </button>
            <div className="ad-prod-filter-dialog-actions">
              <button
                type="button"
                className="ad-prod-secondary"
                onClick={closeFilters}>
                Cancel
              </button>
              <button
                type="button"
                className="ad-prod-primary"
                onClick={applyFilters}>
                Apply Filters
              </button>
            </div>
          </div>
        </dialog>
        {activeFilterCount > 0 && (
          <div className="ad-prod-applied-filters" aria-label="Applied filters">
            {Object.entries(filters)
              .filter(([key, value]) => key !== "sort" && value !== "")
              .map(([key, value]) => {
                const label =
                  key === "categoryId"
                    ? categories.find((c) => c._id === value)?.categoryName ||
                      "Category"
                    : key === "brandId"
                      ? brands.find((b) => b._id === value)?.brandName ||
                        "Brand"
                      : key === "productInStock"
                        ? value === "true"
                          ? "In stock"
                          : "Out of stock"
                        : key === "productFeatured"
                          ? value === "true"
                            ? "Featured"
                            : "Not featured"
                          : value;
                return (
                  <button
                    key={key}
                    type="button"
                    className="ad-prod-filter-chip"
                    onClick={() => updateFilter(key, "")}
                    aria-label={`Remove ${label} filter`}>
                    {label}
                    <X size={14} />
                  </button>
                );
              })}
            <button
              type="button"
              className="ad-prod-secondary"
              onClick={() => {
                setFilters((p) => ({ ...DEFAULT_FILTERS, sort: p.sort }));
                setPage(1);
              }}>
              Clear all
            </button>
          </div>
        )}

        {/* ================================
            ERROR STATE
        ================================ */}

        {error && (
          <div className="ad-prod-error" role="alert">
            <AlertCircle size={20} />

            <div>
              <strong>Unable to load products</strong>

              <p>
                {(typeof error === "string" ? error : error.message) ||
                  "Something went wrong"}
              </p>
            </div>

            <button
              type="button"
              className="ad-prod-secondary"
              onClick={refreshProducts}>
              Try Again
            </button>
          </div>
        )}

        {/* ================================
            LOADING STATE
        ================================ */}

        {isLoading && products.length === 0 ? (
          <div className="ad-prod-empty">
            <LoaderCircle size={32} className="ad-prod-spin" />

            <h3>Loading products...</h3>

            <p>Fetching your product catalogue.</p>
          </div>
        ) : !error && products.length === 0 ? (
          /* ==============================
             EMPTY STATE
          ============================== */

          <div className="ad-prod-empty">
            <div className="ad-prod-empty-icon">
              <Package size={36} />
            </div>

            <h3>No products found</h3>

            <p>
              {search || activeFilterCount
                ? "Try changing your search or filters."
                : "Create your first product to get started."}
            </p>

            {search || activeFilterCount ? (
              <button
                type="button"
                className="ad-prod-secondary"
                onClick={resetFilters}>
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                className="ad-prod-primary"
                onClick={() => navigate("/admin/products/create")}>
                <Plus size={17} />
                Create Product
              </button>
            )}
          </div>
        ) : products.length > 0 ? (
          /* ==============================
             PRODUCT TABLE
          ============================== */

          <div
            className={`ad-prod-table-wrap ${
              isLoading ? "ad-prod-table-loading" : ""
            }`}
            aria-busy={isLoading}>
            <style>{`
              .ad-root .ad-prod-page .ad-prod-table > thead.ad-prod-sticky-head {
                position: relative !important;
                z-index: 3;
                background: #f8f9fb;
                box-shadow: 0 2px 5px rgba(15, 23, 42, .08);
              }
            `}</style>
            <table className="ad-prod-table">
              <ProductTableHeader>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Category / Brand</th>
                  <th scope="col">Pricing</th>
                  <th scope="col">Stock</th>

                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </ProductTableHeader>

              <tbody>
                {products.map((product) => (
                  <tr key={product._id}>
                    {/* PRODUCT */}

                    <td>
                      <div className="ad-prod-identity">
                        <ProductThumbnail product={product} />

                        <div className="ad-prod-identity-text">
                          <button
                            type="button"
                            className="ad-prod-name"
                            onClick={() =>
                              navigate(`/admin/products/${product._id}`)
                            }>
                            {product.productName}
                          </button>

                          <span className="ad-prod-code">
                            {product.productCode}
                          </span>
                          <span className="ad-prod-list-meta">
                            {product.productType} ·{" "}
                            {formatNumber(product.productTotalVariants)}{" "}
                            variants
                          </span>

                          {product.productFeatured && (
                            <span className="ad-prod-featured">
                              <Star size={12} />
                              Featured
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* CATEGORY AND BRAND */}

                    <td>
                      <div className="ad-prod-cell-stack">
                        <strong>
                          {product.productCategory?.categoryName || "—"}
                        </strong>

                        <span>
                          {product.productBrand?.brandName || "No brand"}
                        </span>
                      </div>
                    </td>

                    {/* PRICING */}

                    <td>
                      <div className="ad-prod-cell-stack">
                        <strong className="ad-prod-price">
                          {formatPriceRange(
                            product.productMinPrice,
                            product.productMaxPrice,
                          )}
                        </strong>

                        <span className="ad-prod-mrp">
                          {formatPriceRange(
                            product.productMinMRP,
                            product.productMaxMRP,
                          )}
                        </span>

                        {product.productMaxDiscount > 0 && (
                          <span className="ad-prod-discount">
                            Up to {product.productMaxDiscount}% off
                          </span>
                        )}
                      </div>
                    </td>

                    {/* STOCK */}

                    <td>
                      <div className="ad-prod-cell-stack">
                        <strong
                          className={
                            product.productInStock
                              ? "ad-prod-stock-available"
                              : "ad-prod-stock-unavailable"
                          }>
                          {formatNumber(product.productAvailableStock)}{" "}
                          available
                        </strong>

                        <span>
                          {formatNumber(product.productTotalStock)} physical
                          stock
                        </span>
                      </div>
                    </td>

                    {/* STATUS */}

                    <td>
                      <StatusBadge status={product.productStatus} />
                    </td>

                    {/* ACTION */}

                    <td>
                      <div className="ad-prod-list-actions">
                        <button
                          type="button"
                          className="ad-prod-secondary"
                          title="View product"
                          aria-label={`View ${product.productName}`}
                          onClick={() =>
                            navigate(`/admin/products/${product._id}`)
                          }>
                          <Eye size={17} />
                        </button>
                        {product.productStatus !== "Archived" && (
                          <button
                            type="button"
                            className="ad-prod-secondary"
                            title="Edit product"
                            aria-label={`Edit ${product.productName}`}
                            onClick={() =>
                              navigate(`/admin/products/${product._id}/edit`)
                            }>
                            <Pencil size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ================================
            PAGINATION
        ================================ */}

        <div className="ad-prod-pagination">
          <div className="ad-prod-pagination-info">
            Showing {startRecord}–{endRecord} of {pagination.total} products
          </div>

          <div className="ad-prod-pagination-controls">
            <div className="ad-prod-page-size">
              <span>Rows per page</span>

              <select
                value={limit}
                aria-label="Products per page"
                disabled={isLoading}
                onChange={(event) => {
                  setLimit(Number(event.target.value));
                  setPage(1);
                }}>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            <button
              type="button"
              className="ad-prod-page-btn"
              aria-label="Previous page"
              disabled={isLoading || !pagination.hasPreviousPage}
              onClick={() => setPage((previous) => Math.max(1, previous - 1))}>
              <ChevronLeft size={18} />
            </button>

            <span className="ad-prod-page-number">
              {pagination.page} / {Math.max(1, pagination.totalPages)}
            </span>

            <button
              type="button"
              className="ad-prod-page-btn"
              aria-label="Next page"
              disabled={isLoading || !pagination.hasNextPage}
              onClick={() => setPage((previous) => previous + 1)}>
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AllProducts;
