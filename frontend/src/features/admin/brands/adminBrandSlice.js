import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import {
  createBrandAPI,
  getAllBrandsAPI,
  getBrandByIdAPI,
  editBrandAPI,
  updateBrandStatusAPI,
  uploadBrandLogoAPI,
  deleteBrandLogoAPI,
} from "./adminBrandAPI";

// ==========================================
// COMMON ERROR HANDLER
// ==========================================

const getErrorPayload = (error) => ({
  message: error.message || "Something went wrong",
  status: error.status || null,
  code: error.code || null,
  errors: Array.isArray(error.errors)
    ? error.errors
    : [],
});

// ==========================================
// PREVENT SIMULTANEOUS MUTATIONS
// ==========================================

const canMutateBrand = (_, { getState }) => {
  const state = getState().adminBrand;

  return (
    !state.isCreatingBrand &&
    !state.isUpdatingBrand
  );
};

// ==========================================
// 1. CREATE BRAND
// ==========================================

export const createBrand = createAsyncThunk(
  "adminBrand/createBrand",
  async (
    { brandData, logo = null },
    { rejectWithValue },
  ) => {
    try {
      return await createBrandAPI(
        brandData,
        logo,
      );
    } catch (error) {
      return rejectWithValue(
        getErrorPayload(error),
      );
    }
  },
  {
    condition: canMutateBrand,
  },
);

// ==========================================
// 2. GET ALL BRANDS
// ==========================================

export const getAllBrands = createAsyncThunk(
  "adminBrand/getAllBrands",
  async (
    filters = {},
    { rejectWithValue },
  ) => {
    try {
      return await getAllBrandsAPI(filters);
    } catch (error) {
      return rejectWithValue(
        getErrorPayload(error),
      );
    }
  },
);

// ==========================================
// 3. GET BRAND BY ID
// ==========================================

export const getBrandById = createAsyncThunk(
  "adminBrand/getBrandById",
  async (
    brandId,
    { rejectWithValue },
  ) => {
    try {
      return await getBrandByIdAPI(brandId);
    } catch (error) {
      return rejectWithValue(
        getErrorPayload(error),
      );
    }
  },
);

// ==========================================
// 4. EDIT BRAND
// ==========================================

export const editBrand = createAsyncThunk(
  "adminBrand/editBrand",
  async (
    {
      brandId,
      brandData,
      logo = null,
    },
    { rejectWithValue },
  ) => {
    try {
      return await editBrandAPI(
        brandId,
        brandData,
        logo,
      );
    } catch (error) {
      return rejectWithValue(
        getErrorPayload(error),
      );
    }
  },
  {
    condition: canMutateBrand,
  },
);

// ==========================================
// 5. UPDATE BRAND STATUS
// ==========================================

export const updateBrandStatus = createAsyncThunk(
  "adminBrand/updateBrandStatus",
  async (
    { brandId, brandStatus },
    { rejectWithValue },
  ) => {
    try {
      return await updateBrandStatusAPI(
        brandId,
        brandStatus,
      );
    } catch (error) {
      return rejectWithValue(
        getErrorPayload(error),
      );
    }
  },
  {
    condition: canMutateBrand,
  },
);

// ==========================================
// 6. UPLOAD OR REPLACE BRAND LOGO
// ==========================================

export const uploadBrandLogo = createAsyncThunk(
  "adminBrand/uploadBrandLogo",
  async (
    { brandId, logo },
    { rejectWithValue },
  ) => {
    try {
      return await uploadBrandLogoAPI(
        brandId,
        logo,
      );
    } catch (error) {
      return rejectWithValue(
        getErrorPayload(error),
      );
    }
  },
  {
    condition: canMutateBrand,
  },
);

// ==========================================
// 7. DELETE BRAND LOGO
// ==========================================

export const deleteBrandLogo = createAsyncThunk(
  "adminBrand/deleteBrandLogo",
  async (
    { brandId },
    { rejectWithValue },
  ) => {
    try {
      return await deleteBrandLogoAPI(brandId);
    } catch (error) {
      return rejectWithValue(
        getErrorPayload(error),
      );
    }
  },
  {
    condition: canMutateBrand,
  },
);

// ==========================================
// INITIAL PAGINATION
// ==========================================

const initialPagination = {
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

// ==========================================
// INITIAL STATE
// ==========================================

const initialState = {
  // All brands

  brands: [],
  pagination: { ...initialPagination },

  isLoading: false,
  error: null,
  currentRequestId: null,

  // Brand details

  selectedBrand: null,
  selectedBrandId: null,

  isBrandDetailsLoading: false,
  brandDetailsError: null,
  brandDetailsRequestId: null,

  // Create brand

  createdBrand: null,
  isCreatingBrand: false,

  createBrandError: null,
  createBrandValidationErrors: [],
  createBrandMessage: null,
  createBrandRequestId: null,

  // Update brand

  isUpdatingBrand: false,

  updateBrandError: null,
  updateBrandValidationErrors: [],
  updateBrandMessage: null,
  updateBrandRequestId: null,

  updatingBrandId: null,

  // Image information

  imageProperties: null,
  imageCleanupPending: false,

  // Data refresh flags

  needsRefresh: false,
  needsDetailsRefresh: false,
};

// ==========================================
// INVALIDATE BRAND LIST
// ==========================================

const invalidateBrandList = (state) => {
  state.needsRefresh = true;

  state.currentRequestId = null;

  state.isLoading = false;
};

// ==========================================
// INVALIDATE BRAND DETAILS
// ==========================================

const invalidateBrandDetails = (
  state,
  brandId,
) => {
  if (
    String(state.selectedBrandId) !==
    String(brandId)
  ) {
    return;
  }

  state.needsDetailsRefresh = true;

  state.brandDetailsRequestId = null;

  state.isBrandDetailsLoading = false;
};

// ==========================================
// COMMON MUTATION PENDING
// ==========================================

const handleMutationPending = (
  state,
  action,
) => {
  state.isUpdatingBrand = true;

  state.updateBrandError = null;

  state.updateBrandValidationErrors = [];

  state.updateBrandMessage = null;

  state.updateBrandRequestId =
    action.meta.requestId;

  state.updatingBrandId =
    action.meta.arg.brandId;

  state.imageProperties = null;

  state.imageCleanupPending = false;
};

// ==========================================
// COMMON MUTATION FULFILLED
// ==========================================

const handleMutationFulfilled = (
  state,
  action,
) => {
  if (
    state.updateBrandRequestId !==
    action.meta.requestId
  ) {
    return;
  }

  const response = action.payload;

  const brandId = action.meta.arg.brandId;

  state.isUpdatingBrand = false;

  state.updateBrandError = null;

  state.updateBrandValidationErrors = [];

  state.updateBrandMessage =
    response.message ||
    "Brand updated successfully";

  state.imageProperties =
    response.imageProperties || null;

  state.imageCleanupPending = Boolean(
    response.cleanupPending ||
    response.data?.cleanupPending,
  );

  state.updateBrandRequestId = null;

  state.updatingBrandId = null;

  // Refresh brand list after any successful update.

  invalidateBrandList(state);

  // Refresh selected brand details when applicable.

  invalidateBrandDetails(
    state,
    brandId,
  );
};

// ==========================================
// COMMON MUTATION REJECTED
// ==========================================

const handleMutationRejected = (
  state,
  action,
) => {
  if (
    state.updateBrandRequestId !==
    action.meta.requestId
  ) {
    return;
  }

  state.isUpdatingBrand = false;

  state.updateBrandError =
    action.payload?.message ||
    action.error?.message ||
    "Failed to update brand";

  state.updateBrandValidationErrors =
    action.payload?.errors || [];

  state.updateBrandMessage = null;

  state.updateBrandRequestId = null;

  state.updatingBrandId = null;
};

// ==========================================
// BRAND SLICE
// ==========================================

const adminBrandSlice = createSlice({
  name: "adminBrand",

  initialState,

  reducers: {
    // Clear brand list error.

    clearBrandError: (state) => {
      state.error = null;
    },

    // Clear selected brand details.

    clearSelectedBrand: (state) => {
      state.selectedBrand = null;

      state.selectedBrandId = null;

      state.isBrandDetailsLoading = false;

      state.brandDetailsError = null;

      state.brandDetailsRequestId = null;

      state.needsDetailsRefresh = false;
    },

    // Clear create brand feedback.

    clearCreateBrandState: (state) => {
      if (state.isCreatingBrand) return;

      state.createdBrand = null;

      state.createBrandError = null;

      state.createBrandValidationErrors = [];

      state.createBrandMessage = null;

      state.createBrandRequestId = null;

      state.imageProperties = null;
    },

    // Clear update brand feedback.

    clearUpdateBrandState: (state) => {
      if (state.isUpdatingBrand) return;

      state.updateBrandError = null;

      state.updateBrandValidationErrors = [];

      state.updateBrandMessage = null;

      state.updateBrandRequestId = null;

      state.updatingBrandId = null;

      state.imageProperties = null;

      state.imageCleanupPending = false;
    },

    // Clear image cleanup warning.

    clearBrandImageCleanupWarning: (state) => {
      state.imageCleanupPending = false;
    },

    // Reset complete brand module.

    resetAdminBrandState: () => initialState,
  },

  extraReducers: (builder) => {
    builder

      // ====================================
      // CREATE BRAND
      // ====================================

      .addCase(
        createBrand.pending,
        (state, action) => {
          state.isCreatingBrand = true;

          state.createdBrand = null;

          state.createBrandError = null;

          state.createBrandValidationErrors = [];

          state.createBrandMessage = null;

          state.imageProperties = null;

          state.createBrandRequestId =
            action.meta.requestId;
        },
      )

      .addCase(
        createBrand.fulfilled,
        (state, action) => {
          if (
            state.createBrandRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isCreatingBrand = false;

          state.createdBrand =
            action.payload.data;

          state.createBrandMessage =
            action.payload.message ||
            "Brand created successfully";

          state.createBrandError = null;

          state.createBrandValidationErrors = [];

          state.imageProperties =
            action.payload.imageProperties ||
            null;

          state.createBrandRequestId = null;

          invalidateBrandList(state);
        },
      )

      .addCase(
        createBrand.rejected,
        (state, action) => {
          if (
            state.createBrandRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isCreatingBrand = false;

          state.createBrandError =
            action.payload?.message ||
            action.error?.message ||
            "Failed to create brand";

          state.createBrandValidationErrors =
            action.payload?.errors || [];

          state.createBrandMessage = null;

          state.createBrandRequestId = null;
        },
      )

      // ====================================
      // GET ALL BRANDS
      // ====================================

      .addCase(
        getAllBrands.pending,
        (state, action) => {
          state.isLoading = true;

          state.error = null;

          state.needsRefresh = false;

          state.currentRequestId =
            action.meta.requestId;
        },
      )

      .addCase(
        getAllBrands.fulfilled,
        (state, action) => {
          if (
            state.currentRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isLoading = false;

          state.brands =
            action.payload.data || [];

          state.pagination =
            action.payload.pagination ||
            { ...initialPagination };

          state.error = null;

          state.currentRequestId = null;
        },
      )

      .addCase(
        getAllBrands.rejected,
        (state, action) => {
          if (
            state.currentRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isLoading = false;

          state.error =
            action.payload?.message ||
            action.error?.message ||
            "Failed to fetch brands";

          state.currentRequestId = null;
        },
      )

      // ====================================
      // GET BRAND BY ID
      // ====================================

      .addCase(
        getBrandById.pending,
        (state, action) => {
          const brandId = action.meta.arg;

          if (
            String(state.selectedBrandId) !==
            String(brandId)
          ) {
            state.selectedBrand = null;
          }

          state.selectedBrandId = brandId;

          state.isBrandDetailsLoading = true;

          state.brandDetailsError = null;

          state.needsDetailsRefresh = false;

          state.brandDetailsRequestId =
            action.meta.requestId;
        },
      )

      .addCase(
        getBrandById.fulfilled,
        (state, action) => {
          if (
            state.brandDetailsRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isBrandDetailsLoading = false;

          state.selectedBrand =
            action.payload.data || null;

          state.brandDetailsError = null;

          state.brandDetailsRequestId = null;
        },
      )

      .addCase(
        getBrandById.rejected,
        (state, action) => {
          if (
            state.brandDetailsRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isBrandDetailsLoading = false;

          state.brandDetailsError =
            action.payload?.message ||
            action.error?.message ||
            "Failed to fetch brand details";

          state.brandDetailsRequestId = null;
        },
      );

    // ======================================
    // COMMON BRAND MUTATIONS
    // ======================================

    const mutationThunks = [
      editBrand,
      updateBrandStatus,
      uploadBrandLogo,
      deleteBrandLogo,
    ];

    mutationThunks.forEach((thunk) => {
      builder
        .addCase(
          thunk.pending,
          handleMutationPending,
        )
        .addCase(
          thunk.fulfilled,
          handleMutationFulfilled,
        )
        .addCase(
          thunk.rejected,
          handleMutationRejected,
        );
    });
  },
});

// ==========================================
// EXPORT ACTIONS
// ==========================================

export const {
  clearBrandError,
  clearSelectedBrand,
  clearCreateBrandState,
  clearUpdateBrandState,
  clearBrandImageCleanupWarning,
  resetAdminBrandState,
} = adminBrandSlice.actions;

// ==========================================
// EXPORT REDUCER
// ==========================================

export default adminBrandSlice.reducer;