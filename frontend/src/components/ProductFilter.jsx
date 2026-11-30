// import { useMemo, useState } from "react";
// import Productcard from "./AllProductCard";
// // import ProductDetailsModal from "./ProductDetailModal";
// import catalog from "../data/CategoryFilter.json";
// // import productDetails from "../DATA/productDetail.json";
// import "../styling/ProductFilter.css";

// const MAX_PRICE = 25000;

// function productHasValue(product, key, value) {
//   if (key === "size") return product.availableSizes.includes(value);

//   if (key === "color" && product.variants.length > 0) {
//     return product.variants.some((variant) => variant.color === value);
//   }

//   return product.attributes[key]?.includes(value) ?? false;
// }

// function getCardProduct(product, selectedFilters) {
//   const selectedColors = selectedFilters.color ?? [];

//   if (selectedColors.length === 0 || product.variants.length === 0) {
//     return product;
//   }

//   const selectedVariant = selectedColors
//     .map((color) => product.variants.find((variant) => variant.color === color))
//     .find(Boolean);

//   if (!selectedVariant) return product;

//   return {
//     ...product,
//     image: selectedVariant.image,
//     details: [selectedVariant.color, `${product.availableSizes.length} sizes`],
//   };
// }

// export default function ProductFilter() {
//   const [categoryName, setCategoryName] = useState("All");
//   const [sort, setSort] = useState("featured");
//   const [maxPrice, setMaxPrice] = useState(MAX_PRICE);
//   const [minRating, setMinRating] = useState(0);
//   const [selectedFilters, setSelectedFilters] = useState({});
//   const [filtersOpen, setFiltersOpen] = useState(false);
//   const [notice, setNotice] = useState("");

//   const selectedCategory = catalog.categories.find(
//     (category) => category.name === categoryName,
//   );

//   const chooseCategory = (name) => {
//     setCategoryName(name);
//     setSelectedFilters({});
//   };

//   const toggleFilter = (key, value) => {
//     setSelectedFilters((current) => {
//       const values = current[key] ?? [];
//       const nextValues = values.includes(value)
//         ? values.filter((item) => item !== value)
//         : [...values, value];
//       const next = { ...current, [key]: nextValues };

//       if (nextValues.length === 0) delete next[key];
//       return next;
//     });
//   };

//   const resetFilters = () => {
//     setCategoryName("All");
//     setSort("featured");
//     setMaxPrice(MAX_PRICE);
//     setMinRating(0);
//     setSelectedFilters({});
//   };

//   const filteredProducts = useMemo(() => {
//     const result = catalog.products
//       .filter((product) => {
//         const matchesCategory =
//           categoryName === "All" || product.category === categoryName;
//         const matchesPrice = product.priceValue <= maxPrice;
//         const matchesRating = product.rating >= minRating;

//         // OR inside each attribute; AND between different attributes.
//         const matchesAttributes = Object.entries(selectedFilters).every(
//           ([key, values]) =>
//             values.length === 0 ||
//             values.some((value) => productHasValue(product, key, value)),
//         );

//         return matchesCategory && matchesPrice && matchesRating && matchesAttributes;
//       })
//       .map((product) => getCardProduct(product, selectedFilters));

//     return [...result].sort((a, b) => {
//       if (sort === "price-low") return a.priceValue - b.priceValue;
//       if (sort === "price-high") return b.priceValue - a.priceValue;
//       if (sort === "rating") return b.rating - a.rating;
//       return a.id - b.id;
//     });
//   }, [categoryName, sort, maxPrice, minRating, selectedFilters]);

//   const addProduct = (product) => {
//     setNotice(`${product.name} added to cart`);
//     window.setTimeout(() => setNotice(""), 1800);
//   };

//   const openProduct = (product) => {
//     setActiveProduct(product);

//     const details = productDetails.products.find((item) => item.id === product.id) ?? null;
//     setDetailProduct(details);

//     if (!details) {
//       setDetailColor("");
//       setDetailSize("");
//       return;
//     }

//     const preferredColor = selectedFilters.color?.find((value) =>
//       details.colors.some((color) => color.name === value),
//     );
//     const firstColor =
//       details.colors.find((color) => color.name === preferredColor) ?? details.colors[0];

//     setDetailColor(firstColor?.name ?? "");
//     setDetailSize(firstColor?.sizes[0]?.size ?? "");
//   };

// //   const closeProduct = () => {
// //     setActiveProduct(null);
// //     setDetailProduct(null);
// //     setDetailColor("");
// //     setDetailSize("");
// //   };

// //   const changeDetailColor = (color) => {
// //     setDetailColor(color.name);
// //     setDetailSize(color.sizes[0]?.size ?? "");
// //   };

//   const activeFilterCount =
//     Object.values(selectedFilters).flat().length +
//     (categoryName !== "All" ? 1 : 0) +
//     (maxPrice < MAX_PRICE ? 1 : 0) +
//     (minRating > 0 ? 1 : 0);

//   return (
//     <main className="catalog-page">
//       <div className="mobile-controls">
//         <button type="button" onClick={() => setFiltersOpen((open) => !open)}>
//           Filters {activeFilterCount > 0 && <b>{activeFilterCount}</b>}
//         </button>

//         <select
//           value={sort}
//           onChange={(event) => setSort(event.target.value)}
//           aria-label="Sort products"
//         >
//           <option value="featured">Featured</option>
//           <option value="price-low">Price: low to high</option>
//           <option value="price-high">Price: high to low</option>
//           <option value="rating">Top rated</option>
//         </select>
//       </div>

//       <div className="catalog-layout">
//         <aside className={`filter-panel ${filtersOpen ? "is-open" : ""}`}>
//           <div className="filter-heading">
//             <div>
//               <p>Refine results</p>
//               <h2>Filters</h2>
//             </div>
//             <button type="button" onClick={resetFilters}>
//               Reset all
//             </button>
//           </div>

//           <fieldset className="filter-group category-filter">
//             <legend>Category</legend>
//             <div className="category-options">
//               <label>
//                 <input
//                   type="radio"
//                   name="category"
//                   checked={categoryName === "All"}
//                   onChange={() => chooseCategory("All")}
//                 />
//                 <span>All products</span>
//               </label>

//               {catalog.categories.map((category) => (
//                 <label key={category.id}>
//                   <input
//                     type="radio"
//                     name="category"
//                     checked={categoryName === category.name}
//                     onChange={() => chooseCategory(category.name)}
//                   />
//                   <span>{category.name}</span>
//                 </label>
//               ))}
//             </div>
//           </fieldset>

//           <div className="filter-group">
//             <label htmlFor="price-range">Maximum price</label>
//             <div className="range-value">Up to ₹{maxPrice.toLocaleString("en-IN")}</div>
//             <input
//               id="price-range"
//               type="range"
//               min="500"
//               max={MAX_PRICE}
//               step="500"
//               value={maxPrice}
//               onChange={(event) => setMaxPrice(Number(event.target.value))}
//             />
//             <div className="range-labels">
//               <span>₹500</span>
//               <span>₹25,000</span>
//             </div>
//           </div>

//           <div className="filter-group">
//             <label htmlFor="rating-filter">Minimum rating</label>
//             <select
//               id="rating-filter"
//               value={minRating}
//               onChange={(event) => setMinRating(Number(event.target.value))}
//             >
//               <option value="0">All ratings</option>
//               <option value="4.5">★ 4.5 and above</option>
//               <option value="4.7">★ 4.7 and above</option>
//               <option value="4.8">★ 4.8 and above</option>
//             </select>
//           </div>

//           {selectedCategory ? (
//             selectedCategory.attributes.map((attribute) => (
//               <fieldset className="filter-group attribute-group" key={attribute.key}>
//                 <legend>{attribute.label}</legend>
//                 <div className="attribute-options">
//                   {attribute.values.map((value) => (
//                     <label key={value}>
//                       <input
//                         type="checkbox"
//                         checked={(selectedFilters[attribute.key] ?? []).includes(value)}
//                         onChange={() => toggleFilter(attribute.key, value)}
//                       />
//                       <span>{value}</span>
//                     </label>
//                   ))}
//                 </div>
//               </fieldset>
//             ))
//           ) : (
//             <div className="category-tip">
//               <span>Dynamic attributes</span>
//               <p>Select a category to see its specific filters.</p>
//             </div>
//           )}

//           <button
//             className="show-results"
//             type="button"
//             onClick={() => setFiltersOpen(false)}
//           >
//             Show {filteredProducts.length} products
//           </button>
//         </aside>

//         <section className="results-section" aria-live="polite">
//           <div className="results-toolbar">
//             <div>
//               <strong>{filteredProducts.length}</strong> products found
//             </div>
//             <label>
//               Sort by
//               <select value={sort} onChange={(event) => setSort(event.target.value)}>
//                 <option value="featured">Featured</option>
//                 <option value="price-low">Price: low to high</option>
//                 <option value="price-high">Price: high to low</option>
//                 <option value="rating">Top rated</option>
//               </select>
//             </label>
//           </div>

//           {filteredProducts.length > 0 ? (
//             <div className="product-grid">
//               {filteredProducts.map((product) => (
//                 <Productcard
//                   key={product.id}
//                   product={product}
//                   onAdd={addProduct}
//                   onOpen={openProduct}
//                 />
//               ))}
//             </div>
//           ) : (
//             <div className="empty-state">
//               <span>⌕</span>
//               <h2>No matching products</h2>
//               <p>Try changing or clearing your filters.</p>
//               <button type="button" onClick={resetFilters}>
//                 Clear filters
//               </button>
//             </div>
//           )}
//         </section>
//       </div>
// {/* 
//       <ProductDetailsModal
//         product={activeProduct}
//         details={detailProduct}
//         selectedColor={detailColor}
//         selectedSize={detailSize}
//         onColorChange={changeDetailColor}
//         onSizeChange={setDetailSize}
//         onAdd={addProduct}
//         onClose={closeProduct}
//       /> */}

//       {notice && (
//         <div className="toast" role="status">
//           ✓ {notice}
//         </div>
//       )}
//     </main>
//   );
// }

import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import Productcard from "./AllProductCard";
import catalog from "../data/CategoryFilter.json";
import "../styling/ProductFilter.css";

const MAX_PRICE = 25000;

function productHasValue(product, key, value) {
  if (key === "size") {
    return product.availableSizes?.includes(value) ?? false;
  }

  if (key === "color" && product.variants?.length > 0) {
    return product.variants.some(
      (variant) => variant.color === value
    );
  }

  return product.attributes?.[key]?.includes(value) ?? false;
}

function getCardProduct(product, selectedFilters) {
  const selectedColors = selectedFilters.color ?? [];

  if (
    selectedColors.length === 0 ||
    !product.variants?.length
  ) {
    return product;
  }

  const selectedVariant = selectedColors
    .map((color) =>
      product.variants.find(
        (variant) => variant.color === color
      )
    )
    .find(Boolean);

  if (!selectedVariant) {
    return product;
  }

  return {
    ...product,
    image: selectedVariant.image,
    details: [
      selectedVariant.color,
      `${product.availableSizes?.length ?? 0} sizes`,
    ],
  };
}

export default function ProductFilter() {
  const navigate = useNavigate();

  const [categoryName, setCategoryName] = useState("All");
  const [sort, setSort] = useState("featured");
  const [maxPrice, setMaxPrice] = useState(MAX_PRICE);
  const [minRating, setMinRating] = useState(0);
  const [selectedFilters, setSelectedFilters] = useState({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const selectedCategory = catalog.categories.find(
    (category) => category.name === categoryName
  );

  const chooseCategory = (name) => {
    setCategoryName(name);
    setSelectedFilters({});
  };

  const toggleFilter = (key, value) => {
    setSelectedFilters((current) => {
      const currentValues = current[key] ?? [];

      const nextValues = currentValues.includes(value)
        ? currentValues.filter((item) => item !== value)
        : [...currentValues, value];

      const updatedFilters = {
        ...current,
        [key]: nextValues,
      };

      if (nextValues.length === 0) {
        delete updatedFilters[key];
      }

      return updatedFilters;
    });
  };

  const resetFilters = () => {
    setCategoryName("All");
    setSort("featured");
    setMaxPrice(MAX_PRICE);
    setMinRating(0);
    setSelectedFilters({});
  };

  const filteredProducts = useMemo(() => {
    const result = catalog.products
      .filter((product) => {
        const matchesCategory =
          categoryName === "All" ||
          product.category === categoryName;

        const matchesPrice =
          product.priceValue <= maxPrice;

        const matchesRating =
          product.rating >= minRating;

        /*
         * OR inside the same filter:
         * Black OR White
         *
         * AND between different filters:
         * Black AND Size 8
         */
        const matchesAttributes = Object.entries(
          selectedFilters
        ).every(([key, values]) => {
          if (values.length === 0) {
            return true;
          }

          return values.some((value) =>
            productHasValue(product, key, value)
          );
        });

        return (
          matchesCategory &&
          matchesPrice &&
          matchesRating &&
          matchesAttributes
        );
      })
      .map((product) =>
        getCardProduct(product, selectedFilters)
      );

    return [...result].sort((a, b) => {
      if (sort === "price-low") {
        return a.priceValue - b.priceValue;
      }

      if (sort === "price-high") {
        return b.priceValue - a.priceValue;
      }

      if (sort === "rating") {
        return b.rating - a.rating;
      }

      return a.id - b.id;
    });
  }, [
    categoryName,
    sort,
    maxPrice,
    minRating,
    selectedFilters,
  ]);

  const addProduct = (product) => {
    setNotice(`${product.name} added to cart`);

    window.setTimeout(() => {
      setNotice("");
    }, 1800);
  };

  // const openProduct = (product) => {
  //   // if (!product?.slug) {
  //   //   console.error(
  //   //     `Slug is missing for product: ${
  //   //       product?.name ?? "Unknown product"
  //   //     }`
  //   //   );

  //   //   return;
  //   // }
  //   console.log(`/products/daily-essentials-set`);

  //   navigate(
  //     `/products/${product.slug}`
  //   );
  // };

  const activeFilterCount =
    Object.values(selectedFilters).flat().length +
    (categoryName !== "All" ? 1 : 0) +
    (maxPrice < MAX_PRICE ? 1 : 0) +
    (minRating > 0 ? 1 : 0);

  return (
    <main className="catalog-page">
      <div className="mobile-controls">
        <button
          type="button"
          onClick={() =>
            setFiltersOpen((current) => !current)
          }
        >
          Filters

          {activeFilterCount > 0 && (
            <b>{activeFilterCount}</b>
          )}
        </button>

        <select
          value={sort}
          onChange={(event) =>
            setSort(event.target.value)
          }
          aria-label="Sort products"
        >
          <option value="featured">Featured</option>

          <option value="price-low">
            Price: low to high
          </option>

          <option value="price-high">
            Price: high to low
          </option>

          <option value="rating">Top rated</option>
        </select>
      </div>

      <div className="catalog-layout">
        <aside
          className={`filter-panel ${
            filtersOpen ? "is-open" : ""
          }`}
        >
          <div className="filter-heading">
            <div>
              <p>Refine results</p>
              <h2>Filters</h2>
            </div>

            <button
              type="button"
              onClick={resetFilters}
            >
              Reset all
            </button>
          </div>

          <fieldset className="filter-group category-filter">
            <legend>Category</legend>

            <div className="category-options">
              <label>
                <input
                  type="radio"
                  name="category"
                  checked={categoryName === "All"}
                  onChange={() =>
                    chooseCategory("All")
                  }
                />

                <span>All products</span>
              </label>

              {catalog.categories.map((category) => (
                <label key={category.id}>
                  <input
                    type="radio"
                    name="category"
                    checked={
                      categoryName === category.name
                    }
                    onChange={() =>
                      chooseCategory(category.name)
                    }
                  />

                  <span>{category.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="filter-group">
            <label htmlFor="price-range">
              Maximum price
            </label>

            <div className="range-value">
              Up to ₹
              {maxPrice.toLocaleString("en-IN")}
            </div>

            <input
              id="price-range"
              type="range"
              min="500"
              max={MAX_PRICE}
              step="500"
              value={maxPrice}
              onChange={(event) =>
                setMaxPrice(Number(event.target.value))
              }
            />

            <div className="range-labels">
              <span>₹500</span>
              <span>₹25,000</span>
            </div>
          </div>

          <div className="filter-group">
            <label htmlFor="rating-filter">
              Minimum rating
            </label>

            <select
              id="rating-filter"
              value={minRating}
              onChange={(event) =>
                setMinRating(Number(event.target.value))
              }
            >
              <option value="0">All ratings</option>
              <option value="4.5">
                ★ 4.5 and above
              </option>
              <option value="4.7">
                ★ 4.7 and above
              </option>
              <option value="4.8">
                ★ 4.8 and above
              </option>
            </select>
          </div>

          {selectedCategory ? (
            selectedCategory.attributes.map(
              (attribute) => (
                <fieldset
                  className="filter-group attribute-group"
                  key={attribute.key}
                >
                  <legend>{attribute.label}</legend>

                  <div className="attribute-options">
                    {attribute.values.map((value) => (
                      <label key={value}>
                        <input
                          type="checkbox"
                          checked={(
                            selectedFilters[
                              attribute.key
                            ] ?? []
                          ).includes(value)}
                          onChange={() =>
                            toggleFilter(
                              attribute.key,
                              value
                            )
                          }
                        />

                        <span>{value}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )
            )
          ) : (
            <div className="category-tip">
              <span>Dynamic attributes</span>

              <p>
                Select a category to see its
                specific filters.
              </p>
            </div>
          )}

          <button
            type="button"
            className="show-results"
            onClick={() => setFiltersOpen(false)}
          >
            Show {filteredProducts.length} products
          </button>
        </aside>

        <section
          className="results-section"
          aria-live="polite"
        >
          <div className="results-toolbar">
            <div>
              <strong>
                {filteredProducts.length}
              </strong>{" "}
              products found
            </div>

            <label>
              Sort by

              <select
                value={sort}
                onChange={(event) =>
                  setSort(event.target.value)
                }
              >
                <option value="featured">
                  Featured
                </option>

                <option value="price-low">
                  Price: low to high
                </option>

                <option value="price-high">
                  Price: high to low
                </option>

                <option value="rating">
                  Top rated
                </option>
              </select>
            </label>
          </div>

          {filteredProducts.length > 0 ? (
            <div className="product-grid">
              {filteredProducts.map((product) => (
                <Productcard
                  key={product.id}
                  product={product}
                  // onClick={openProduct}
                  onAdd={addProduct}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span>⌕</span>

              <h2>No matching products</h2>

              <p>
                Try changing or clearing your filters.
              </p>

              <button
                type="button"
                onClick={resetFilters}
              >
                Clear filters
              </button>
            </div>
          )}
        </section>
      </div>

      {notice && (
        <div className="toast" role="status">
          ✓ {notice}
        </div>
      )}
    </main>
  );
}