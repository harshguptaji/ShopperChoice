import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useDispatch, useSelector } from "react-redux";

import {
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  ListFilter,
  AlertCircle,
} from "lucide-react";

import {
  getAllAttributes,
} from "../../../features/admin/attributes/adminAttributeSlice";

import "../../styling/Attributes.css";

// ==========================================
// CONSTANTS
// ==========================================

const ATTRIBUTE_TYPES = [
  "Select",
  "MultiSelect",
  "Number",
  "Boolean",
  "Text",
  "Color",
];

const INITIAL_FILTERS = {
  status: "",
  type: "",
  isFilterable: "",
  isVariantAttribute: "",
  sort: "latest",
};

// Keep the original header inside its horizontally scrolling table.
function StickyAttributeHeader({ children }) {
  const ref = useRef(null);

  useEffect(() => {
    const header = ref.current;
    const table = header.closest("table");
    const topbar = table.closest(".ad-root")?.querySelector(".ad-header");
    let frame = 0;

    function update() {
      frame = 0;
      if (!header.offsetHeight) {
        header.style.removeProperty("transform");
        return;
      }

      let top = 0;
      if (topbar && ["sticky", "fixed"].includes(getComputedStyle(topbar).position)) {
        const bar = topbar.getBoundingClientRect();
        if (bar.top <= 0) top = Math.max(0, bar.bottom);
      }
      const bounds = table.getBoundingClientRect();
      const distance = Math.min(
        Math.max(0, top - bounds.top),
        Math.max(0, bounds.height - header.offsetHeight),
      );
      const transform = distance ? `translateY(${distance}px)` : "";
      if (header.style.transform !== transform) header.style.transform = transform;
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    const observer = new ResizeObserver(schedule);
    observer.observe(table);
    observer.observe(header);
    observer.observe(table.parentElement);
    const page = table.closest(".ad-attr-page");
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

  return <thead ref={ref}>{children}</thead>;
}

// ==========================================
// COMPONENT
// ==========================================

export default function AllAttributes() {
  const dispatch = useDispatch();

  const {
    attributes,
    pagination,
    isLoading,
    error,
    needsRefresh,
  } = useSelector((state) => state.adminAttribute);

  // ==========================================
  // LOCAL STATE
  // ==========================================

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] =
    useState("");

  const [filters, setFilters] =
    useState(INITIAL_FILTERS);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [showFilters, setShowFilters] =
    useState(false);

  // ==========================================
  // SEARCH DEBOUNCE
  // ==========================================

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  // ==========================================
  // FETCH ATTRIBUTES
  // ==========================================

  useEffect(() => {
    dispatch(
      getAllAttributes({
        page,
        limit,
        search: debouncedSearch,
        ...filters,
      })
    );
  }, [
    dispatch,
    page,
    limit,
    debouncedSearch,
    filters,
  ]);

  // ==========================================
  // REFRESH AFTER MUTATIONS
  // ==========================================

  useEffect(() => {
    if (!needsRefresh) return;

    dispatch(
      getAllAttributes({
        page,
        limit,
        search: debouncedSearch,
        ...filters,
      })
    );
  }, [
    needsRefresh,
    dispatch,
    page,
    limit,
    debouncedSearch,
    filters,
  ]);

  // ==========================================
  // HANDLE EMPTY LAST PAGE
  // ==========================================

  useEffect(() => {
    if (
      !isLoading &&
      !error &&
      page > 1 &&
      page > pagination.totalPages
    ) {
      setPage(
        Math.max(1, pagination.totalPages)
      );
    }
  }, [
    isLoading,
    error,
    page,
    pagination.totalPages,
  ]);

  // ==========================================
  // FILTER HANDLERS
  // ==========================================

  const handleFilterChange = (key, value) => {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
    }));

    setPage(1);
  };

  const handleResetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setFilters({ ...INITIAL_FILTERS });
    setPage(1);
  };

  const handleRefresh = () => {
    dispatch(
      getAllAttributes({
        page,
        limit,
        search: debouncedSearch,
        ...filters,
      })
    );
  };

  // ==========================================
  // PAGINATION
  // ==========================================

  const firstRecord =
    pagination.total > 0
      ? (pagination.page - 1) *
          pagination.limit +
        1
      : 0;

  const lastRecord = Math.min(
    pagination.page * pagination.limit,
    pagination.total
  );

  // ==========================================
  // PAGE STATISTICS
  // ==========================================

  const activeCount = attributes.filter(
    (attribute) =>
      attribute.attributeStatus === "Active"
  ).length;

  const variantCount = attributes.filter(
    (attribute) => attribute.isVariantAttribute
  ).length;

  const hasFilters =
    search.trim() !== "" ||
    Object.keys(INITIAL_FILTERS).some(
      (key) =>
        filters[key] !== INITIAL_FILTERS[key]
    );

  return (
    <div className="ad-attr-page">

      {/* ======================================
          PAGE HEADER
      ====================================== */}

      <div className="ad-attr-header">
        <div>
          <h1>Attributes</h1>

          <p>
            Manage global product attributes,
            options and variant configurations.
          </p>
        </div>

        <Link
          to="/admin/attributes/create"
          className="ad-attr-primary"
        >
          <Plus size={18} />
          Create Attribute
        </Link>
      </div>

      {/* ======================================
          STATISTICS
      ====================================== */}

      <div className="ad-attr-stats">
        <div className="ad-attr-stat-card">
          <span>Matching Attributes</span>

          <strong>{pagination.total}</strong>

          <small>Across all matching pages</small>
        </div>

        <div className="ad-attr-stat-card">
          <span>Active Attributes</span>

          <strong>{activeCount}</strong>

          <small>On current page</small>
        </div>

        <div className="ad-attr-stat-card">
          <span>Variant Attributes</span>

          <strong>{variantCount}</strong>

          <small>On current page</small>
        </div>
      </div>

      {/* ======================================
          MAIN CARD
      ====================================== */}

      <div className="ad-attr-card">

        {/* SEARCH AND ACTIONS */}

        <div className="ad-attr-toolbar">
          <div className="ad-attr-search">
            <Search size={18} />

            <input
              type="search"
              aria-label="Search attributes"
              placeholder="Search attribute name or code..."
              value={search}
              maxLength={100}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

          <div className="ad-attr-toolbar-actions">
            <button
              type="button"
              className="ad-attr-secondary"
              aria-expanded={showFilters}
              onClick={() =>
                setShowFilters((previous) => !previous)
              }
            >
              <SlidersHorizontal size={17} />
              Filters
            </button>

            <button
              type="button"
              className="ad-attr-secondary"
              disabled={isLoading}
              onClick={handleRefresh}
            >
              <RefreshCw
                size={17}
                className={
                  isLoading ? "ad-attr-spin" : ""
                }
              />

              Refresh
            </button>
          </div>
        </div>

        {/* ======================================
            FILTERS
        ====================================== */}

        {showFilters && (
          <div className="ad-attr-filters">
            <div className="ad-attr-field">
              <label htmlFor="attr-status">
                Status
              </label>

              <select
                id="attr-status"
                value={filters.status}
                onChange={(event) =>
                  handleFilterChange(
                    "status",
                    event.target.value
                  )
                }
              >
                <option value="">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div className="ad-attr-field">
              <label htmlFor="attr-type">
                Attribute Type
              </label>

              <select
                id="attr-type"
                value={filters.type}
                onChange={(event) =>
                  handleFilterChange(
                    "type",
                    event.target.value
                  )
                }
              >
                <option value="">All Types</option>

                {ATTRIBUTE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="ad-attr-field">
              <label htmlFor="attr-filterable">
                Filterable
              </label>

              <select
                id="attr-filterable"
                value={filters.isFilterable}
                onChange={(event) =>
                  handleFilterChange(
                    "isFilterable",
                    event.target.value
                  )
                }
              >
                <option value="">All</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </div>

            <div className="ad-attr-field">
              <label htmlFor="attr-variant">
                Variant Attribute
              </label>

              <select
                id="attr-variant"
                value={filters.isVariantAttribute}
                onChange={(event) =>
                  handleFilterChange(
                    "isVariantAttribute",
                    event.target.value
                  )
                }
              >
                <option value="">All</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </div>

            <div className="ad-attr-field">
              <label htmlFor="attr-sort">
                Sort By
              </label>

              <select
                id="attr-sort"
                value={filters.sort}
                onChange={(event) =>
                  handleFilterChange(
                    "sort",
                    event.target.value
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
                  Name (A–Z)
                </option>

                <option value="sortOrder">
                  Sort Order
                </option>
              </select>
            </div>

            <button
              type="button"
              className="ad-attr-secondary"
              onClick={handleResetFilters}
              disabled={!hasFilters}
            >
              Reset Filters
            </button>
          </div>
        )}

        {/* ======================================
            LOADING STATE
        ====================================== */}

        {isLoading ? (
          <div
            className="ad-attr-empty"
            role="status"
          >
            <RefreshCw
              size={30}
              className="ad-attr-spin"
            />

            <h3>Loading attributes...</h3>

            <p>Please wait.</p>
          </div>
        ) : error ? (

          /* ERROR STATE */

          <div
            className="ad-attr-empty"
            role="alert"
          >
            <AlertCircle size={32} />

            <h3>Unable to fetch attributes</h3>

            <p>{error}</p>

            <button
              type="button"
              className="ad-attr-primary"
              onClick={handleRefresh}
            >
              Try Again
            </button>
          </div>
        ) : attributes.length === 0 ? (

          /* EMPTY STATE */

          <div className="ad-attr-empty">
            <ListFilter size={36} />

            <h3>No attributes found</h3>

            <p>
              {hasFilters
                ? "Try changing your search or filters."
                : "Create your first product attribute."}
            </p>

            {hasFilters ? (
              <button
                type="button"
                className="ad-attr-secondary"
                onClick={handleResetFilters}
              >
                Clear Filters
              </button>
            ) : (
              <Link
                to="/admin/attributes/create"
                className="ad-attr-primary"
              >
                <Plus size={17} />
                Create Attribute
              </Link>
            )}
          </div>
        ) : (

          /* ATTRIBUTE TABLE */

          <div className="ad-attr-table-wrapper">
            <style>{`
              .ad-root .ad-attr-page .ad-attr-table-wrapper .ad-attr-table thead {
                position: relative;
                z-index: 3;
                background: #f8f9fb;
                box-shadow: 0 2px 5px rgba(15, 23, 42, .08);
              }
              /* Keep the header and body aligned across the shared mobile breakpoint. */
              @media (max-width: 800px) {
                .ad-root .ad-attr-page table.ad-attr-table { display: table; min-width: 850px; }
                .ad-root .ad-attr-page .ad-attr-table thead { display: table-header-group; }
                .ad-root .ad-attr-page .ad-attr-table tbody { display: table-row-group; }
                .ad-root .ad-attr-page .ad-attr-table tr { display: table-row; width: auto; }
                .ad-root .ad-attr-page .ad-attr-table :is(th, td) {
                  display: table-cell;
                  width: auto;
                  padding: 12px 14px;
                }
                .ad-root .ad-attr-page .ad-attr-table td::before { display: none; }
              }
            `}</style>
            <table className="ad-attr-table">
              <StickyAttributeHeader>
                <tr>
                  <th scope="col">S.No.</th>
                  <th scope="col">Attribute Name</th>
                  <th scope="col">Type</th>
                  <th scope="col">Options</th>
                  <th scope="col">Filterable</th>
                  <th scope="col">Variant</th>
                  <th scope="col">Sort Order</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </StickyAttributeHeader>

              <tbody>
                {attributes.map((attribute, index) => {
                  const options =
                    attribute.attributeOptions || [];

                  const activeOptions = options.filter(
                    (option) => option.isActive
                  ).length;

                  return (
                    <tr key={attribute._id}>
                      <td>
                        {(pagination.page - 1) *
                          pagination.limit +
                          index +
                          1}
                      </td>

                      <td>
                        <div className="ad-attr-name">
                          <strong>
                            {attribute.attributeName}
                          </strong>

                          <small>
                            {attribute.attributeCode}
                          </small>
                        </div>
                      </td>

                      <td>
                        <span className="ad-attr-type">
                          {attribute.attributeType}
                        </span>
                      </td>

                      <td>
                        {[
                          "Select",
                          "MultiSelect",
                          "Color",
                        ].includes(
                          attribute.attributeType
                        ) ? (
                          <div className="ad-attr-options">
                            <strong>
                              {options.length}
                            </strong>

                            <small>
                              {activeOptions} active
                            </small>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>

                      <td>
                        <BooleanIndicator
                          value={attribute.isFilterable}
                        />
                      </td>

                      <td>
                        <BooleanIndicator
                          value={
                            attribute.isVariantAttribute
                          }
                        />
                      </td>

                      <td>
                        {attribute.attributeSortOrder}
                      </td>

                      <td>
                        <span
                          className={`ad-attr-status ${
                            attribute.attributeStatus ===
                            "Active"
                              ? "is-active"
                              : "is-inactive"
                          }`}
                        >
                          {attribute.attributeStatus}
                        </span>
                      </td>

                      <td>
                        <Link
                          className="ad-attr-manage"
                          to={`/admin/attributes/${attribute._id}`}
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ======================================
            PAGINATION
        ====================================== */}

        {!error && (
          <div className="ad-attr-pagination">
            <div className="ad-attr-pagination-info">
              Showing {firstRecord}–{lastRecord} of{" "}
              {pagination.total} attributes
            </div>

            <div className="ad-attr-pagination-actions">
              <select
                aria-label="Attributes per page"
                value={limit}
                disabled={isLoading}
                onChange={(event) => {
                  setLimit(Number(event.target.value));
                  setPage(1);
                }}
              >
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
                <option value={50}>50 / page</option>
                <option value={100}>100 / page</option>
              </select>

              <button
                type="button"
                aria-label="Previous page"
                disabled={
                  isLoading ||
                  !pagination.hasPreviousPage
                }
                onClick={() =>
                  setPage((previous) =>
                    Math.max(1, previous - 1)
                  )
                }
              >
                <ChevronLeft size={18} />
              </button>

              <span className="ad-attr-page-number">
                {pagination.totalPages === 0
                  ? 0
                  : pagination.page}
                {" / "}
                {pagination.totalPages}
              </span>

              <button
                type="button"
                aria-label="Next page"
                disabled={
                  isLoading ||
                  !pagination.hasNextPage
                }
                onClick={() =>
                  setPage((previous) => previous + 1)
                }
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ==========================================
// BOOLEAN INDICATOR
// ==========================================

function BooleanIndicator({ value }) {
  return (
    <span
      className={`ad-attr-boolean ${
        value ? "is-yes" : "is-no"
      }`}
    >
      {value ? (
        <CheckCircle2 size={16} />
      ) : (
        <XCircle size={16} />
      )}

      {value ? "Yes" : "No"}
    </span>
  );
}