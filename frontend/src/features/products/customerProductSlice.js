// frontend/src/features/products/customerProductSlice.js

import {
  createAsyncThunk,
  createSelector,
  createSlice,
} from "@reduxjs/toolkit";

import {
  getCustomerProductsAPI,
  getCustomerProductFiltersAPI,
  getCustomerProductDetailsAPI,
  getCustomerRelatedProductsAPI,
  getCustomerProductReviewsAPI,
} from "./customerProductAPI";

import { submitCustomerReview } from "../reviews/customerReviewSlice";

// ==========================================
// INITIAL STATE
// ==========================================

// Register this reducer in store.js under "customerProducts".
const selectModule = (state) => state.customerProducts;

const initialQuery = () => ({
  page: 1,
  limit: 24,
  search: "",
  category: [],
  categoryId: [],
  brand: [],
  brandId: [],
  minPrice: null,
  maxPrice: null,
  minRating: null,
  inStock: null,
  featured: null,
  sort: "latest",
  attributes: {},
});

const resource = () => ({
  data: null,
  status: "idle",
  error: null,
  requestId: null,
});

const initialState = {
  query: initialQuery(),
  listing: resource(),
  filters: resource(),
  details: resource(),
  related: resource(),
  reviews: resource(),
  selectedVariantId: null,
  selectionError: null,
};

// ==========================================
// ASYNC THUNKS
// ==========================================

const errorPayload = (error) => ({
  message: error?.message || "Unable to load products",
  statusCode: Number.isInteger(error?.statusCode) ? error.statusCode : null,
});

const request = async (load, thunkAPI) => {
  try {
    const result = await load(thunkAPI.signal);
    return result.data;
  } catch (error) {
    // RTK marks a request aborted when its dispatched promise is aborted.
    if (thunkAPI.signal.aborted) throw error;
    return thunkAPI.rejectWithValue(errorPayload(error));
  }
};

// Listing and facets use the same Redux query.
// Dispatch after applying filters, searching, sorting or changing page.
export const fetchCustomerProducts = createAsyncThunk(
  "customerProducts/fetchProducts",
  (_, thunkAPI) =>
    request(
      (signal) =>
        getCustomerProductsAPI(selectModule(thunkAPI.getState()).query, {
          signal,
        }),
      thunkAPI,
    ),
);

export const fetchCustomerProductFilters = createAsyncThunk(
  "customerProducts/fetchFilters",
  (_, thunkAPI) =>
    request(
      (signal) =>
        getCustomerProductFiltersAPI(selectModule(thunkAPI.getState()).query, {
          signal,
        }),
      thunkAPI,
    ),
);

// Always use slug and optional selected variant ID from the listing URL.
export const fetchCustomerProductDetails = createAsyncThunk(
  "customerProducts/fetchDetails",
  ({ slug, variantId } = {}, thunkAPI) =>
    request(
      (signal) => getCustomerProductDetailsAPI(slug, { variantId, signal }),
      thunkAPI,
    ),
);

// Related products use the currently displayed SKU, never an unrelated ID.
export const fetchCustomerRelatedProducts = createAsyncThunk(
  "customerProducts/fetchRelated",
  ({ limit = 8 } = {}, thunkAPI) =>
    request((signal) => {
      const state = selectModule(thunkAPI.getState());
      return getCustomerRelatedProductsAPI(state.details.data.productSlug, {
        variantId: state.selectedVariantId,
        limit,
        signal,
      });
    }, thunkAPI),
  {
    condition: (_, { getState }) => {
      const state = selectModule(getState());
      return Boolean(
        state.details.status === "succeeded" &&
        state.details.data?.productSlug &&
        state.selectedVariantId,
      );
    },
  },
);

// Reviews belong to the product, not to the currently selected SKU.
export const fetchCustomerProductReviews = createAsyncThunk(
  "customerProducts/fetchReviews",
  ({ page = 1, limit = 10, rating } = {}, thunkAPI) =>
    request((signal) => {
      const { details } = selectModule(thunkAPI.getState());
      return getCustomerProductReviewsAPI(details.data.productSlug, {
        page,
        limit,
        rating,
        signal,
      });
    }, thunkAPI),
  {
    condition: (_, { getState }) => {
      const { details } = selectModule(getState());
      return (
        details.status === "succeeded" && Boolean(details.data?.productSlug)
      );
    },
  },
);

// ==========================================
// QUERY MANAGEMENT
// ==========================================

const sameQuery = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const updateQuery = (state, nextQuery) => {
  if (sameQuery(state.query, nextQuery)) return;

  const {
    page: oldPage,
    limit: oldLimit,
    sort: oldSort,
    ...oldFilters
  } = state.query;
  const {
    page: nextPage,
    limit: nextLimit,
    sort: nextSort,
    ...nextFilters
  } = nextQuery;

  // Only ignore pagination/sort for comparing facet filters.
  void oldPage;
  void oldLimit;
  void oldSort;
  void nextPage;
  void nextLimit;
  void nextSort;

  state.query = nextQuery;

  // Reset the request ID immediately so old responses cannot overwrite
  // the new query, even before React dispatches a replacement request.
  state.listing = resource();

  if (!sameQuery(oldFilters, nextFilters)) {
    state.filters = resource();
  }
};

const patchFilters = (state, patch = {}) => {
  const next = { ...state.query };

  // Merge only supported catalogue fields. "attributes" is the complete
  // new attribute filter object, not a deep merge.
  for (const key of Object.keys(initialQuery())) {
    if (key !== "page" && Object.hasOwn(patch, key)) next[key] = patch[key];
  }

  // The backend accepts either category slug(s) or ID(s), not both.
  if (Object.hasOwn(patch, "category") && !Object.hasOwn(patch, "categoryId")) {
    next.categoryId = [];
  }
  if (Object.hasOwn(patch, "categoryId") && !Object.hasOwn(patch, "category")) {
    next.category = [];
  }
  if (Object.hasOwn(patch, "brand") && !Object.hasOwn(patch, "brandId")) {
    next.brandId = [];
  }
  if (Object.hasOwn(patch, "brandId") && !Object.hasOwn(patch, "brand")) {
    next.brand = [];
  }

  // Switching categories should not carry incompatible attributes.
  const changedCategory =
    !sameQuery(state.query.category, next.category) ||
    !sameQuery(state.query.categoryId, next.categoryId);

  if (changedCategory && !Object.hasOwn(patch, "attributes")) {
    next.attributes = {};
  }

  next.page = 1;
  updateQuery(state, next);
};

// ==========================================
// LOCAL VARIANT SELECTION
// ==========================================

const valueFor = (variant, attributeId) =>
  variant?.variantAttributes?.find(
    (attribute) => String(attribute.attributeId) === String(attributeId),
  )?.value;

const isScalar = (value) =>
  typeof value === "string" ||
  typeof value === "boolean" ||
  (typeof value === "number" && Number.isFinite(value));

const recommendedVariant = (candidates, selected, otherIds) => {
  if (!candidates.length) return null;

  const current = candidates.find((v) => v._id === selected._id);
  if (current) return current;

  const overlap = (variant) =>
    otherIds.reduce(
      (score, attributeId) =>
        score +
        Number(
          valueFor(variant, attributeId) === valueFor(selected, attributeId),
        ),
      0,
    );

  // Prefer an exact compatible combination. When none exists,
  // preserve as many other currently selected options as possible.
  return candidates.reduce((best, candidate) => {
    if (!best) return candidate;
    const difference = overlap(candidate) - overlap(best);
    if (difference > 0) return candidate;
    if (difference < 0) return best;
    if (candidate.isInStock && !best.isInStock) return candidate;
    return best;
  }, null);
};

const optionState = (data, selected, attributeId, value) => {
  const otherIds = (data.productVariantAttributes || []).filter(
    (id) => String(id) !== String(attributeId),
  );

  const candidates = (data.variants || []).filter(
    (variant) => valueFor(variant, attributeId) === value,
  );

  const compatible = candidates.filter((variant) =>
    otherIds.every((id) => valueFor(variant, id) === valueFor(selected, id)),
  );

  const recommended = recommendedVariant(
    compatible.length ? compatible : candidates,
    selected,
    otherIds,
  );

  return {
    selected: valueFor(selected, attributeId) === value,
    isCompatible: compatible.length > 0,
    isCompatibleInStock: compatible.some((v) => v.isInStock),
    isInStock: candidates.some((v) => v.isInStock),
    variantCount: candidates.length,
    recommendedVariantId: recommended?._id || null,
    primaryImage: recommended?.primaryImage || null,
  };
};

const changeSelectedVariant = (state, variantId) => {
  const data = state.details.data;

  if (!data?.variants?.some((variant) => variant._id === variantId)) {
    state.selectionError = "This product variant is not available.";
    return;
  }

  state.selectionError = null;
  if (state.selectedVariantId === variantId) return;

  state.selectedVariantId = variantId;
  // Invalidate recommendations for the previously selected SKU.
  state.related = resource();
};

const resetDetails = (state) => {
  state.details = resource();
  state.related = resource();
  state.reviews = resource();
  state.selectedVariantId = null;
  state.selectionError = null;
};

// ==========================================
// REQUEST LIFECYCLE
// ==========================================

const pending = (target, action) => {
  target.status = "loading";
  target.error = null;
  target.requestId = action.meta.requestId;
};

const fulfilled = (target, action) => {
  if (target.requestId !== action.meta.requestId) return false;
  target.data = action.payload;
  target.status = "succeeded";
  target.error = null;
  target.requestId = null;
  return true;
};

const rejected = (target, action) => {
  if (target.requestId !== action.meta.requestId) return;

  target.requestId = null;

  if (action.meta.aborted) {
    target.status = target.data ? "succeeded" : "idle";
    target.error = null;
    return;
  }

  target.status = "failed";
  target.error = action.payload || errorPayload(action.error);
};

const bindResource = (builder, thunk, key) => {
  builder
    .addCase(thunk.pending, (state, action) => {
      pending(state[key], action);
    })
    .addCase(thunk.fulfilled, (state, action) => {
      fulfilled(state[key], action);
    })
    .addCase(thunk.rejected, (state, action) => {
      rejected(state[key], action);
    });
};

// ==========================================
// REVIEW RATING SUMMARY SYNCHRONIZATION
// ==========================================

// Both review endpoints return the authoritative, unfiltered product
// summary. Never calculate the new average from the current review page.
const validRatingSummary = (summary) =>
  Number.isFinite(summary?.averageRating) &&
  summary.averageRating >= 0 &&
  summary.averageRating <= 5 &&
  Number.isSafeInteger(summary?.totalReviews) &&
  summary.totalReviews >= 0;

const syncReviewSummary = (state, productId, summary) => {
  if (!productId || !validRatingSummary(summary)) return;

  const detail = state.details.data;

  if (
    state.details.status === "succeeded" &&
    detail &&
    String(detail._id) === String(productId)
  ) {
    detail.productAvgRating = summary.averageRating;
    detail.productTotalReviews = summary.totalReviews;

    // Preserve review items and pagination. The public endpoint fetches
    // a fresh review page immediately after a successful submission.
    const summaryFields = {
      averageRating: summary.averageRating,
      totalReviews: summary.totalReviews,
      ...(Array.isArray(summary.distribution)
        ? { distribution: summary.distribution }
        : {}),
    };
    if (detail.reviews) {
      detail.reviews = { ...detail.reviews, ...summaryFields };
    }
    if (state.reviews.data) {
      state.reviews.data = { ...state.reviews.data, ...summaryFields };
    }
  }

  // Refresh the rating on already loaded product cards. Sorting and
  // filter membership are refreshed by the next catalog fetch.
  for (const resource of [state.listing, state.related]) {
    for (const item of resource.data?.items || []) {
      if (String(item._id) === String(productId)) {
        item.productAvgRating = summary.averageRating;
        item.productTotalReviews = summary.totalReviews;
      }
    }
  }
};

// ==========================================
// CUSTOMER PRODUCT SLICE
// ==========================================

const customerProductSlice = createSlice({
  name: "customerProducts",
  initialState,

  reducers: {
    // Use this for filter popups, search, and sort.
    setCustomerProductFilters: (state, action) => {
      patchFilters(state, action.payload || {});
    },

    setCustomerProductPage: (state, action) => {
      if (
        !Number.isSafeInteger(action.payload) ||
        action.payload < 1 ||
        action.payload > 100000
      )
        return;

      updateQuery(state, { ...state.query, page: action.payload });
    },

    setCustomerProductPageSize: (state, action) => {
      const limit = action.payload;
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 48) return;

      updateQuery(state, { ...state.query, limit, page: 1 });
    },

    resetCustomerProductFilters: (state) => {
      updateQuery(state, initialQuery());
    },

    selectCustomerVariantById: (state, action) => {
      changeSelectedVariant(state, action.payload);
    },

    selectCustomerVariantAttribute: (state, action) => {
      const { attributeId, value } = action.payload || {};
      const data = state.details.data;

      if (
        !data ||
        !isScalar(value) ||
        !(data.productVariantAttributes || []).some(
          (id) => String(id) === String(attributeId),
        )
      ) {
        state.selectionError = "Invalid product option.";
        return;
      }

      const selected = data.variants.find(
        (variant) => variant._id === state.selectedVariantId,
      );

      if (!selected) {
        state.selectionError = "Please select an available variant.";
        return;
      }

      const option = optionState(data, selected, attributeId, value);

      if (!option.recommendedVariantId) {
        state.selectionError = "This product option is not available.";
        return;
      }

      changeSelectedVariant(state, option.recommendedVariantId);
    },

    clearCustomerProductDetails: resetDetails,
  },

  extraReducers: (builder) => {
    bindResource(builder, fetchCustomerProducts, "listing");
    bindResource(builder, fetchCustomerProductFilters, "filters");
    bindResource(builder, fetchCustomerRelatedProducts, "related");
    // Review reads also refresh the rating at the top of ProductDetails.
    // Honor requestId so a stale page cannot overwrite another product.
    builder
      .addCase(fetchCustomerProductReviews.pending, (state, action) => {
        pending(state.reviews, action);
      })
      .addCase(fetchCustomerProductReviews.fulfilled, (state, action) => {
        if (!fulfilled(state.reviews, action)) return;
        syncReviewSummary(state, state.details.data?._id, action.payload);
      })
      .addCase(fetchCustomerProductReviews.rejected, (state, action) => {
        rejected(state.reviews, action);
      })

      // Automatically receive the same successful submit action as the
      // customer review slice. ProductReview does not need another action.
      .addCase(submitCustomerReview.fulfilled, (state, action) => {
        const productId = action.meta.arg?.productId;
        const summary = action.payload?.ratingSummary;
        if (!productId || !validRatingSummary(summary)) return;

        if (
          state.details.status === "succeeded" &&
          String(state.details.data?._id) === String(productId)
        ) {
          // Discard any public review read that began before the write.
          // ProductReview will request the latest first page.
          state.reviews.requestId = null;
          state.reviews.status = state.reviews.data ? "succeeded" : "idle";
          state.reviews.error = null;
        }

        syncReviewSummary(state, productId, summary);
      });

    builder
      .addCase(fetchCustomerProductDetails.pending, (state, action) => {
        // Prevent flash of the previous product's images and reviews.
        resetDetails(state);
        pending(state.details, action);
      })
      .addCase(fetchCustomerProductDetails.fulfilled, (state, action) => {
        if (!fulfilled(state.details, action)) return;
        state.selectedVariantId = action.payload.selectedVariant?._id || null;
      })
      .addCase(fetchCustomerProductDetails.rejected, (state, action) => {
        rejected(state.details, action);
      });
  },
});

export const {
  setCustomerProductFilters,
  setCustomerProductPage,
  setCustomerProductPageSize,
  resetCustomerProductFilters,
  selectCustomerVariantById,
  selectCustomerVariantAttribute,
  clearCustomerProductDetails,
} = customerProductSlice.actions;

// ==========================================
// SELECTORS
// ==========================================

export const selectCustomerProductQuery = (state) => selectModule(state).query;
export const selectCustomerProductListing = (state) =>
  selectModule(state).listing;
export const selectCustomerProductFilters = (state) =>
  selectModule(state).filters;
export const selectCustomerProductDetailsState = (state) =>
  selectModule(state).details;
export const selectCustomerRelatedProducts = (state) =>
  selectModule(state).related;
export const selectCustomerProductReviews = (state) =>
  selectModule(state).reviews;
export const selectCustomerSelectedVariantId = (state) =>
  selectModule(state).selectedVariantId;
export const selectCustomerSelectionError = (state) =>
  selectModule(state).selectionError;

// Derived view: use this selector for ProductDetails, NOT details.data
// directly. It keeps selected attributes, price, availability and images
// aligned with one real SKU. No network request is needed to change images.
export const selectCustomerProductDetails = createSelector(
  [
    (state) => selectModule(state).details.data,
    selectCustomerSelectedVariantId,
  ],
  (data, selectedId) => {
    if (!data) return null;

    const selected = (data.variants || []).find((v) => v._id === selectedId);
    if (!selected) return null;

    const gallery = (data.imageGalleries || []).find(
      (item) => item.galleryId === selected.galleryId,
    );

    // Never retain another SKU's image when a gallery is absent.
    const images =
      gallery?.images || (selected.primaryImage ? [selected.primaryImage] : []);

    const variantOptions = (data.variantOptions || []).map((group) => ({
      ...group,
      selectedValue: valueFor(selected, group.attributeId) ?? null,
      options: group.options.map((option) => ({
        ...option,
        ...optionState(data, selected, group.attributeId, option.value),
      })),
    }));

    return {
      ...data,
      selectedVariant: selected,
      ...(gallery || {
        galleryId: selected.galleryId || null,
        images,
        primaryImage: images[0] || null,
        imageCount: images.length,
        imageSource: selected.imageSource || null,
        matchedAttribute: null,
      }),
      productInStock: selected.isInStock,
      variantOptions,
    };
  },
);

export default customerProductSlice.reducer;
