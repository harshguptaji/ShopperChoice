import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useDispatch, useSelector } from "react-redux";

import {
  Plus,
  Search,
  SlidersHorizontal,
  RefreshCw,
  Tag,
  CheckCircle2,
  XCircle,
  Star,
  ImageOff,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  AlertCircle,
  Loader2,
  X,
} from "lucide-react";

import {
  getAllBrands,
} from "../../../features/admin/brands/adminBrandSlice";

import "../../styling/Brands.css";

// ==========================================
// CONSTANTS
// ==========================================

const DEFAULT_FILTERS = {
  status: "",
  featured: "",
  sort: "latest",
};

const PAGE_LIMIT = 20;

// ==========================================
// FORMAT DATE
// ==========================================

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// ==========================================
// BRAND LOGO
// ==========================================

const BrandLogo = ({ brand }) => {
  const [imageFailed, setImageFailed] =
    useState(false);

  const logoUrl = brand.brandLogo?.url;

  useEffect(() => {
    setImageFailed(false);
  }, [logoUrl]);

  return (
    <div className="ad-brand-thumbnail">
      {logoUrl && !imageFailed ? (
        <img
          src={logoUrl}
          alt={brand.brandName}
          loading="lazy"
          onError={() => setImageFailed(true)}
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

const BrandStatus = ({ status }) => {
  const isActive = status === "Active";

  return (
    <span
      className={`ad-brand-status ${
        isActive
          ? "ad-brand-status-active"
          : "ad-brand-status-inactive"
      }`}
    >
      <span className="ad-brand-status-dot" />
      {status}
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
  color,
  description,
}) => {
  return (
    <div className="ad-brand-stat-card">
      <div className="ad-brand-stat-top">
        <span>{label}</span>

        <div
          className={`ad-brand-stat-icon ad-brand-stat-${color}`}
        >
          <Icon size={20} />
        </div>
      </div>

      <strong>{value}</strong>

      <small>{description}</small>
    </div>
  );
};

// ==========================================
// MAIN COMPONENT
// ==========================================

// Move the real header within its table to preserve horizontal alignment.
function BrandTableHeader({ children }) {
  const headerRef = useRef(null);

  useEffect(() => {
    const header = headerRef.current;
    const table = header.closest("table");
    const page = table.closest(".ad-brand-page");
    const topbar = table.closest(".ad-root")?.querySelector(".ad-header");
    let frame = 0;

    function update() {
      frame = 0;
      if (!header.offsetHeight) {
        header.style.removeProperty("transform");
        return;
      }

      let top = 0;
      if (topbar && ["fixed", "sticky"].includes(getComputedStyle(topbar).position)) {
        const bar = topbar.getBoundingClientRect();
        if (bar.top <= 0) top = Math.max(0, bar.bottom);
      }

      const bounds = table.getBoundingClientRect();
      const offset = Math.min(
        Math.max(0, top - bounds.top),
        Math.max(0, bounds.height - header.offsetHeight),
      );
      const transform = offset ? `translateY(${offset}px)` : "";
      if (header.style.transform !== transform) header.style.transform = transform;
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

    window.addEventListener("scroll", schedule, { capture: true, passive: true });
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

  return <thead ref={headerRef} className="ad-brand-sticky-head">{children}</thead>;
}

const AllBrands = () => {
  const dispatch = useDispatch();

  const {
    brands,
    pagination,
    isLoading,
    error,
    needsRefresh,
  } = useSelector((state) => state.adminBrand);

  // ========================================
  // LOCAL STATE
  // ========================================

  const [search, setSearch] = useState("");

  const [debouncedSearch, setDebouncedSearch] =
    useState("");

  const [filters, setFilters] = useState({
    ...DEFAULT_FILTERS,
  });

  const [page, setPage] = useState(1);

  const [showFilters, setShowFilters] =
    useState(false);

  // ========================================
  // SEARCH DEBOUNCE
  // ========================================

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timeout);
  }, [search]);

  // ========================================
  // FETCH BRANDS
  // ========================================

  useEffect(() => {
    dispatch(
      getAllBrands({
        page,
        limit: PAGE_LIMIT,
        search: debouncedSearch,
        status: filters.status,
        featured: filters.featured,
        sort: filters.sort,
      }),
    );
  }, [
    dispatch,
    page,
    debouncedSearch,
    filters.status,
    filters.featured,
    filters.sort,
  ]);

  // ========================================
  // REFRESH AFTER SUCCESSFUL MUTATION
  // ========================================

  useEffect(() => {
    if (!needsRefresh) return;

    dispatch(
      getAllBrands({
        page,
        limit: PAGE_LIMIT,
        search: debouncedSearch,
        status: filters.status,
        featured: filters.featured,
        sort: filters.sort,
      }),
    );
  }, [
    dispatch,
    needsRefresh,
    page,
    debouncedSearch,
    filters.status,
    filters.featured,
    filters.sort,
  ]);

  // ========================================
  // HANDLE OUT OF RANGE PAGE
  // ========================================

  useEffect(() => {
    if (
      !isLoading &&
      !error &&
      pagination.page === page &&
      page > 1 &&
      page > Math.max(1, pagination.totalPages)
    ) {
      setPage(
        Math.max(1, pagination.totalPages),
      );
    }
  }, [
    isLoading,
    error,
    page,
    pagination.page,
    pagination.totalPages,
  ]);

  // ========================================
  // FILTER HANDLERS
  // ========================================

  const handleFilterChange = (key, value) => {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
    }));

    setPage(1);
  };

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");

    setFilters({
      ...DEFAULT_FILTERS,
    });

    setPage(1);
  };

  const handleRefresh = () => {
    dispatch(
      getAllBrands({
        page,
        limit: PAGE_LIMIT,
        search: debouncedSearch,
        status: filters.status,
        featured: filters.featured,
        sort: filters.sort,
      }),
    );
  };

  // ========================================
  // ACTIVE FILTER COUNT
  // ========================================

  const activeFilterCount = [
    Boolean(filters.status),
    filters.featured !== "",
    filters.sort !== "latest",
  ].filter(Boolean).length;

  const hasFilters =
    Boolean(search.trim()) ||
    activeFilterCount > 0;

  // ========================================
  // STATISTICS
  // ========================================

  const activeBrands = brands.filter(
    (brand) => brand.brandStatus === "Active",
  ).length;

  const inactiveBrands = brands.filter(
    (brand) => brand.brandStatus === "Inactive",
  ).length;

  const featuredBrands = brands.filter(
    (brand) => brand.brandFeatured,
  ).length;

  const startRecord =
    pagination.total > 0 && brands.length > 0
      ? (pagination.page - 1) *
          pagination.limit +
        1
      : 0;

  const endRecord =
    brands.length > 0
      ? Math.min(
          startRecord + brands.length - 1,
          pagination.total,
        )
      : 0;

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="ad-brand-page">

      {/* ==================================
          PAGE HEADER
      ================================== */}

      <div className="ad-brand-header">
        <div>
          <h1>Brands</h1>

          <p>
            Create and manage product brands,
            logos and brand visibility.
          </p>
        </div>

        <Link
          to="/admin/brands/create"
          className="ad-brand-primary-btn"
        >
          <Plus size={18} />
          Create Brand
        </Link>
      </div>

      {/* ==================================
          STATISTICS
      ================================== */}

      <div className="ad-brand-stats-grid">
        <StatCard
          label="Total Brands"
          value={pagination.total}
          icon={Tag}
          color="primary"
          description="Matching records"
        />

        <StatCard
          label="Active Brands"
          value={activeBrands}
          icon={CheckCircle2}
          color="success"
          description="On current page"
        />

        <StatCard
          label="Inactive Brands"
          value={inactiveBrands}
          icon={XCircle}
          color="danger"
          description="On current page"
        />

        <StatCard
          label="Featured Brands"
          value={featuredBrands}
          icon={Star}
          color="warning"
          description="On current page"
        />
      </div>

      {/* ==================================
          MAIN CONTENT
      ================================== */}

      <div className="ad-brand-content">

        {/* TOOLBAR */}

        <div className="ad-brand-toolbar">
          <div className="ad-brand-search">
            <Search size={19} />

            <input
              type="search"
              placeholder="Search brand name or slug..."
              aria-label="Search brands"
              value={search}
              maxLength={100}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />

            {search && (
              <button
                type="button"
                className="ad-brand-search-clear"
                aria-label="Clear search"
                onClick={() => {
                  setSearch("");
                  setDebouncedSearch("");
                  setPage(1);
                }}
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="ad-brand-toolbar-actions">
            <button
              type="button"
              className={`ad-brand-secondary-btn ${
                showFilters ||
                activeFilterCount > 0
                  ? "ad-brand-filter-active"
                  : ""
              }`}
              onClick={() =>
                setShowFilters(
                  (previous) => !previous,
                )
              }
              aria-expanded={showFilters}
              aria-controls="brand-filter-panel"
            >
              <SlidersHorizontal size={17} />

              Filters

              {activeFilterCount > 0 && (
                <span className="ad-brand-filter-count">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <button
              type="button"
              className="ad-brand-icon-btn"
              onClick={handleRefresh}
              disabled={isLoading}
              title="Refresh brands"
              aria-label="Refresh brands"
            >
              <RefreshCw
                size={18}
                className={
                  isLoading
                    ? "ad-brand-spinner"
                    : ""
                }
              />
            </button>
          </div>
        </div>

        {/* ==================================
            FILTER PANEL
        ================================== */}

        {showFilters && (
          <div
            className="ad-brand-filter-panel"
            id="brand-filter-panel"
          >
            <div className="ad-brand-filter-grid">
              <div className="ad-brand-field">
                <label htmlFor="brand-status-filter">
                  Brand Status
                </label>

                <select
                  id="brand-status-filter"
                  value={filters.status}
                  onChange={(event) =>
                    handleFilterChange(
                      "status",
                      event.target.value,
                    )
                  }
                >
                  <option value="">
                    All Statuses
                  </option>

                  <option value="Active">
                    Active
                  </option>

                  <option value="Inactive">
                    Inactive
                  </option>
                </select>
              </div>

              <div className="ad-brand-field">
                <label htmlFor="brand-featured-filter">
                  Featured
                </label>

                <select
                  id="brand-featured-filter"
                  value={filters.featured}
                  onChange={(event) =>
                    handleFilterChange(
                      "featured",
                      event.target.value,
                    )
                  }
                >
                  <option value="">
                    All Brands
                  </option>

                  <option value="true">
                    Featured Only
                  </option>

                  <option value="false">
                    Non-featured Only
                  </option>
                </select>
              </div>

              <div className="ad-brand-field">
                <label htmlFor="brand-sort-filter">
                  Sort By
                </label>

                <select
                  id="brand-sort-filter"
                  value={filters.sort}
                  onChange={(event) =>
                    handleFilterChange(
                      "sort",
                      event.target.value,
                    )
                  }
                >
                  <option value="latest">
                    Latest First
                  </option>

                  <option value="oldest">
                    Oldest First
                  </option>

                  <option value="name">
                    Name A–Z
                  </option>

                  <option value="sortOrder">
                    Display Sort Order
                  </option>
                </select>
              </div>
            </div>

            <div className="ad-brand-filter-footer">
              <button
                type="button"
                className="ad-brand-secondary-btn"
                onClick={resetFilters}
              >
                Reset Filters
              </button>

              <button
                type="button"
                className="ad-brand-primary-btn"
                onClick={() =>
                  setShowFilters(false)
                }
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* ACTIVE FILTER SUMMARY */}

        {hasFilters && (
          <div className="ad-brand-filter-summary">
            <span>
              {pagination.total} matching{" "}
              {pagination.total === 1
                ? "brand"
                : "brands"}
            </span>

            <button
              type="button"
              onClick={resetFilters}
            >
              <X size={14} />
              Clear all
            </button>
          </div>
        )}

        {/* ==================================
            LOADING STATE
        ================================== */}

        {isLoading ? (
          <div
            className="ad-brand-loading"
            role="status"
          >
            <Loader2
              size={30}
              className="ad-brand-spinner"
            />

            <p>Loading brands...</p>
          </div>
        ) : error ? (

          /* ERROR STATE */

          <div
            className="ad-brand-error-state"
            role="alert"
          >
            <AlertCircle size={36} />

            <h3>Unable to load brands</h3>

            <p>{error}</p>

            <button
              type="button"
              className="ad-brand-primary-btn"
              onClick={handleRefresh}
            >
              <RefreshCw size={16} />
              Try Again
            </button>
          </div>
        ) : brands.length === 0 ? (

          /* EMPTY STATE */

          <div className="ad-brand-empty-state">
            <div className="ad-brand-empty-icon">
              <Tag size={32} />
            </div>

            <h3>
              {hasFilters
                ? "No matching brands"
                : "No brands found"}
            </h3>

            <p>
              {hasFilters
                ? "Try changing your search or filters."
                : "Create your first brand to organize your products."}
            </p>

            {hasFilters ? (
              <button
                type="button"
                className="ad-brand-secondary-btn"
                onClick={resetFilters}
              >
                Clear Filters
              </button>
            ) : (
              <Link
                to="/admin/brands/create"
                className="ad-brand-primary-btn"
              >
                <Plus size={17} />
                Create Brand
              </Link>
            )}
          </div>
        ) : (
          <>

            {/* ==================================
                BRAND TABLE
            ================================== */}

            <div
              className="ad-brand-table-wrapper"
              tabIndex={0}
              role="region"
              aria-label="Brand listing table"
            >
              <style>{`
                .ad-root .ad-brand-page .ad-brand-table > thead.ad-brand-sticky-head {
                  position: relative;
                  z-index: 3;
                  background: #f8f9fb;
                  box-shadow: 0 2px 5px rgba(15, 23, 42, .08);
                }
              `}</style>
              <table className="ad-brand-table">
                <BrandTableHeader>
                  <tr>
                    <th scope="col">Brand</th>
                    <th scope="col">Status</th>
                    <th scope="col">Featured</th>
                    <th scope="col">Sort Order</th>
                    <th scope="col">Created On</th>
                    <th scope="col">Action</th>
                  </tr>
                </BrandTableHeader>

                <tbody>
                  {brands.map((brand) => (
                    <tr key={brand._id}>

                      {/* BRAND INFORMATION */}

                      <td>
                        <div className="ad-brand-cell">
                          <BrandLogo brand={brand} />

                          <div className="ad-brand-info">
                            <Link
                              to={`/admin/brands/${brand._id}`}
                              className="ad-brand-name"
                            >
                              {brand.brandName}
                            </Link>

                            <span className="ad-brand-slug">
                              {brand.brandSlug}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* STATUS */}

                      <td>
                        <BrandStatus
                          status={brand.brandStatus}
                        />
                      </td>

                      {/* FEATURED */}

                      <td>
                        {brand.brandFeatured ? (
                          <span className="ad-brand-featured">
                            <Star size={15} />
                            Featured
                          </span>
                        ) : (
                          <span className="ad-brand-muted">
                            Not Featured
                          </span>
                        )}
                      </td>

                      {/* SORT ORDER */}

                      <td>
                        <span className="ad-brand-sort-order">
                          {brand.brandSortOrder ?? 0}
                        </span>
                      </td>

                      {/* CREATED DATE */}

                      <td>
                        <span className="ad-brand-date">
                          {formatDate(brand.createdAt)}
                        </span>
                      </td>

                      {/* ACTION */}

                      <td>
                        <Link
                          to={`/admin/brands/${brand._id}`}
                          className="ad-brand-manage-btn"
                        >
                          Manage
                          <ArrowUpRight size={15} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* ==================================
                PAGINATION
            ================================== */}

            <div className="ad-brand-pagination">
              <p>
                Showing{" "}
                <strong>
                  {startRecord}–{endRecord}
                </strong>{" "}
                of{" "}
                <strong>
                  {pagination.total}
                </strong>{" "}
                brands
              </p>

              <div className="ad-brand-pagination-actions">
                <button
                  type="button"
                  className="ad-brand-pagination-btn"
                  disabled={
                    !pagination.hasPreviousPage ||
                    isLoading
                  }
                  onClick={() =>
                    setPage((previous) =>
                      Math.max(1, previous - 1),
                    )
                  }
                  aria-label="Previous page"
                >
                  <ChevronLeft size={18} />
                  <span>Previous</span>
                </button>

                <span className="ad-brand-page-indicator">
                  {pagination.page} /{" "}
                  {Math.max(
                    1,
                    pagination.totalPages,
                  )}
                </span>

                <button
                  type="button"
                  className="ad-brand-pagination-btn"
                  disabled={
                    !pagination.hasNextPage ||
                    isLoading
                  }
                  onClick={() =>
                    setPage((previous) =>
                      Math.min(
                        pagination.totalPages,
                        previous + 1,
                      ),
                    )
                  }
                  aria-label="Next page"
                >
                  <span>Next</span>
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AllBrands;