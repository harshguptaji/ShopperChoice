import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Search, RefreshCw, X, ChevronLeft, ChevronRight } from "lucide-react";

import AllProductCard from "./AllProductCard";
import {
  fetchCustomerProducts,
  fetchCustomerProductFilters,
  setCustomerProductFilters,
  setCustomerProductPage,
  resetCustomerProductFilters,
  selectCustomerProductQuery,
  selectCustomerProductListing,
  selectCustomerProductFilters,
} from "../features/products/customerProductSlice";

import { formatProductPrice } from "../features/products/customerProductAPI";
import "../styling/ProductFilter.css";
import "../styling/CustomerCatalog.css";

const SORT_OPTIONS = [
  ["latest", "Newest first"],
  ["featured", "Featured"],
  ["priceLow", "Price: low to high"],
  ["priceHigh", "Price: high to low"],
  ["rating", "Top rated"],
  ["discount", "Highest discount"],
  ["name", "Name A–Z"],
];

const valuesOf = (value) =>
  Array.isArray(value) ? value : value == null ? [] : [value];

const valueLabel = (value) =>
  typeof value === "boolean" ? (value ? "Yes" : "No") : String(value);

function SortSelect({ value, onChange }) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label="Sort products">
      {SORT_OPTIONS.map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </select>
  );
}

function SearchBox({ initialValue, onSearch }) {
  const [draft, setDraft] = useState(initialValue || "");

  return (
    <form
      className="catalog-search"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(draft.trim());
      }}>
      <Search size={19} aria-hidden="true" />
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Search products..."
        aria-label="Search products"
        maxLength={100}
        type="search"
      />
      <button type="submit">Search</button>
    </form>
  );
}

// Show the real price bounds returned by the API. Both range values and
// Redux query values are in paise, including zero. Only formatting uses rupees.
// Apply explicitly to avoid sending dozens of requests during a slider drag.
function PriceFilter({ range, selectedMax, onApply }) {
  const ceiling = Math.max(
    Number.isSafeInteger(range?.max) ? range.max : 0,
    Number.isSafeInteger(selectedMax) ? selectedMax : 0,
  );

  const [draft, setDraft] = useState(selectedMax ?? ceiling);

  return (
    <div className="filter-group">
      <label htmlFor="catalog-price">Maximum price</label>
      {ceiling > 0 || selectedMax != null ? (
        <>
          <div className="range-value">Up to {formatProductPrice(draft)}</div>
          <input
            id="catalog-price"
            type="range"
            min={0}
            max={Math.max(1, ceiling)}
            step={1}
            value={draft}
            onChange={(event) => setDraft(Number(event.target.value))}
            disabled={ceiling === 0}
          />
          <div className="range-labels">
            <span>{formatProductPrice(0)}</span>
            <span>{formatProductPrice(ceiling)}</span>
          </div>
          <div className="catalog-filter-actions">
            <button type="button" onClick={() => onApply(draft)}>
              Apply
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(ceiling);
                onApply(null);
              }}>
              Any price
            </button>
          </div>
        </>
      ) : (
        <p className="catalog-muted">No price range available.</p>
      )}
    </div>
  );
}

function NumericRange({ attribute, selection, onApply }) {
  const range =
    selection && !Array.isArray(selection) && typeof selection === "object"
      ? selection
      : {};

  const [min, setMin] = useState(range.min ?? "");
  const [max, setMax] = useState(range.max ?? "");
  const invalid =
    (min !== "" && !Number.isFinite(Number(min))) ||
    (max !== "" && !Number.isFinite(Number(max))) ||
    (min !== "" && max !== "" && Number(min) > Number(max));

  return (
    <form
      className="catalog-number-range"
      onSubmit={(event) => {
        event.preventDefault();
        if (invalid) return;
        onApply({
          ...(min !== "" ? { min: Number(min) } : {}),
          ...(max !== "" ? { max: Number(max) } : {}),
        });
      }}>
      <div>
        <input
          type="number"
          step="any"
          value={min}
          placeholder="Min"
          aria-label={`Minimum ${attribute.attributeName}`}
          onChange={(event) => setMin(event.target.value)}
        />
        <input
          type="number"
          step="any"
          value={max}
          placeholder="Max"
          aria-label={`Maximum ${attribute.attributeName}`}
          onChange={(event) => setMax(event.target.value)}
        />
      </div>
      <button type="submit" disabled={invalid || (min === "" && max === "")}>
        Apply range
      </button>
      {invalid && (
        <p className="catalog-error-text">Check the minimum and maximum.</p>
      )}
    </form>
  );
}

export default function ProductFilter({ onAdd }) {
  const dispatch = useDispatch();

  const query = useSelector(selectCustomerProductQuery);
  const listing = useSelector(selectCustomerProductListing);
  const filters = useSelector(selectCustomerProductFilters);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [reload, setReload] = useState(0);
  const [facetSnapshot, setFacetSnapshot] = useState(null);

  // Keep the previous facet controls while recalculating the counts.
  // Never display attributes from a different category while loading.
  const categoryKey = JSON.stringify([query.category, query.categoryId]);
  if (filters.data && facetSnapshot?.data !== filters.data) {
    setFacetSnapshot({ data: filters.data, categoryKey });
  }

  const categoryFacets = filters.data || facetSnapshot?.data;
  const facets =
    filters.data ||
    (facetSnapshot?.categoryKey === categoryKey ? facetSnapshot.data : null);

  const items = listing.data?.items || [];
  const pagination = listing.data?.pagination;
  const total = pagination?.total;
  const isListingLoading = ["idle", "loading"].includes(listing.status);
  const isFiltersLoading = ["idle", "loading"].includes(filters.status);

  // Redux invalidates previous request IDs whenever the query changes;
  // abort here as well to prevent stale network work. Debounce rapid
  // option changes. Search and numeric/price ranges submit explicitly.
  const queryKey = JSON.stringify(query);
  const {
    page: ignoredPage,
    limit: ignoredLimit,
    sort: ignoredSort,
    ...facetQuery
  } = query;
  void ignoredPage;
  void ignoredLimit;
  void ignoredSort;
  const facetsKey = JSON.stringify(facetQuery);

  useEffect(() => {
    let task;
    const timer = window.setTimeout(() => {
      task = dispatch(fetchCustomerProducts());
    }, 200);

    return () => {
      window.clearTimeout(timer);
      task?.abort();
    };
  }, [dispatch, queryKey, reload]);

  useEffect(() => {
    let task;
    const timer = window.setTimeout(() => {
      task = dispatch(fetchCustomerProductFilters());
    }, 300);

    return () => {
      window.clearTimeout(timer);
      task?.abort();
    };
  }, [dispatch, facetsKey, reload]);

  const patch = (changes) => dispatch(setCustomerProductFilters(changes));

  const reset = () => {
    dispatch(resetCustomerProductFilters());
    setReload((n) => n + 1);
  };

  const chooseCategory = (slug) =>
    patch({
      category: slug ? [slug] : [],
      categoryId: [],
      attributes: {},
    });

  const setAttribute = (code, value) => {
    const next = { ...query.attributes };
    if (Array.isArray(value) ? value.length === 0 : value == null) {
      delete next[code];
    } else {
      next[code] = value;
    }
    patch({ attributes: next });
  };

  const toggleAttribute = (code, value) => {
    // Keep exact API types: false !== "false", 8 !== "8".
    const current = query.attributes[code];
    const selected = Array.isArray(current) ? current : [];
    setAttribute(
      code,
      selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value],
    );
  };

  const toggleBrand = (brand) => {
    const useIds = valuesOf(query.brandId).length > 0;
    const field = useIds ? "brandId" : "brand";
    const value = useIds ? brand._id : brand.brandSlug;
    const selected = valuesOf(query[field]);
    patch({
      [field]: selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value],
    });
  };

  // Selected filters must remain removable even if the API currently
  // returns no options or no products for an impossible combination.
  const chips = [];
  const chip = (key, label, remove) => chips.push({ key, label, remove });

  if (query.search) chip("search", query.search, () => patch({ search: "" }));
  for (const slug of valuesOf(query.category)) {
    const category = categoryFacets?.categories?.find(
      (item) => item.categorySlug === slug,
    );
    chip(`category-${slug}`, category?.categoryName || slug, () =>
      chooseCategory(""),
    );
  }
  for (const id of valuesOf(query.categoryId)) {
    const category = categoryFacets?.categories?.find(
      (item) => item._id === id,
    );
    chip(`category-${id}`, category?.categoryName || "Category", () =>
      chooseCategory(""),
    );
  }
  for (const field of ["brand", "brandId"]) {
    for (const value of valuesOf(query[field])) {
      const brand = facets?.brands?.find(
        (item) => (field === "brand" ? item.brandSlug : item._id) === value,
      );
      chip(
        `brand-${value}`,
        brand?.brandName || (field === "brand" ? value : "Brand"),
        () =>
          patch({
            [field]: valuesOf(query[field]).filter((item) => item !== value),
          }),
      );
    }
  }
  if (query.minPrice != null) {
    chip("min-price", `From ${formatProductPrice(query.minPrice)}`, () =>
      patch({ minPrice: null }),
    );
  }
  if (query.maxPrice != null) {
    chip("max-price", `Up to ${formatProductPrice(query.maxPrice)}`, () =>
      patch({ maxPrice: null }),
    );
  }
  if (query.minRating != null) {
    chip("rating", `★ ${query.minRating}+`, () => patch({ minRating: null }));
  }
  if (query.inStock != null) {
    chip("stock", query.inStock ? "In stock" : "Out of stock", () =>
      patch({ inStock: null }),
    );
  }
  if (query.featured != null) {
    chip("featured", query.featured ? "Featured" : "Not featured", () =>
      patch({ featured: null }),
    );
  }

  for (const [code, selected] of Object.entries(query.attributes || {})) {
    const attribute = facets?.attributes?.find(
      (item) => item.attributeCode === code,
    );
    const label = attribute?.attributeName || code;

    if (selected && typeof selected === "object" && !Array.isArray(selected)) {
      chip(
        `attribute-${code}-range`,
        `${label}: ${selected.min ?? "Any"} – ${selected.max ?? "Any"}`,
        () => setAttribute(code, null),
      );
    } else {
      for (const value of valuesOf(selected)) {
        const option = attribute?.options?.find((item) => item.value === value);
        chip(
          `attribute-${code}-${JSON.stringify(value)}`,
          `${label}: ${option?.label || valueLabel(value)}`,
          () =>
            setAttribute(
              code,
              valuesOf(selected).filter((item) => item !== value),
            ),
        );
      }
    }
  }

  const changePage = (page) => {
    dispatch(setCustomerProductPage(page));
    document.getElementById("catalog-results")?.scrollIntoView({
      block: "start",
      behavior: "smooth",
    });
  };

  return (
    <main className="catalog-page customer-catalog">
      <div className="mobile-controls">
        <button
          type="button"
          aria-expanded={filtersOpen}
          aria-controls="catalog-filter-panel"
          onClick={() => setFiltersOpen((current) => !current)}>
          Filters {chips.length > 0 && <b>{chips.length}</b>}
        </button>
        <SortSelect value={query.sort} onChange={(sort) => patch({ sort })} />
      </div>

      {filtersOpen && (
        <button
          type="button"
          className="catalog-filter-backdrop"
          aria-label="Close filters"
          onClick={() => setFiltersOpen(false)}
        />
      )}

      <div className="catalog-layout">
        <aside
          id="catalog-filter-panel"
          className={`filter-panel ${filtersOpen ? "is-open" : ""}`}
          aria-label="Product filters"
          onKeyDown={(event) => {
            if (event.key === "Escape") setFiltersOpen(false);
          }}>
          <div className="filter-heading">
            <h2>Filters</h2>
            <button type="button" onClick={reset}>
              Reset all
            </button>
          </div>

          {isFiltersLoading && (
            <p className="catalog-muted" role="status">
              Updating filters…
            </p>
          )}
          {filters.status === "failed" && (
            <div className="catalog-inline-error" role="alert">
              {filters.error?.message || "Unable to load filters."}
              <button type="button" onClick={() => setReload((n) => n + 1)}>
                Retry
              </button>
            </div>
          )}

          <fieldset className="filter-group category-filter">
            <legend>Category</legend>
            <div className="category-options">
              <label>
                <input
                  type="radio"
                  name="catalog-category"
                  checked={
                    !valuesOf(query.category).length &&
                    !valuesOf(query.categoryId).length
                  }
                  onChange={() => chooseCategory("")}
                />
                <span>All products</span>
              </label>

              {(categoryFacets?.categories || []).map((category) => (
                <label key={category._id}>
                  <input
                    type="radio"
                    name="catalog-category"
                    checked={
                      valuesOf(query.category).includes(
                        category.categorySlug,
                      ) || valuesOf(query.categoryId).includes(category._id)
                    }
                    onChange={() => chooseCategory(category.categorySlug)}
                  />
                  <span>
                    {category.categoryAncestors?.length > 0 ? "↳ " : ""}
                    {category.categoryName} <small>({category.count})</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {(facets?.brands || []).length > 0 && (
            <fieldset className="filter-group">
              <legend>Brand</legend>
              <div className="attribute-options">
                {facets.brands.map((brand) => (
                  <label key={brand._id}>
                    <input
                      type="checkbox"
                      checked={
                        valuesOf(query.brand).includes(brand.brandSlug) ||
                        valuesOf(query.brandId).includes(brand._id)
                      }
                      onChange={() => toggleBrand(brand)}
                    />
                    <span>
                      {brand.brandName} <small>({brand.count})</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <PriceFilter
            key={`${facets?.priceRange?.max ?? "none"}:${query.maxPrice ?? "all"}`}
            range={facets?.priceRange}
            selectedMax={query.maxPrice}
            onApply={(maxPrice) =>
              patch({
                maxPrice,
                ...(maxPrice != null &&
                query.minPrice != null &&
                query.minPrice > maxPrice
                  ? { minPrice: null }
                  : {}),
              })
            }
          />

          <div className="filter-group">
            <label htmlFor="catalog-rating">Minimum rating</label>
            <select
              id="catalog-rating"
              value={query.minRating ?? ""}
              onChange={(event) =>
                patch({
                  minRating:
                    event.target.value === ""
                      ? null
                      : Number(event.target.value),
                })
              }>
              <option value="">All ratings</option>
              {(
                facets?.ratings || [5, 4, 3, 2, 1].map((value) => ({ value }))
              ).map((rating) => (
                <option key={rating.value} value={rating.value}>
                  ★ {rating.value} and above
                  {rating.count == null ? "" : ` (${rating.count})`}
                </option>
              ))}
              {query.minRating != null &&
                ![5, 4, 3, 2, 1].includes(query.minRating) && (
                  <option value={query.minRating}>
                    ★ {query.minRating} and above
                  </option>
                )}
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="catalog-stock">Availability</label>
            <select
              id="catalog-stock"
              value={query.inStock == null ? "" : String(query.inStock)}
              onChange={(event) =>
                patch({
                  inStock:
                    event.target.value === ""
                      ? null
                      : event.target.value === "true",
                })
              }>
              <option value="">All products</option>
              <option value="true">In stock</option>
              <option value="false">Out of stock</option>
            </select>
          </div>

          {(facets?.attributes || []).map((attribute) => {
            const code = attribute.attributeCode;
            if (!code) return null;
            const selected = query.attributes[code];
            return (
              <fieldset
                className="filter-group attribute-group"
                key={attribute.attributeId}>
                <legend>
                  {attribute.attributeName}
                  {attribute.attributeUnit
                    ? ` (${attribute.attributeUnit})`
                    : ""}
                </legend>
                <div className="attribute-options">
                  {(attribute.options || []).map((option) => (
                    <label key={JSON.stringify(option.value)}>
                      <input
                        type="checkbox"
                        checked={
                          Array.isArray(selected) &&
                          selected.includes(option.value)
                        }
                        onChange={() => toggleAttribute(code, option.value)}
                      />
                      <span>
                        {attribute.attributeType === "Color" &&
                          /^#[0-9a-f]{6}$/i.test(option.colorCode || "") && (
                            <i
                              className="catalog-color-swatch"
                              style={{ backgroundColor: option.colorCode }}
                            />
                          )}
                        {option.label || valueLabel(option.value)}{" "}
                        <small>({option.count})</small>
                      </span>
                    </label>
                  ))}
                </div>
                {attribute.attributeType === "Number" && (
                  <NumericRange
                    key={JSON.stringify(selected ?? null)}
                    attribute={attribute}
                    selection={selected}
                    onApply={(range) => setAttribute(code, range)}
                  />
                )}
                {attribute.hasMoreOptions && (
                  <p className="catalog-muted">
                    Showing {attribute.options.length} of{" "}
                    {attribute.optionCount} options.
                  </p>
                )}
              </fieldset>
            );
          })}

          {!isFiltersLoading &&
            filters.status === "succeeded" &&
            !(facets?.attributes || []).length && (
              <p className="catalog-muted">
                No additional attribute filters for these results.
              </p>
            )}

          <button
            type="button"
            className="show-results"
            onClick={() => setFiltersOpen(false)}>
            {typeof total === "number"
              ? `Show ${total} products`
              : "View results"}
          </button>
        </aside>

        <section
          className="results-section"
          id="catalog-results"
          aria-busy={isListingLoading}>
          <div className="catalog-search-row">
            <SearchBox
              key={query.search}
              initialValue={query.search}
              onSearch={(search) => patch({ search })}
            />
            <button
              className="catalog-refresh"
              type="button"
              onClick={() => setReload((n) => n + 1)}
              title="Refresh products and filters"
              aria-label="Refresh products and filters">
              <RefreshCw size={18} aria-hidden="true" />
            </button>
          </div>

          {chips.length > 0 && (
            <div
              className="catalog-active-filters"
              aria-label="Applied filters">
              {chips.map(({ key, label, remove }) => (
                <button
                  type="button"
                  key={key}
                  onClick={remove}
                  aria-label={`Remove ${label}`}>
                  {label}
                  <X size={13} aria-hidden="true" />
                </button>
              ))}
              <button type="button" onClick={reset}>
                Clear all
              </button>
            </div>
          )}

          <div className="results-toolbar">
            <div role="status">
              {typeof total === "number" ? (
                <>
                  <strong>{total}</strong> products found
                </>
              ) : listing.status === "failed" ? (
                "Unable to load products"
              ) : (
                "Finding products…"
              )}
            </div>
            <label>
              Sort by
              <SortSelect
                value={query.sort}
                onChange={(sort) => patch({ sort })}
              />
            </label>
          </div>

          {listing.status === "failed" && (
            <div className="empty-state" role="alert">
              <h2>Unable to load products</h2>
              <p>{listing.error?.message || "Please try again."}</p>
              <button type="button" onClick={() => setReload((n) => n + 1)}>
                Retry
              </button>
            </div>
          )}

          {isListingLoading && items.length === 0 && (
            <div className="empty-state" role="status">
              <h2>Loading products…</h2>
            </div>
          )}

          {listing.status !== "failed" && items.length > 0 && (
            <div className="product-grid">
              {items.map((product) => (
                <AllProductCard
                  key={product._id}
                  product={product}
                  onAdd={onAdd}
                />
              ))}
            </div>
          )}

          {listing.status === "succeeded" && items.length === 0 && (
            <div className="empty-state">
              <h2>No matching products</h2>
              <p>
                {query.page > 1
                  ? "Return to the first page."
                  : "Try changing or clearing your filters."}
              </p>
              <button
                type="button"
                onClick={query.page > 1 ? () => changePage(1) : reset}>
                {query.page > 1 ? "First page" : "Clear filters"}
              </button>
            </div>
          )}

          {listing.status === "succeeded" &&
            pagination &&
            (pagination.totalPages > 1 || query.page > 1) && (
              <nav className="catalog-pagination" aria-label="Product pages">
                <button
                  type="button"
                  disabled={!pagination.hasPreviousPage}
                  onClick={() => changePage(Math.max(1, query.page - 1))}>
                  <ChevronLeft size={16} aria-hidden="true" /> Previous
                </button>
                <span>
                  Page {query.page} of {Math.max(1, pagination.totalPages)}
                </span>
                <button
                  type="button"
                  disabled={!pagination.hasNextPage}
                  onClick={() => changePage(query.page + 1)}>
                  Next <ChevronRight size={16} aria-hidden="true" />
                </button>
              </nav>
            )}
        </section>
      </div>
    </main>
  );
}
