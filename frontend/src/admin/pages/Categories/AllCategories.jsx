import {
  useEffect,
  useRef,
  useState,
} from "react";

import { Link } from "react-router";

import {
  useDispatch,
  useSelector,
} from "react-redux";

import {
  Plus,
  Search,
  SlidersHorizontal,
  RefreshCw,
  Layers,
  Folder,
  FolderOpen,
  FolderTree,
  List,
  CheckCircle2,
  XCircle,
  Star,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowUpRight,
  ImageOff,
  AlertCircle,
  LoaderCircle,
  X,
} from "lucide-react";

import {
  getAllCategories,
  getCategoryTree,
} from "../../../features/admin/categories/adminCategorySlice";

import "../../styling/Categories.css";

// ==========================================
// CONSTANTS
// ==========================================

const DEFAULT_FILTERS = {
  status: "",
  parentCategory: "",
  featured: "",
  sort: "latest",
};

const PAGE_LIMIT = 20;

// ==========================================
// CATEGORY IMAGE
// ==========================================

const CategoryImage = ({ category }) => {
  const [hasError, setHasError] =
    useState(false);

  const imageUrl =
    category.categoryImage?.url;

  useEffect(() => {
    setHasError(false);
  }, [imageUrl]);

  return (
    <div className="ad-cat-thumbnail">
      {imageUrl && !hasError ? (
        <img
          src={imageUrl}
          alt={
            category.categoryImage?.altText ||
            category.categoryName
          }
          loading="lazy"
          decoding="async"
          onError={() => setHasError(true)}
        />
      ) : (
        <ImageOff size={20} />
      )}
    </div>
  );
};

// ==========================================
// CATEGORY STATUS
// ==========================================

const CategoryStatus = ({ status }) => {
  return (
    <span
      className={`ad-cat-status ${
        status === "Active"
          ? "ad-cat-status-active"
          : "ad-cat-status-inactive"
      }`}
    >
      <span className="ad-cat-status-dot" />

      {status}
    </span>
  );
};

// ==========================================
// FEATURED BADGE
// ==========================================

const FeaturedBadge = ({ featured }) => {
  if (!featured) {
    return (
      <span className="ad-cat-muted">
        —
      </span>
    );
  }

  return (
    <span className="ad-cat-featured">
      <Star size={13} />

      Featured
    </span>
  );
};

// ==========================================
// STATISTICS CARD
// ==========================================

const StatCard = ({
  title,
  value,
  icon: Icon,
  type = "primary",
  description,
}) => {
  return (
    <div className="ad-cat-stat-card">
      <div className="ad-cat-stat-top">
        <span>{title}</span>

        <div
          className={`ad-cat-stat-icon ad-cat-stat-${type}`}
        >
          <Icon size={20} />
        </div>
      </div>

      <strong>{value}</strong>

      {description && (
        <small>{description}</small>
      )}
    </div>
  );
};

// ==========================================
// LOADING STATE
// ==========================================

const LoadingState = ({
  message = "Loading categories...",
}) => {
  return (
    <div
      className="ad-cat-loading"
      role="status"
    >
      <LoaderCircle
        size={30}
        className="ad-cat-spinner"
      />

      <p>{message}</p>
    </div>
  );
};

// ==========================================
// ERROR STATE
// ==========================================

const ErrorState = ({
  message,
  onRetry,
}) => {
  return (
    <div
      className="ad-cat-error-state"
      role="alert"
    >
      <AlertCircle size={28} />

      <h3>Unable to load categories</h3>

      <p>{message}</p>

      <button
        type="button"
        className="ad-cat-secondary-btn"
        onClick={onRetry}
      >
        <RefreshCw size={16} />

        Try Again
      </button>
    </div>
  );
};

// ==========================================
// EMPTY STATE
// ==========================================

const EmptyState = ({
  hasFilters,
  onReset,
}) => {
  return (
    <div className="ad-cat-empty-state">
      <div className="ad-cat-empty-icon">
        <FolderOpen size={36} />
      </div>

      <h3>No categories found</h3>

      <p>
        {hasFilters
          ? "Try changing your search or filters."
          : "Create your first product category to get started."}
      </p>

      {hasFilters ? (
        <button
          type="button"
          className="ad-cat-secondary-btn"
          onClick={onReset}
        >
          Clear Filters
        </button>
      ) : (
        <Link
          to="/admin/categories/create"
          className="ad-cat-primary-btn"
        >
          <Plus size={17} />

          Create Category
        </Link>
      )}
    </div>
  );
};

// ==========================================
// FLATTEN CATEGORY TREE
// Used for parent category dropdown
// ==========================================

const flattenCategoryTree = (
  categories = [],
  depth = 0
) => {
  return categories.flatMap((category) => [
    {
      _id: category._id,

      categoryName:
        category.categoryName,

      categoryStatus:
        category.categoryStatus,

      depth,
    },

    ...flattenCategoryTree(
      category.children || [],
      depth + 1
    ),
  ]);
};

// ==========================================
// FILTER CATEGORY TREE BY SEARCH
// Preserve matching parent hierarchy
// ==========================================

const filterCategoryTree = (
  categories,
  search
) => {
  const query = search
    .trim()
    .toLowerCase();

  if (!query) {
    return categories;
  }

  return categories.reduce(
    (result, category) => {
      const matches =
        category.categoryName
          ?.toLowerCase()
          .includes(query) ||
        category.categorySlug
          ?.toLowerCase()
          .includes(query);

      const children =
        filterCategoryTree(
          category.children || [],
          query
        );

      if (matches) {
        result.push(category);
      } else if (children.length) {
        result.push({
          ...category,
          children,
        });
      }

      return result;
    },
    []
  );
};

// ==========================================
// COLLECT EXPANDABLE CATEGORY IDS
// ==========================================

const collectExpandableIds = (
  categories = []
) => {
  const ids = [];

  categories.forEach((category) => {
    if (category.children?.length) {
      ids.push(String(category._id));

      ids.push(
        ...collectExpandableIds(
          category.children
        )
      );
    }
  });

  return ids;
};

// ==========================================
// RECURSIVE CATEGORY TREE NODE
// ==========================================

const CategoryTreeNode = ({
  category,
  depth = 0,
  expandedIds,
  onToggle,
  forceExpanded = false,
}) => {
  const categoryId = String(
    category._id
  );

  const children =
    category.children || [];

  const hasChildren =
    children.length > 0;

  const isExpanded =
    forceExpanded ||
    expandedIds.includes(categoryId);

  return (
    <div className="ad-cat-tree-node">
      <div
        className="ad-cat-tree-row"
        style={{
          "--cat-depth": depth,
        }}
      >
        <div className="ad-cat-tree-main">
          {hasChildren ? (
            <button
              type="button"
              className="ad-cat-tree-toggle"
              aria-label={
                isExpanded
                  ? "Collapse category"
                  : "Expand category"
              }
              aria-expanded={isExpanded}
              onClick={() =>
                onToggle(categoryId)
              }
              disabled={forceExpanded}
            >
              {isExpanded ? (
                <ChevronDown size={17} />
              ) : (
                <ChevronRight size={17} />
              )}
            </button>
          ) : (
            <span className="ad-cat-tree-spacer" />
          )}

          <div className="ad-cat-tree-folder">
            {isExpanded &&
            hasChildren ? (
              <FolderOpen size={21} />
            ) : (
              <Folder size={21} />
            )}
          </div>

          <div className="ad-cat-tree-info">
            <Link
              to={`/admin/categories/${categoryId}`}
              className="ad-cat-category-name"
            >
              {category.categoryName}
            </Link>

            <small>
              {category.categorySlug}

              {hasChildren &&
                ` · ${children.length} subcategories`}
            </small>
          </div>
        </div>

        <div className="ad-cat-tree-meta">
          <FeaturedBadge
            featured={
              category.categoryFeatured
            }
          />

          <CategoryStatus
            status={
              category.categoryStatus
            }
          />

          <Link
            to={`/admin/categories/${categoryId}`}
            className="ad-cat-manage-btn"
          >
            Manage

            <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>

      {hasChildren && isExpanded && (
        <div className="ad-cat-tree-children">
          {children.map((child) => (
            <CategoryTreeNode
              key={child._id}
              category={child}
              depth={depth + 1}
              expandedIds={expandedIds}
              onToggle={onToggle}
              forceExpanded={
                forceExpanded
              }
            />
          ))}
        </div>
      )}
    </div>
  );
};

// ==========================================
// MAIN CATEGORY MANAGEMENT PAGE
// ==========================================

// Move the real header within its table to preserve horizontal alignment.
function CategoryTableHeader({ children }) {
  const headerRef = useRef(null);

  useEffect(() => {
    const header = headerRef.current;
    const table = header.closest("table");
    const page = table.closest(".ad-cat-page");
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

  return <thead ref={headerRef} className="ad-cat-sticky-head">{children}</thead>;
}

const AllCategories = () => {
  const dispatch = useDispatch();

  const {
    categories,
    pagination,

    isLoading,
    error,

    categoryTree,
    unmatchedCategories,
    totalTreeCategories,

    isTreeLoading,
    treeError,

    needsRefresh,
    needsTreeRefresh,
  } = useSelector(
    (state) => state.adminCategory
  );

  // ========================================
  // LOCAL STATE
  // ========================================

  const [viewMode, setViewMode] =
    useState("list");

  const [search, setSearch] =
    useState("");

  const [
    debouncedSearch,
    setDebouncedSearch,
  ] = useState("");

  const [filters, setFilters] =
    useState({
      ...DEFAULT_FILTERS,
    });

  const [page, setPage] =
    useState(1);

  const [
    showFilters,
    setShowFilters,
  ] = useState(false);

  const [
    expandedIds,
    setExpandedIds,
  ] = useState([]);

  // ========================================
  // DEBOUNCE SEARCH
  // ========================================

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(
        search.trim()
      );

      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  // ========================================
  // FETCH CATEGORY LIST
  // ========================================

  useEffect(() => {
    if (viewMode !== "list") {
      return;
    }

    dispatch(
      getAllCategories({
        page,
        limit: PAGE_LIMIT,

        search: debouncedSearch,

        status: filters.status,

        parentCategory:
          filters.parentCategory,

        featured: filters.featured,

        sort: filters.sort,
      })
    );
  }, [
    dispatch,
    viewMode,
    page,
    debouncedSearch,
    filters.status,
    filters.parentCategory,
    filters.featured,
    filters.sort,
  ]);

  // ========================================
  // FETCH CATEGORY TREE
  //
  // Fetch the complete tree for:
  // 1. Hierarchy view
  // 2. Parent category filter
  // ========================================

  useEffect(() => {
    dispatch(getCategoryTree());
  }, [dispatch]);

  // ========================================
  // REFRESH LIST AFTER MUTATIONS
  // ========================================

  useEffect(() => {
    if (
      needsRefresh &&
      viewMode === "list"
    ) {
      dispatch(
        getAllCategories({
          page,
          limit: PAGE_LIMIT,

          search: debouncedSearch,

          status: filters.status,

          parentCategory:
            filters.parentCategory,

          featured: filters.featured,

          sort: filters.sort,
        })
      );
    }
  }, [
    dispatch,
    needsRefresh,
    viewMode,
    page,
    debouncedSearch,
    filters.status,
    filters.parentCategory,
    filters.featured,
    filters.sort,
  ]);

  // ========================================
  // REFRESH TREE AFTER MUTATIONS
  // ========================================

  useEffect(() => {
    if (needsTreeRefresh) {
      dispatch(getCategoryTree());
    }
  }, [
    dispatch,
    needsTreeRefresh,
  ]);

  // ========================================
  // HANDLE INVALID PAGINATION
  // ========================================

  useEffect(() => {
    if (
      viewMode === "list" &&
      !isLoading &&
      !error &&
      pagination.totalPages > 0 &&
      page > pagination.totalPages
    ) {
      setPage(
        pagination.totalPages
      );
    }
  }, [
    viewMode,
    isLoading,
    error,
    pagination.totalPages,
    page,
  ]);

  // ========================================
  // DERIVED VALUES
  // ========================================

  const activeCount =
    categories.filter(
      (category) =>
        category.categoryStatus ===
        "Active"
    ).length;

  const inactiveCount =
    categories.filter(
      (category) =>
        category.categoryStatus ===
        "Inactive"
    ).length;

  const featuredCount =
    categories.filter(
      (category) =>
        category.categoryFeatured
    ).length;

  const activeFilterCount = [
    filters.status,
    filters.parentCategory,
    filters.featured,
  ].filter(
    (value) => value !== ""
  ).length;

  const hasFilters =
    Boolean(search.trim()) ||
    activeFilterCount > 0 ||
    filters.sort !== "latest";

  const allTreeRoots = [
    ...categoryTree,
    ...unmatchedCategories,
  ];

  const parentOptions =
    flattenCategoryTree(
      allTreeRoots
    );

  const visibleTree =
    filterCategoryTree(
      categoryTree,
      debouncedSearch
    );

  const visibleUnmatchedTree =
    filterCategoryTree(
      unmatchedCategories,
      debouncedSearch
    );

  const treeHasResults =
    visibleTree.length > 0 ||
    visibleUnmatchedTree.length > 0;

  const firstRecord =
    pagination.total > 0
      ? (pagination.page - 1) *
          pagination.limit +
        1
      : 0;

  const lastRecord = Math.min(
    pagination.page *
      pagination.limit,

    pagination.total
  );

  // ========================================
  // EVENT HANDLERS
  // ========================================

  const handleFilterChange = (
    key,
    value
  ) => {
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

  const handleViewChange = (
    nextView
  ) => {
    if (nextView === viewMode) {
      return;
    }

    setViewMode(nextView);

    setShowFilters(false);
  };

  const refreshList = () => {
    dispatch(
      getAllCategories({
        page,
        limit: PAGE_LIMIT,

        search: debouncedSearch,

        status: filters.status,

        parentCategory:
          filters.parentCategory,

        featured: filters.featured,

        sort: filters.sort,
      })
    );
  };

  const refreshTree = () => {
    dispatch(getCategoryTree());
  };

  const handleRefresh = () => {
    if (viewMode === "list") {
      refreshList();
    } else {
      refreshTree();
    }
  };

  const toggleCategory = (
    categoryId
  ) => {
    setExpandedIds((previous) =>
      previous.includes(categoryId)
        ? previous.filter(
            (id) =>
              id !== categoryId
          )
        : [
            ...previous,
            categoryId,
          ]
    );
  };

  const expandAll = () => {
    setExpandedIds(
      collectExpandableIds(
        allTreeRoots
      )
    );
  };

  const collapseAll = () => {
    setExpandedIds([]);
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="ad-cat-page">
      {/* PAGE HEADER */}

      <div className="ad-cat-header">
        <div>
          <h1>Categories</h1>

          <p>
            Manage product categories,
            subcategories and attribute
            configurations.
          </p>
        </div>

        <Link
          to="/admin/categories/create"
          className="ad-cat-primary-btn"
        >
          <Plus size={19} />

          Create Category
        </Link>
      </div>

      {/* STATISTICS */}

      <div className="ad-cat-stats-grid">
        <StatCard
          title="Total Categories"
          value={
            treeError ||
            isTreeLoading
              ? "—"
              : totalTreeCategories
          }
          icon={Layers}
          type="primary"
          description="Across all categories"
        />

        <StatCard
          title="Active Categories"
          value={
            isLoading || error
              ? "—"
              : activeCount
          }
          icon={CheckCircle2}
          type="success"
          description="Current list page"
        />

        <StatCard
          title="Inactive Categories"
          value={
            isLoading || error
              ? "—"
              : inactiveCount
          }
          icon={XCircle}
          type="danger"
          description="Current list page"
        />

        <StatCard
          title="Featured Categories"
          value={
            isLoading || error
              ? "—"
              : featuredCount
          }
          icon={Star}
          type="warning"
          description="Current list page"
        />
      </div>

      {/* MAIN CONTENT CARD */}

      <div className="ad-cat-content">
        {/* TOOLBAR */}

        <div className="ad-cat-toolbar">
          <div className="ad-cat-search">
            <Search size={19} />

            <input
              type="search"
              value={search}
              maxLength={100}
              aria-label="Search categories"
              placeholder="Search by category name or slug..."
              onChange={(event) =>
                setSearch(
                  event.target.value
                )
              }
            />

            {search && (
              <button
                type="button"
                className="ad-cat-search-clear"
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

          <div className="ad-cat-toolbar-actions">
            {/* LIST AND TREE SWITCH */}

            <div className="ad-cat-view-switch">
              <button
                type="button"
                className={
                  viewMode === "list"
                    ? "ad-cat-view-active"
                    : ""
                }
                aria-pressed={
                  viewMode === "list"
                }
                onClick={() =>
                  handleViewChange(
                    "list"
                  )
                }
              >
                <List size={17} />

                List
              </button>

              <button
                type="button"
                className={
                  viewMode === "tree"
                    ? "ad-cat-view-active"
                    : ""
                }
                aria-pressed={
                  viewMode === "tree"
                }
                onClick={() =>
                  handleViewChange(
                    "tree"
                  )
                }
              >
                <FolderTree size={17} />

                Tree
              </button>
            </div>

            {/* FILTER BUTTON */}

            {viewMode === "list" && (
              <button
                type="button"
                className={`ad-cat-secondary-btn ${
                  showFilters
                    ? "ad-cat-filter-active"
                    : ""
                }`}
                aria-expanded={
                  showFilters
                }
                onClick={() =>
                  setShowFilters(
                    (previous) =>
                      !previous
                  )
                }
              >
                <SlidersHorizontal
                  size={17}
                />

                Filters

                {activeFilterCount >
                  0 && (
                  <span className="ad-cat-filter-count">
                    {
                      activeFilterCount
                    }
                  </span>
                )}
              </button>
            )}

            {/* REFRESH BUTTON */}

            <button
              type="button"
              className="ad-cat-icon-btn"
              title="Refresh categories"
              aria-label="Refresh categories"
              disabled={
                viewMode === "list"
                  ? isLoading
                  : isTreeLoading
              }
              onClick={handleRefresh}
            >
              <RefreshCw
                size={18}
                className={
                  (
                    viewMode ===
                    "list"
                      ? isLoading
                      : isTreeLoading
                  )
                    ? "ad-cat-spinner"
                    : ""
                }
              />
            </button>
          </div>
        </div>

        {/* ADVANCED FILTERS */}

        {viewMode === "list" &&
          showFilters && (
            <div className="ad-cat-filter-panel">
              <div className="ad-cat-filter-grid">
                {/* STATUS FILTER */}

                <div className="ad-cat-field">
                  <label htmlFor="cat-status">
                    Status
                  </label>

                  <select
                    id="cat-status"
                    value={
                      filters.status
                    }
                    onChange={(
                      event
                    ) =>
                      handleFilterChange(
                        "status",
                        event.target
                          .value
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

                {/* PARENT CATEGORY FILTER */}

                <div className="ad-cat-field">
                  <label htmlFor="cat-parent">
                    Parent Category
                  </label>

                  <select
                    id="cat-parent"
                    value={
                      filters.parentCategory
                    }
                    onChange={(
                      event
                    ) =>
                      handleFilterChange(
                        "parentCategory",
                        event.target
                          .value
                      )
                    }
                  >
                    <option value="">
                      All Categories
                    </option>

                    <option value="null">
                      Root Categories
                    </option>

                    {parentOptions.map(
                      (category) => (
                        <option
                          key={
                            category._id
                          }
                          value={
                            category._id
                          }
                        >
                          {"— ".repeat(
                            category.depth
                          )}

                          {
                            category.categoryName
                          }

                          {category.categoryStatus ===
                            "Inactive" &&
                            " (Inactive)"}
                        </option>
                      )
                    )}
                  </select>

                  {isTreeLoading && (
                    <small>
                      Loading parent
                      categories...
                    </small>
                  )}

                  {treeError && (
                    <small>
                      Parent categories
                      could not be
                      loaded.

                      <button
                        type="button"
                        onClick={
                          refreshTree
                        }
                      >
                        Retry
                      </button>
                    </small>
                  )}
                </div>

                {/* FEATURED FILTER */}

                <div className="ad-cat-field">
                  <label htmlFor="cat-featured">
                    Featured
                  </label>

                  <select
                    id="cat-featured"
                    value={
                      filters.featured
                    }
                    onChange={(
                      event
                    ) =>
                      handleFilterChange(
                        "featured",
                        event.target
                          .value
                      )
                    }
                  >
                    <option value="">
                      All Categories
                    </option>

                    <option value="true">
                      Featured
                    </option>

                    <option value="false">
                      Not Featured
                    </option>
                  </select>
                </div>

                {/* SORT FILTER */}

                <div className="ad-cat-field">
                  <label htmlFor="cat-sort">
                    Sort By
                  </label>

                  <select
                    id="cat-sort"
                    value={
                      filters.sort
                    }
                    onChange={(
                      event
                    ) =>
                      handleFilterChange(
                        "sort",
                        event.target
                          .value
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
                      Display Order
                    </option>
                  </select>
                </div>
              </div>

              <div className="ad-cat-filter-footer">
                <button
                  type="button"
                  className="ad-cat-secondary-btn"
                  onClick={
                    resetFilters
                  }
                >
                  <X size={15} />

                  Clear All Filters
                </button>
              </div>
            </div>
          )}

        {/* ACTIVE FILTER SUMMARY */}

        {viewMode === "list" &&
          hasFilters && (
            <div className="ad-cat-filter-summary">
              <span>
                {pagination.total} matching
                categories
              </span>

              <button
                type="button"
                onClick={resetFilters}
              >
                Clear Filters

                <X size={14} />
              </button>
            </div>
          )}

        {/* =================================
            CATEGORY LIST VIEW
        ================================= */}

        {viewMode === "list" && (
          <>
            {isLoading ? (
              <LoadingState />
            ) : error ? (
              <ErrorState
                message={error}
                onRetry={refreshList}
              />
            ) : categories.length ===
              0 ? (
              <EmptyState
                hasFilters={hasFilters}
                onReset={resetFilters}
              />
            ) : (
              <>
                <div className="ad-cat-table-wrapper">
                  <style>{`
                    .ad-root .ad-cat-page .ad-cat-table > thead.ad-cat-sticky-head {
                      position: relative;
                      z-index: 3;
                      background: #f8f9fb;
                      box-shadow: 0 2px 5px rgba(15, 23, 42, .08);
                    }
                    @media (max-width: 800px) {
                      .ad-root .ad-cat-page table.ad-cat-table { display: table; min-width: 850px; }
                      .ad-root .ad-cat-page .ad-cat-table thead { display: table-header-group; }
                      .ad-root .ad-cat-page .ad-cat-table tbody { display: table-row-group; }
                      .ad-root .ad-cat-page .ad-cat-table tr { display: table-row; width: auto; }
                      .ad-root .ad-cat-page .ad-cat-table :is(th, td) {
                        display: table-cell;
                        width: auto;
                        padding: 12px 14px;
                      }
                      .ad-root .ad-cat-page .ad-cat-table td::before { display: none; }
                    }
                  `}</style>
                  <table className="ad-cat-table">
                    <CategoryTableHeader>
                      <tr>
                        <th scope="col">Category</th>

                        <th scope="col">
                          Parent Category
                        </th>

                        <th scope="col">Attributes</th>

                        <th scope="col">Status</th>

                        <th scope="col">Featured</th>

                        <th scope="col">Sort Order</th>

                        <th scope="col">Action</th>
                      </tr>
                    </CategoryTableHeader>

                    <tbody>
                      {categories.map(
                        (category) => (
                          <tr
                            key={
                              category._id
                            }
                          >
                            {/* CATEGORY INFO */}

                            <td>
                              <div className="ad-cat-category-cell">
                                <CategoryImage
                                  category={
                                    category
                                  }
                                />

                                <div className="ad-cat-category-info">
                                  <Link
                                    to={`/admin/categories/${category._id}`}
                                    className="ad-cat-category-name"
                                  >
                                    {
                                      category.categoryName
                                    }
                                  </Link>

                                  <span className="ad-cat-slug">
                                    {
                                      category.categorySlug
                                    }
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* PARENT CATEGORY */}

                            <td>
                              {category.parentCategory ? (
                                category
                                  .parentCategory
                                  ._id ? (
                                  <Link
                                    className="ad-cat-parent-link"
                                    to={`/admin/categories/${category.parentCategory._id}`}
                                  >
                                    <Folder
                                      size={
                                        15
                                      }
                                    />

                                    {
                                      category
                                        .parentCategory
                                        .categoryName
                                    }
                                  </Link>
                                ) : (
                                  <span className="ad-cat-muted">
                                    Parent
                                    category
                                  </span>
                                )
                              ) : (
                                <span className="ad-cat-root-label">
                                  Root
                                  Category
                                </span>
                              )}
                            </td>

                            {/* ATTRIBUTE COUNT */}

                            <td>
                              <span className="ad-cat-attribute-count">
                                {category
                                  .categoryAttributes
                                  ?.length ||
                                  0}
                              </span>
                            </td>

                            {/* STATUS */}

                            <td>
                              <CategoryStatus
                                status={
                                  category.categoryStatus
                                }
                              />
                            </td>

                            {/* FEATURED */}

                            <td>
                              <FeaturedBadge
                                featured={
                                  category.categoryFeatured
                                }
                              />
                            </td>

                            {/* SORT ORDER */}

                            <td>
                              {category.categorySortOrder ??
                                0}
                            </td>

                            {/* MANAGE ACTION */}

                            <td>
                              <Link
                                to={`/admin/categories/${category._id}`}
                                className="ad-cat-manage-btn"
                              >
                                Manage

                                <ArrowUpRight
                                  size={
                                    14
                                  }
                                />
                              </Link>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>

                {/* PAGINATION */}

                <div className="ad-cat-pagination">
                  <p>
                    Showing{" "}
                    <strong>
                      {firstRecord}–
                      {lastRecord}
                    </strong>{" "}
                    of{" "}
                    <strong>
                      {pagination.total}
                    </strong>{" "}
                    categories
                  </p>

                  <div className="ad-cat-pagination-actions">
                    <button
                      type="button"
                      className="ad-cat-pagination-btn"
                      disabled={
                        !pagination.hasPreviousPage ||
                        isLoading
                      }
                      onClick={() =>
                        setPage(
                          (previous) =>
                            Math.max(
                              1,
                              previous -
                                1
                            )
                        )
                      }
                    >
                      <ChevronLeft
                        size={17}
                      />

                      Previous
                    </button>

                    <span className="ad-cat-page-indicator">
                      Page{" "}
                      {pagination.page}{" "}
                      of{" "}
                      {Math.max(
                        1,
                        pagination.totalPages
                      )}
                    </span>

                    <button
                      type="button"
                      className="ad-cat-pagination-btn"
                      disabled={
                        !pagination.hasNextPage ||
                        isLoading
                      }
                      onClick={() =>
                        setPage(
                          (previous) =>
                            previous +
                            1
                        )
                      }
                    >
                      Next

                      <ChevronRight
                        size={17}
                      />
                    </button>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {/* =================================
            CATEGORY TREE VIEW
        ================================= */}

        {viewMode === "tree" && (
          <div className="ad-cat-tree-container">
            {isTreeLoading ? (
              <LoadingState
                message="Loading category hierarchy..."
              />
            ) : treeError ? (
              <ErrorState
                message={treeError}
                onRetry={refreshTree}
              />
            ) : !treeHasResults ? (
              <EmptyState
                hasFilters={Boolean(
                  search.trim()
                )}
                onReset={() => {
                  setSearch("");

                  setDebouncedSearch("");
                }}
              />
            ) : (
              <>
                <div className="ad-cat-tree-header">
                  <div>
                    <h3>
                      Category Hierarchy
                    </h3>

                    <p>
                      {totalTreeCategories}{" "}
                      total categories
                    </p>
                  </div>

                  <div className="ad-cat-tree-actions">
                    <button
                      type="button"
                      className="ad-cat-secondary-btn"
                      disabled={Boolean(
                        debouncedSearch
                      )}
                      onClick={
                        expandAll
                      }
                    >
                      Expand All
                    </button>

                    <button
                      type="button"
                      className="ad-cat-secondary-btn"
                      disabled={Boolean(
                        debouncedSearch
                      )}
                      onClick={
                        collapseAll
                      }
                    >
                      Collapse All
                    </button>
                  </div>
                </div>

                <div className="ad-cat-tree-list">
                  {visibleTree.map(
                    (category) => (
                      <CategoryTreeNode
                        key={
                          category._id
                        }
                        category={
                          category
                        }
                        expandedIds={
                          expandedIds
                        }
                        onToggle={
                          toggleCategory
                        }
                        forceExpanded={Boolean(
                          debouncedSearch
                        )}
                      />
                    )
                  )}
                </div>

                {/* UNMATCHED CATEGORIES */}

                {visibleUnmatchedTree.length >
                  0 && (
                  <div className="ad-cat-unmatched">
                    <div className="ad-cat-unmatched-heading">
                      <AlertCircle
                        size={18}
                      />

                      <div>
                        <h4>
                          Unmatched
                          Categories
                        </h4>

                        <p>
                          These categories
                          have a parent
                          that is not
                          present in the
                          returned tree.
                        </p>
                      </div>
                    </div>

                    {visibleUnmatchedTree.map(
                      (category) => (
                        <CategoryTreeNode
                          key={
                            category._id
                          }
                          category={
                            category
                          }
                          expandedIds={
                            expandedIds
                          }
                          onToggle={
                            toggleCategory
                          }
                          forceExpanded={Boolean(
                            debouncedSearch
                          )}
                        />
                      )
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AllCategories;