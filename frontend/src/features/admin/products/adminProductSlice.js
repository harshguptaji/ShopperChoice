
import {
  createSlice,
  createAsyncThunk,
} from "@reduxjs/toolkit";

import {
  createProductAPI,
  getAllProductsAPI,
  getProductByIdAPI,
  editProductAPI,
  updateProductStatusAPI,
  addVariantAPI,
  editVariantAPI,
  updateVariantStatusAPI,
  setDefaultVariantAPI,
  addProductImagesAPI,
  deleteProductImageAPI,
  addProductAttributeImagesAPI,
  deleteProductAttributeImageAPI,
  addVariantImagesAPI,
  deleteVariantImageAPI,
  adjustStockAPI,
  getInventoryHistoryAPI,
} from "./adminProductAPI";

// ==========================================
// COMMON ERROR HANDLER
// ==========================================

const rejectError = (error, rejectWithValue) => {
  return rejectWithValue({
    message: error.message || "Something went wrong",
    status: error.status ?? null,
    code: error.code ?? null,
  });
};

// ==========================================
// COMMON ASYNC THUNK CREATOR
// ==========================================

const createProductThunk = (
  actionName,
  callback,
  options = {},
) =>
  createAsyncThunk(
    `adminProduct/${actionName}`,
    async (args, { rejectWithValue }) => {
      try {
        return await callback(args);
      } catch (error) {
        return rejectError(error, rejectWithValue);
      }
    },
    options,
  );

// ==========================================
// PREVENT SIMULTANEOUS MUTATIONS
// ==========================================

const mutationOptions = {
  condition: (_, { getState }) => {
    const state = getState().adminProduct;

    return (
      !state?.isUpdating &&
      !state?.isCreating
    );
  },
};

// ==========================================
// 1. CREATE PRODUCT
// ==========================================

export const createProduct = createProductThunk(
  "createProduct",
  ({ productData, imageGroups = {} }) =>
    createProductAPI(productData, imageGroups),
  mutationOptions,
);

// ==========================================
// 2. GET ALL PRODUCTS
// ==========================================

export const getAllProducts = createProductThunk(
  "getAllProducts",
  (filters = {}) => getAllProductsAPI(filters),
);

// ==========================================
// 3. GET PRODUCT BY ID
// ==========================================

export const getProductById = createProductThunk(
  "getProductById",
  (productId) => getProductByIdAPI(productId),
);

// ==========================================
// 4. EDIT PRODUCT
// ==========================================

export const editProduct = createProductThunk(
  "editProduct",
  ({ productId, productData }) =>
    editProductAPI(productId, productData),
  mutationOptions,
);

// ==========================================
// 5. UPDATE PRODUCT STATUS
// ==========================================

export const updateProductStatus =
  createProductThunk(
    "updateProductStatus",
    ({ productId, productStatus }) =>
      updateProductStatusAPI(
        productId,
        productStatus,
      ),
    mutationOptions,
  );

// ==========================================
// 6. ADD VARIANT
// ==========================================

export const addVariant = createProductThunk(
  "addVariant",
  ({ productId, variantData }) =>
    addVariantAPI(productId, variantData),
  mutationOptions,
);

// ==========================================
// 7. EDIT VARIANT
// ==========================================

export const editVariant = createProductThunk(
  "editVariant",
  ({ productId, variantId, variantData }) =>
    editVariantAPI(
      productId,
      variantId,
      variantData,
    ),
  mutationOptions,
);

// ==========================================
// 8. UPDATE VARIANT STATUS
// ==========================================

export const updateVariantStatus =
  createProductThunk(
    "updateVariantStatus",
    ({
      productId,
      variantId,
      variantStatus,
    }) =>
      updateVariantStatusAPI(
        productId,
        variantId,
        variantStatus,
      ),
    mutationOptions,
  );

// ==========================================
// 9. SET DEFAULT VARIANT
// ==========================================

export const setDefaultVariant =
  createProductThunk(
    "setDefaultVariant",
    ({ productId, variantId }) =>
      setDefaultVariantAPI(
        productId,
        variantId,
      ),
    mutationOptions,
  );

// ==========================================
// 10. ADD COMMON PRODUCT IMAGES
// ==========================================

export const addProductImages =
  createProductThunk(
    "addProductImages",
    ({ productId, images }) =>
      addProductImagesAPI(productId, images),
    mutationOptions,
  );

// ==========================================
// 11. DELETE COMMON PRODUCT IMAGE
// ==========================================

export const deleteProductImage =
  createProductThunk(
    "deleteProductImage",
    ({ productId, publicId }) =>
      deleteProductImageAPI(
        productId,
        publicId,
      ),
    mutationOptions,
  );

// ==========================================
// 12. ADD ATTRIBUTE IMAGES
// ==========================================

export const addProductAttributeImages =
  createProductThunk(
    "addProductAttributeImages",
    ({
      productId,
      attributeId,
      attributeValue,
      images,
    }) =>
      addProductAttributeImagesAPI(
        productId,
        attributeId,
        attributeValue,
        images,
      ),
    mutationOptions,
  );

// ==========================================
// 13. DELETE ATTRIBUTE IMAGE
// ==========================================

export const deleteProductAttributeImage =
  createProductThunk(
    "deleteProductAttributeImage",
    ({
      productId,
      attributeId,
      attributeValue,
      publicId,
    }) =>
      deleteProductAttributeImageAPI(
        productId,
        attributeId,
        attributeValue,
        publicId,
      ),
    mutationOptions,
  );

// ==========================================
// 14. ADD VARIANT IMAGES
// ==========================================

export const addVariantImages =
  createProductThunk(
    "addVariantImages",
    ({ productId, variantId, images }) =>
      addVariantImagesAPI(
        productId,
        variantId,
        images,
      ),
    mutationOptions,
  );

// ==========================================
// 15. DELETE VARIANT IMAGE
// ==========================================

export const deleteVariantImage =
  createProductThunk(
    "deleteVariantImage",
    ({ productId, variantId, publicId }) =>
      deleteVariantImageAPI(
        productId,
        variantId,
        publicId,
      ),
    mutationOptions,
  );

// ==========================================
// 16. ADJUST INVENTORY STOCK
// ==========================================

export const adjustStock = createProductThunk(
  "adjustStock",
  ({
    productId,
    variantId,
    adjustmentData,
  }) =>
    adjustStockAPI(
      productId,
      variantId,
      adjustmentData,
    ),
  mutationOptions,
);

// ==========================================
// 17. GET INVENTORY HISTORY
// ==========================================

export const getInventoryHistory =
  createProductThunk(
    "getInventoryHistory",
    ({ productId, filters = {} }) =>
      getInventoryHistoryAPI(
        productId,
        filters,
      ),
  );

// ==========================================
// DEFAULT PAGINATION
// ==========================================

const createPagination = () => ({
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
});

// ==========================================
// NORMALIZE PAGINATION
// ==========================================

const normalizePagination = (pagination) => {
  const result = {
    ...createPagination(),
    ...pagination,
  };

  return {
    ...result,
    hasNextPage:
      pagination?.hasNextPage ??
      result.page < result.totalPages,

    hasPreviousPage:
      pagination?.hasPreviousPage ??
      result.page > 1,
  };
};

// ==========================================
// INITIAL STATE
// ==========================================

const createInitialState = () => ({
  // PRODUCT LIST

  products: [],
  pagination: createPagination(),

  // SELECTED PRODUCT

  selectedProduct: null,
  selectedProductId: null,

  // CREATED PRODUCT

  createdProduct: null,

  // INVENTORY HISTORY

  inventoryHistory: [],
  inventoryPagination: createPagination(),
  inventoryProductId: null,

  // LOADING STATES

  isLoading: false,
  isDetailsLoading: false,
  isCreating: false,
  isUpdating: false,
  isInventoryLoading: false,

  // ACTIVE MUTATION

  activeMutation: null,
  mutationProductId: null,

  // ERROR STATES

  error: null,
  detailsError: null,
  createError: null,
  mutationError: null,
  inventoryError: null,

  // SUCCESS MESSAGE

  successMessage: null,

  // LAST MUTATION

  lastMutation: null,

  // DATA INVALIDATION

  needsRefresh: false,
  needsDetailsRefresh: false,
  needsInventoryRefresh: false,

  // DATA REVISION TRACKING

  revision: 0,

  listRequestRevision: 0,
  detailsRequestRevision: 0,
  inventoryRequestRevision: 0,

  // REQUEST ID TRACKING

  listRequestId: null,
  detailsRequestId: null,
  createRequestId: null,
  mutationRequestId: null,
  inventoryRequestId: null,
});

// ==========================================
// ERROR NORMALIZATION
// ==========================================

const getActionError = (action) =>
  action.payload || {
    message:
      action.error?.message ||
      "Something went wrong",
    status: null,
    code: null,
  };

// ==========================================
// INVALIDATE PRODUCT DATA
// ==========================================

const invalidateProductData = (
  state,
  productId,
) => {
  state.revision += 1;

  state.needsRefresh = true;

  if (
    productId &&
    String(state.selectedProductId) ===
      String(productId)
  ) {
    state.needsDetailsRefresh = true;
  }

  if (
    productId &&
    String(state.inventoryProductId) ===
      String(productId)
  ) {
    state.needsInventoryRefresh = true;
  }
};

// ==========================================
// COMMON MUTATION REDUCERS
// ==========================================

const registerMutation = (
  builder,
  thunk,
  mutationName,
  successMessage,
) => {
  builder

    // PENDING

    .addCase(thunk.pending, (state, action) => {
      state.isUpdating = true;

      state.mutationError = null;

      state.successMessage = null;

      state.lastMutation = null;

      state.activeMutation = mutationName;

      state.mutationProductId =
        action.meta.arg?.productId ?? null;

      state.mutationRequestId =
        action.meta.requestId;
    })

    // FULFILLED

    .addCase(
      thunk.fulfilled,
      (state, action) => {
        if (
          state.mutationRequestId !==
          action.meta.requestId
        ) {
          return;
        }

        state.isUpdating = false;

        state.mutationError = null;

        state.successMessage =
          action.payload?.message ||
          successMessage;

        state.lastMutation = {
          type: mutationName,
          productId:
            action.meta.arg?.productId ??
            null,
        };

        invalidateProductData(
          state,
          action.meta.arg?.productId,
        );

        state.activeMutation = null;

        state.mutationProductId = null;

        state.mutationRequestId = null;
      },
    )

    // REJECTED

    .addCase(
      thunk.rejected,
      (state, action) => {
        if (
          state.mutationRequestId !==
          action.meta.requestId
        ) {
          return;
        }

        state.isUpdating = false;

        state.mutationError =
          getActionError(action);

        // A failed response may have an
        // uncertain database commit outcome.
        // Refetch before allowing a retry.

        if (
          !state.mutationError.status ||
          state.mutationError.status >= 500 ||
          state.mutationError.status === 409
        ) {
          invalidateProductData(
            state,
            action.meta.arg?.productId,
          );
        }

        state.activeMutation = null;

        state.mutationProductId = null;

        state.mutationRequestId = null;
      },
    );
};

// ==========================================
// PRODUCT SLICE
// ==========================================

const adminProductSlice = createSlice({
  name: "adminProduct",

  initialState: createInitialState(),

  // ========================================
  // SYNCHRONOUS REDUCERS
  // ========================================

  reducers: {
    clearProductError: (state) => {
      state.error = null;
      state.detailsError = null;
      state.createError = null;
      state.mutationError = null;
      state.inventoryError = null;
    },

    clearProductMessage: (state) => {
      state.successMessage = null;
    },

    clearCreatedProduct: (state) => {
      state.createdProduct = null;
      state.createError = null;
    },

    clearSelectedProduct: (state) => {
      state.selectedProduct = null;
      state.selectedProductId = null;

      state.detailsError = null;

      state.isDetailsLoading = false;

      state.detailsRequestId = null;

      state.needsDetailsRefresh = false;
    },

    clearInventoryHistory: (state) => {
      state.inventoryHistory = [];

      state.inventoryPagination =
        createPagination();

      state.inventoryProductId = null;

      state.inventoryError = null;

      state.isInventoryLoading = false;

      state.inventoryRequestId = null;

      state.needsInventoryRefresh = false;
    },

    clearProductMutation: (state) => {
      state.mutationError = null;
      state.successMessage = null;
      state.lastMutation = null;
    },

    invalidateProductList: (state) => {
      state.revision += 1;
      state.needsRefresh = true;
    },

    resetAdminProductState: () =>
      createInitialState(),
  },

  // ========================================
  // ASYNCHRONOUS REDUCERS
  // ========================================

  extraReducers: (builder) => {
    builder

      // ====================================
      // CREATE PRODUCT
      // ====================================

      .addCase(
        createProduct.pending,
        (state, action) => {
          state.isCreating = true;

          state.createError = null;

          state.createdProduct = null;

          state.successMessage = null;

          state.createRequestId =
            action.meta.requestId;
        },
      )

      .addCase(
        createProduct.fulfilled,
        (state, action) => {
          if (
            state.createRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isCreating = false;

          state.createdProduct =
            action.payload.data;

          state.successMessage =
            action.payload.message ||
            "Product created successfully";

          state.revision += 1;

          state.needsRefresh = true;

          state.createRequestId = null;
        },
      )

      .addCase(
        createProduct.rejected,
        (state, action) => {
          if (
            state.createRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isCreating = false;

          state.createError =
            getActionError(action);

          if (
            !state.createError.status ||
            state.createError.status >= 500 ||
            state.createError.status === 409
          ) {
            state.revision += 1;

            state.needsRefresh = true;
          }

          state.createRequestId = null;
        },
      )

      // ====================================
      // GET ALL PRODUCTS
      // ====================================

      .addCase(
        getAllProducts.pending,
        (state, action) => {
          state.isLoading = true;

          state.error = null;

          state.listRequestId =
            action.meta.requestId;

          state.listRequestRevision =
            state.revision;

          state.needsRefresh = false;
        },
      )

      .addCase(
        getAllProducts.fulfilled,
        (state, action) => {
          if (
            state.listRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isLoading = false;

          state.products =
            action.payload.data?.items ?? [];

          state.pagination =
            normalizePagination(
              action.payload.data?.pagination,
            );

          state.needsRefresh =
            state.listRequestRevision !==
            state.revision;

          state.listRequestId = null;
        },
      )

      .addCase(
        getAllProducts.rejected,
        (state, action) => {
          if (
            state.listRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isLoading = false;

          state.error =
            getActionError(action);

          state.listRequestId = null;
        },
      )

      // ====================================
      // GET PRODUCT DETAILS
      // ====================================

      .addCase(
        getProductById.pending,
        (state, action) => {
          const productId = action.meta.arg;

          if (
            state.selectedProductId !==
            productId
          ) {
            state.selectedProduct = null;
          }

          state.selectedProductId =
            productId;

          state.isDetailsLoading = true;

          state.detailsError = null;

          state.detailsRequestId =
            action.meta.requestId;

          state.detailsRequestRevision =
            state.revision;

          state.needsDetailsRefresh = false;
        },
      )

      .addCase(
        getProductById.fulfilled,
        (state, action) => {
          if (
            state.detailsRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isDetailsLoading = false;

          state.selectedProduct =
            action.payload.data;

          state.needsDetailsRefresh =
            state.detailsRequestRevision !==
            state.revision;

          state.detailsRequestId = null;
        },
      )

      .addCase(
        getProductById.rejected,
        (state, action) => {
          if (
            state.detailsRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isDetailsLoading = false;

          state.detailsError =
            getActionError(action);

          state.detailsRequestId = null;
        },
      )

      // ====================================
      // GET INVENTORY HISTORY
      // ====================================

      .addCase(
        getInventoryHistory.pending,
        (state, action) => {
          const { productId } =
            action.meta.arg;

          if (
            state.inventoryProductId !==
            productId
          ) {
            state.inventoryHistory = [];

            state.inventoryPagination =
              createPagination();
          }

          state.inventoryProductId =
            productId;

          state.isInventoryLoading = true;

          state.inventoryError = null;

          state.inventoryRequestId =
            action.meta.requestId;

          state.inventoryRequestRevision =
            state.revision;

          state.needsInventoryRefresh =
            false;
        },
      )

      .addCase(
        getInventoryHistory.fulfilled,
        (state, action) => {
          if (
            state.inventoryRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isInventoryLoading = false;

          state.inventoryHistory =
            action.payload.data?.items ?? [];

          state.inventoryPagination =
            normalizePagination(
              action.payload.data?.pagination,
            );

          state.needsInventoryRefresh =
            state.inventoryRequestRevision !==
            state.revision;

          state.inventoryRequestId = null;
        },
      )

      .addCase(
        getInventoryHistory.rejected,
        (state, action) => {
          if (
            state.inventoryRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isInventoryLoading = false;

          state.inventoryError =
            getActionError(action);

          state.inventoryRequestId = null;
        },
      );

    // ======================================
    // REGISTER PRODUCT MUTATIONS
    // ======================================

    registerMutation(
      builder,
      editProduct,
      "editProduct",
      "Product updated successfully",
    );

    registerMutation(
      builder,
      updateProductStatus,
      "updateProductStatus",
      "Product status updated successfully",
    );

    // ======================================
    // REGISTER VARIANT MUTATIONS
    // ======================================

    registerMutation(
      builder,
      addVariant,
      "addVariant",
      "Variant added successfully",
    );

    registerMutation(
      builder,
      editVariant,
      "editVariant",
      "Variant updated successfully",
    );

    registerMutation(
      builder,
      updateVariantStatus,
      "updateVariantStatus",
      "Variant status updated successfully",
    );

    registerMutation(
      builder,
      setDefaultVariant,
      "setDefaultVariant",
      "Default variant updated successfully",
    );

    // ======================================
    // REGISTER IMAGE MUTATIONS
    // ======================================

    registerMutation(
      builder,
      addProductImages,
      "addProductImages",
      "Product images added successfully",
    );

    registerMutation(
      builder,
      deleteProductImage,
      "deleteProductImage",
      "Product image removed successfully",
    );

    registerMutation(
      builder,
      addProductAttributeImages,
      "addProductAttributeImages",
      "Attribute images added successfully",
    );

    registerMutation(
      builder,
      deleteProductAttributeImage,
      "deleteProductAttributeImage",
      "Attribute image removed successfully",
    );

    registerMutation(
      builder,
      addVariantImages,
      "addVariantImages",
      "Variant images added successfully",
    );

    registerMutation(
      builder,
      deleteVariantImage,
      "deleteVariantImage",
      "Variant image removed successfully",
    );

    // ======================================
    // REGISTER INVENTORY MUTATION
    // ======================================

    registerMutation(
      builder,
      adjustStock,
      "adjustStock",
      "Inventory stock updated successfully",
    );
  },
});

// ==========================================
// EXPORT SYNCHRONOUS ACTIONS
// ==========================================

export const {
  clearProductError,
  clearProductMessage,
  clearCreatedProduct,
  clearSelectedProduct,
  clearInventoryHistory,
  clearProductMutation,
  invalidateProductList,
  resetAdminProductState,
} = adminProductSlice.actions;

// ==========================================
// EXPORT REDUCER
// ==========================================

export default adminProductSlice.reducer;
