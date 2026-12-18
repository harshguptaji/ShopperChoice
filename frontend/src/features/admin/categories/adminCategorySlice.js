import {
  createSlice,
  createAsyncThunk,
} from "@reduxjs/toolkit";

import {
  createCategoryAPI,
  getAllCategoriesAPI,
  getCategoryTreeAPI,
  getCategoryByIdAPI,
  editCategoryAPI,
  updateCategoryStatusAPI,

  getCategoryAttributesAPI,
  addCategoryAttributesAPI,
  updateCategoryAttributesAPI,
  editCategoryAttributeAPI,
  removeCategoryAttributeAPI,
  updateCategoryAttributeOptionsAPI,

  uploadCategoryImageAPI,
  updateCategoryImageAltTextAPI,
  deleteCategoryImageAPI,

  getProductFormAttributesAPI,
  appendCategoryAttributeOptionsAPI,
} from "./adminCategoryAPI";

// ==========================================
// COMMON ERROR HANDLER
// ==========================================

const getErrorPayload = (error) => ({
  message:
    error.message || "Something went wrong",

  status: error.status || null,

  code: error.code || null,

  errors: Array.isArray(error.errors)
    ? error.errors
    : [],
});

// ==========================================
// PREVENT SIMULTANEOUS CATEGORY MUTATIONS
// ==========================================

const canUpdateCategory = (_, { getState }) =>
  !getState().adminCategory.isUpdatingCategory &&
  !getState().adminCategory.isCreatingCategory;

// ==========================================
// 1. CREATE CATEGORY
// ==========================================

export const createCategory = createAsyncThunk(
  "adminCategory/createCategory",

  async (
    { categoryData, image = null },
    { rejectWithValue }
  ) => {
    try {
      return await createCategoryAPI(
        categoryData,
        image
      );
    } catch (error) {
      return rejectWithValue(
        getErrorPayload(error)
      );
    }
  },

  {
    condition: (_, { getState }) =>
      !getState().adminCategory.isCreatingCategory &&
      !getState().adminCategory.isUpdatingCategory,
  }
);

// ==========================================
// 2. GET ALL CATEGORIES
// ==========================================

export const getAllCategories = createAsyncThunk(
  "adminCategory/getAllCategories",

  async (filters = {}, { rejectWithValue }) => {
    try {
      return await getAllCategoriesAPI(filters);
    } catch (error) {
      return rejectWithValue(
        getErrorPayload(error)
      );
    }
  }
);

// ==========================================
// 3. GET CATEGORY TREE
// ==========================================

export const getCategoryTree = createAsyncThunk(
  "adminCategory/getCategoryTree",

  async (filters = {}, { rejectWithValue }) => {
    try {
      return await getCategoryTreeAPI(filters);
    } catch (error) {
      return rejectWithValue(
        getErrorPayload(error)
      );
    }
  }
);

// ==========================================
// 4. GET CATEGORY BY ID
// ==========================================

export const getCategoryById = createAsyncThunk(
  "adminCategory/getCategoryById",

  async (categoryId, { rejectWithValue }) => {
    try {
      return await getCategoryByIdAPI(
        categoryId
      );
    } catch (error) {
      return rejectWithValue(
        getErrorPayload(error)
      );
    }
  }
);

// ==========================================
// 5. EDIT CATEGORY
// ==========================================

export const editCategory = createAsyncThunk(
  "adminCategory/editCategory",

  async (
    {
      categoryId,
      categoryData,
      image = null,
    },
    { rejectWithValue }
  ) => {
    try {
      return await editCategoryAPI(
        categoryId,
        categoryData,
        image
      );
    } catch (error) {
      return rejectWithValue(
        getErrorPayload(error)
      );
    }
  },

  {
    condition: canUpdateCategory,
  }
);

// ==========================================
// 6. UPDATE CATEGORY STATUS
// ==========================================

export const updateCategoryStatus =
  createAsyncThunk(
    "adminCategory/updateCategoryStatus",

    async (
      { categoryId, categoryStatus },
      { rejectWithValue }
    ) => {
      try {
        return await updateCategoryStatusAPI(
          categoryId,
          categoryStatus
        );
      } catch (error) {
        return rejectWithValue(
          getErrorPayload(error)
        );
      }
    },

    {
      condition: canUpdateCategory,
    }
  );

// ==========================================
// 7. GET CATEGORY ATTRIBUTES
// ==========================================

export const getCategoryAttributes =
  createAsyncThunk(
    "adminCategory/getCategoryAttributes",

    async (categoryId, { rejectWithValue }) => {
      try {
        return await getCategoryAttributesAPI(
          categoryId
        );
      } catch (error) {
        return rejectWithValue(
          getErrorPayload(error)
        );
      }
    }
  );

// ==========================================
// 8. ADD CATEGORY ATTRIBUTES
// ==========================================

export const addCategoryAttributes =
  createAsyncThunk(
    "adminCategory/addCategoryAttributes",

    async (
      { categoryId, categoryAttributes },
      { rejectWithValue }
    ) => {
      try {
        return await addCategoryAttributesAPI(
          categoryId,
          categoryAttributes
        );
      } catch (error) {
        return rejectWithValue(
          getErrorPayload(error)
        );
      }
    },

    {
      condition: canUpdateCategory,
    }
  );

// ==========================================
// 9. UPDATE ALL CATEGORY ATTRIBUTES
// ==========================================

export const updateCategoryAttributes =
  createAsyncThunk(
    "adminCategory/updateCategoryAttributes",

    async (
      { categoryId, categoryAttributes },
      { rejectWithValue }
    ) => {
      try {
        return await updateCategoryAttributesAPI(
          categoryId,
          categoryAttributes
        );
      } catch (error) {
        return rejectWithValue(
          getErrorPayload(error)
        );
      }
    },

    {
      condition: canUpdateCategory,
    }
  );

// ==========================================
// 10. EDIT INDIVIDUAL CATEGORY ATTRIBUTE
// ==========================================

export const editCategoryAttribute =
  createAsyncThunk(
    "adminCategory/editCategoryAttribute",

    async (
      {
        categoryId,
        attributeId,
        attributeData,
      },
      { rejectWithValue }
    ) => {
      try {
        return await editCategoryAttributeAPI(
          categoryId,
          attributeId,
          attributeData
        );
      } catch (error) {
        return rejectWithValue(
          getErrorPayload(error)
        );
      }
    },

    {
      condition: canUpdateCategory,
    }
  );

// ==========================================
// 11. REMOVE CATEGORY ATTRIBUTE
// ==========================================

export const removeCategoryAttribute =
  createAsyncThunk(
    "adminCategory/removeCategoryAttribute",

    async (
      { categoryId, attributeId },
      { rejectWithValue }
    ) => {
      try {
        return await removeCategoryAttributeAPI(
          categoryId,
          attributeId
        );
      } catch (error) {
        return rejectWithValue(
          getErrorPayload(error)
        );
      }
    },

    {
      condition: canUpdateCategory,
    }
  );

// ==========================================
// 12. UPDATE CATEGORY ATTRIBUTE OPTIONS
// ==========================================

export const updateCategoryAttributeOptions =
  createAsyncThunk(
    "adminCategory/updateCategoryAttributeOptions",

    async (
      {
        categoryId,
        attributeId,
        allowedOptions,
      },
      { rejectWithValue }
    ) => {
      try {
        return await updateCategoryAttributeOptionsAPI(
          categoryId,
          attributeId,
          allowedOptions
        );
      } catch (error) {
        return rejectWithValue(
          getErrorPayload(error)
        );
      }
    },

    {
      condition: canUpdateCategory,
    }
  );

// ==========================================
// 13. UPLOAD OR REPLACE CATEGORY IMAGE
// ==========================================

export const uploadCategoryImage =
  createAsyncThunk(
    "adminCategory/uploadCategoryImage",

    async (
      { categoryId, image, altText },
      { rejectWithValue }
    ) => {
      try {
        return await uploadCategoryImageAPI(
          categoryId,
          image,
          altText
        );
      } catch (error) {
        return rejectWithValue(
          getErrorPayload(error)
        );
      }
    },

    {
      condition: canUpdateCategory,
    }
  );

// ==========================================
// 14. UPDATE CATEGORY IMAGE ALT TEXT
// ==========================================

export const updateCategoryImageAltText =
  createAsyncThunk(
    "adminCategory/updateCategoryImageAltText",

    async (
      { categoryId, altText },
      { rejectWithValue }
    ) => {
      try {
        return await updateCategoryImageAltTextAPI(
          categoryId,
          altText
        );
      } catch (error) {
        return rejectWithValue(
          getErrorPayload(error)
        );
      }
    },

    {
      condition: canUpdateCategory,
    }
  );

// ==========================================
// 15. DELETE CATEGORY IMAGE
// ==========================================

export const deleteCategoryImage =
  createAsyncThunk(
    "adminCategory/deleteCategoryImage",

    async (
      { categoryId },
      { rejectWithValue }
    ) => {
      try {
        return await deleteCategoryImageAPI(
          categoryId
        );
      } catch (error) {
        return rejectWithValue(
          getErrorPayload(error)
        );
      }
    },

    {
      condition: canUpdateCategory,
    }
  );

// ==========================================
// 16. GET PRODUCT FORM ATTRIBUTES
// ==========================================

export const getProductFormAttributes =
  createAsyncThunk(
    "adminCategory/getProductFormAttributes",

    async (categoryId, { rejectWithValue }) => {
      try {
        return await getProductFormAttributesAPI(
          categoryId
        );
      } catch (error) {
        return rejectWithValue(
          getErrorPayload(error)
        );
      }
    }
  );

// ==========================================
// 17. APPEND CATEGORY ATTRIBUTE OPTIONS
// ==========================================

export const appendCategoryAttributeOptions =
  createAsyncThunk(
    "adminCategory/appendCategoryAttributeOptions",

    async (
      { categoryId, attributeId, options },
      { rejectWithValue }
    ) => {
      try {
        return await appendCategoryAttributeOptionsAPI(
          categoryId,
          attributeId,
          options
        );
      } catch (error) {
        return rejectWithValue(
          getErrorPayload(error)
        );
      }
    },

    {
      condition: canUpdateCategory,
    }
  );

// ==========================================
// INITIAL STATE
// ==========================================

const getInitialState = () => ({
  // Category listing

  categories: [],

  pagination: {
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  },

  isLoading: false,
  error: null,
  currentRequestId: null,

  // Category tree

  categoryTree: [],
  unmatchedCategories: [],
  totalTreeCategories: 0,

  isTreeLoading: false,
  treeError: null,
  treeRequestId: null,

  // Category details

  selectedCategory: null,
  selectedCategoryId: null,

  isCategoryDetailsLoading: false,
  categoryDetailsError: null,
  categoryDetailsRequestId: null,

  // Category creation

  createdCategory: null,

  isCreatingCategory: false,
  createCategoryError: null,
  createCategoryValidationErrors: [],
  createCategoryMessage: null,
  createCategoryRequestId: null,

  // Category mutations

  isUpdatingCategory: false,
  updateCategoryError: null,
  updateCategoryValidationErrors: [],
  updateCategoryMessage: null,
  updateCategoryRequestId: null,
  updatingCategoryId: null,

  // Category-specific attributes

  categoryAttributes: [],
  categoryAttributesData: null,
  categoryAttributesCategoryId: null,

  isCategoryAttributesLoading: false,
  categoryAttributesError: null,
  categoryAttributesRequestId: null,

  // Product form attributes

  productFormAttributes: [],
  productFormData: null,
  productFormCategoryId: null,

  isProductFormLoading: false,
  productFormError: null,
  productFormRequestId: null,

  // Cloudinary information

  imageProperties: null,
  imageCleanupPending: false,

  // Data invalidation

  needsRefresh: false,
  needsTreeRefresh: false,
  needsDetailsRefresh: false,
  needsAttributesRefresh: false,
  needsProductFormRefresh: false,
});

// ==========================================
// INVALIDATE CATEGORY LIST AND TREE
// ==========================================

const invalidateCategoryLists = (state) => {
  state.needsRefresh = true;
  state.needsTreeRefresh = true;

  // Ignore outdated in-flight requests.

  state.currentRequestId = null;
  state.treeRequestId = null;

  state.isLoading = false;
  state.isTreeLoading = false;
};

// ==========================================
// INVALIDATE CATEGORY-SPECIFIC DATA
// ==========================================

const invalidateCategoryData = (
  state,
  categoryId
) => {
  const id = String(categoryId);

  invalidateCategoryLists(state);

  // Only invalidate details belonging
  // to the updated category.

  if (state.selectedCategoryId === id) {
    state.needsDetailsRefresh = true;
    state.categoryDetailsRequestId = null;
    state.isCategoryDetailsLoading = false;
  }

  if (
    state.categoryAttributesCategoryId === id
  ) {
    state.needsAttributesRefresh = true;
    state.categoryAttributesRequestId = null;
    state.isCategoryAttributesLoading = false;
  }

  if (state.productFormCategoryId === id) {
    state.needsProductFormRefresh = true;
    state.productFormRequestId = null;
    state.isProductFormLoading = false;
  }
};

// ==========================================
// COMMON CATEGORY MUTATION HANDLERS
// ==========================================

const handleMutationPending = (
  state,
  action
) => {
  state.isUpdatingCategory = true;

  state.updateCategoryError = null;
  state.updateCategoryValidationErrors = [];
  state.updateCategoryMessage = null;

  state.imageProperties = null;
  state.imageCleanupPending = false;

  state.updateCategoryRequestId =
    action.meta.requestId;

  state.updatingCategoryId = String(
    action.meta.arg.categoryId
  );
};

const handleMutationFulfilled = (
  state,
  action
) => {
  if (
    state.updateCategoryRequestId !==
    action.meta.requestId
  ) {
    return;
  }

  const categoryId =
    action.meta.arg.categoryId;

  state.isUpdatingCategory = false;

  state.updateCategoryError = null;
  state.updateCategoryValidationErrors = [];

  state.updateCategoryMessage =
    action.payload?.message ||
    "Category updated successfully";

  state.updateCategoryRequestId = null;
  state.updatingCategoryId = null;

  state.imageProperties =
    action.payload?.imageProperties || null;

  state.imageCleanupPending = Boolean(
    action.payload?.cleanupPending ||
      action.payload?.data?.cleanupPending
  );

  // Do not replace selectedCategory with
  // partial attribute or image responses.
  // Refetch authoritative category data.

  invalidateCategoryData(
    state,
    categoryId
  );
};

const handleMutationRejected = (
  state,
  action
) => {
  if (
    state.updateCategoryRequestId !==
    action.meta.requestId
  ) {
    return;
  }

  state.isUpdatingCategory = false;

  state.updateCategoryError =
    action.payload?.message ||
    action.error?.message ||
    "Unable to update category";

  state.updateCategoryValidationErrors =
    action.payload?.errors || [];

  state.updateCategoryRequestId = null;
  state.updatingCategoryId = null;
};

// ==========================================
// CATEGORY SLICE
// ==========================================

const adminCategorySlice = createSlice({
  name: "adminCategory",

  initialState: getInitialState(),

  reducers: {
    // Clear listing errors

    clearCategoryError: (state) => {
      state.error = null;
    },

    clearCategoryTreeError: (state) => {
      state.treeError = null;
    },

    // Clear selected category

    clearSelectedCategory: (state) => {
      state.selectedCategory = null;
      state.selectedCategoryId = null;

      state.isCategoryDetailsLoading = false;
      state.categoryDetailsError = null;
      state.categoryDetailsRequestId = null;

      state.needsDetailsRefresh = false;
    },

    // Clear creation messages

    clearCreateCategoryState: (state) => {
      state.createdCategory = null;

      state.createCategoryError = null;
      state.createCategoryValidationErrors = [];
      state.createCategoryMessage = null;

      if (!state.isCreatingCategory) {
        state.createCategoryRequestId = null;
      }
    },

    // Clear mutation messages

    clearUpdateCategoryState: (state) => {
      state.updateCategoryError = null;
      state.updateCategoryValidationErrors = [];
      state.updateCategoryMessage = null;

      state.imageProperties = null;
      state.imageCleanupPending = false;

      if (!state.isUpdatingCategory) {
        state.updateCategoryRequestId = null;
        state.updatingCategoryId = null;
      }
    },

    // Clear category-specific attributes

    clearCategoryAttributes: (state) => {
      state.categoryAttributes = [];
      state.categoryAttributesData = null;
      state.categoryAttributesCategoryId = null;

      state.isCategoryAttributesLoading = false;
      state.categoryAttributesError = null;
      state.categoryAttributesRequestId = null;

      state.needsAttributesRefresh = false;
    },

    // Clear product form attributes

    clearProductFormAttributes: (state) => {
      state.productFormAttributes = [];
      state.productFormData = null;
      state.productFormCategoryId = null;

      state.isProductFormLoading = false;
      state.productFormError = null;
      state.productFormRequestId = null;

      state.needsProductFormRefresh = false;
    },

    // Reset entire category state

    resetAdminCategoryState: () =>
      getInitialState(),
  },

  extraReducers: (builder) => {
    builder

      // ====================================
      // CREATE CATEGORY
      // ====================================

      .addCase(
        createCategory.pending,
        (state, action) => {
          state.isCreatingCategory = true;

          state.createdCategory = null;
          state.createCategoryError = null;
          state.createCategoryValidationErrors = [];
          state.createCategoryMessage = null;

          state.imageProperties = null;
          state.imageCleanupPending = false;

          state.createCategoryRequestId =
            action.meta.requestId;
        }
      )

      .addCase(
        createCategory.fulfilled,
        (state, action) => {
          if (
            state.createCategoryRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isCreatingCategory = false;

          state.createdCategory =
            action.payload?.data || null;

          state.createCategoryMessage =
            action.payload?.message ||
            "Category created successfully";

          state.imageProperties =
            action.payload?.imageProperties ||
            null;

          state.createCategoryRequestId = null;

          invalidateCategoryLists(state);

          // Parent subcategory count may
          // have changed after creation.

          const parentId =
            action.payload?.data?.parentCategory;

          if (
            parentId &&
            state.selectedCategoryId ===
              String(parentId)
          ) {
            state.needsDetailsRefresh = true;
            state.categoryDetailsRequestId = null;
            state.isCategoryDetailsLoading = false;
          }
        }
      )

      .addCase(
        createCategory.rejected,
        (state, action) => {
          if (
            state.createCategoryRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isCreatingCategory = false;

          state.createCategoryError =
            action.payload?.message ||
            action.error?.message ||
            "Unable to create category";

          state.createCategoryValidationErrors =
            action.payload?.errors || [];

          state.createCategoryRequestId = null;
        }
      )

      // ====================================
      // GET ALL CATEGORIES
      // ====================================

      .addCase(
        getAllCategories.pending,
        (state, action) => {
          state.isLoading = true;
          state.error = null;

          state.needsRefresh = false;

          state.currentRequestId =
            action.meta.requestId;
        }
      )

      .addCase(
        getAllCategories.fulfilled,
        (state, action) => {
          if (
            state.currentRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isLoading = false;

          state.categories =
            action.payload?.data || [];

          state.pagination =
            action.payload?.pagination ||
            getInitialState().pagination;

          state.currentRequestId = null;
          state.needsRefresh = false;
        }
      )

      .addCase(
        getAllCategories.rejected,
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
            "Unable to fetch categories";

          state.currentRequestId = null;
        }
      )

      // ====================================
      // GET CATEGORY TREE
      // ====================================

      .addCase(
        getCategoryTree.pending,
        (state, action) => {
          state.isTreeLoading = true;
          state.treeError = null;

          state.needsTreeRefresh = false;

          state.treeRequestId =
            action.meta.requestId;
        }
      )

      .addCase(
        getCategoryTree.fulfilled,
        (state, action) => {
          if (
            state.treeRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isTreeLoading = false;

          state.categoryTree =
            action.payload?.data || [];

          state.unmatchedCategories =
            action.payload?.unmatchedCategories ||
            [];

          state.totalTreeCategories =
            action.payload?.totalCategories || 0;

          state.treeRequestId = null;
          state.needsTreeRefresh = false;
        }
      )

      .addCase(
        getCategoryTree.rejected,
        (state, action) => {
          if (
            state.treeRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isTreeLoading = false;

          state.treeError =
            action.payload?.message ||
            action.error?.message ||
            "Unable to fetch category tree";

          state.treeRequestId = null;
        }
      )

      // ====================================
      // GET CATEGORY BY ID
      // ====================================

      .addCase(
        getCategoryById.pending,
        (state, action) => {
          const categoryId = String(
            action.meta.arg
          );

          if (
            state.selectedCategoryId !==
            categoryId
          ) {
            state.selectedCategory = null;
          }

          state.selectedCategoryId = categoryId;

          state.isCategoryDetailsLoading = true;
          state.categoryDetailsError = null;

          state.needsDetailsRefresh = false;

          state.categoryDetailsRequestId =
            action.meta.requestId;
        }
      )

      .addCase(
        getCategoryById.fulfilled,
        (state, action) => {
          if (
            state.categoryDetailsRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isCategoryDetailsLoading = false;

          state.selectedCategory =
            action.payload?.data || null;

          state.categoryDetailsRequestId = null;
          state.needsDetailsRefresh = false;
        }
      )

      .addCase(
        getCategoryById.rejected,
        (state, action) => {
          if (
            state.categoryDetailsRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isCategoryDetailsLoading = false;

          state.categoryDetailsError =
            action.payload?.message ||
            action.error?.message ||
            "Unable to fetch category details";

          state.categoryDetailsRequestId = null;
        }
      )

      // ====================================
      // GET CATEGORY ATTRIBUTES
      // ====================================

      .addCase(
        getCategoryAttributes.pending,
        (state, action) => {
          const categoryId = String(
            action.meta.arg
          );

          if (
            state.categoryAttributesCategoryId !==
            categoryId
          ) {
            state.categoryAttributes = [];
            state.categoryAttributesData = null;
          }

          state.categoryAttributesCategoryId =
            categoryId;

          state.isCategoryAttributesLoading = true;
          state.categoryAttributesError = null;

          state.needsAttributesRefresh = false;

          state.categoryAttributesRequestId =
            action.meta.requestId;
        }
      )

      .addCase(
        getCategoryAttributes.fulfilled,
        (state, action) => {
          if (
            state.categoryAttributesRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isCategoryAttributesLoading = false;

          state.categoryAttributesData =
            action.payload?.data || null;

          state.categoryAttributes =
            action.payload?.data?.attributes || [];

          state.categoryAttributesRequestId = null;
          state.needsAttributesRefresh = false;
        }
      )

      .addCase(
        getCategoryAttributes.rejected,
        (state, action) => {
          if (
            state.categoryAttributesRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isCategoryAttributesLoading = false;

          state.categoryAttributesError =
            action.payload?.message ||
            action.error?.message ||
            "Unable to fetch category attributes";

          state.categoryAttributesRequestId = null;
        }
      )

      // ====================================
      // GET PRODUCT FORM ATTRIBUTES
      // ====================================

      .addCase(
        getProductFormAttributes.pending,
        (state, action) => {
          const categoryId = String(
            action.meta.arg
          );

          if (
            state.productFormCategoryId !==
            categoryId
          ) {
            state.productFormAttributes = [];
            state.productFormData = null;
          }

          state.productFormCategoryId = categoryId;

          state.isProductFormLoading = true;
          state.productFormError = null;

          state.needsProductFormRefresh = false;

          state.productFormRequestId =
            action.meta.requestId;
        }
      )

      .addCase(
        getProductFormAttributes.fulfilled,
        (state, action) => {
          if (
            state.productFormRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isProductFormLoading = false;

          state.productFormData =
            action.payload?.data || null;

          state.productFormAttributes =
            action.payload?.data?.attributes || [];

          state.productFormRequestId = null;
          state.needsProductFormRefresh = false;
        }
      )

      .addCase(
        getProductFormAttributes.rejected,
        (state, action) => {
          if (
            state.productFormRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isProductFormLoading = false;

          state.productFormError =
            action.payload?.message ||
            action.error?.message ||
            "Unable to fetch product form attributes";

          state.productFormRequestId = null;
        }
      );

    // ======================================
    // REGISTER ALL CATEGORY MUTATIONS
    // ======================================

    const categoryMutations = [
      editCategory,
      updateCategoryStatus,

      addCategoryAttributes,
      updateCategoryAttributes,
      editCategoryAttribute,
      removeCategoryAttribute,
      updateCategoryAttributeOptions,

      uploadCategoryImage,
      updateCategoryImageAltText,
      deleteCategoryImage,

      appendCategoryAttributeOptions,
    ];

    categoryMutations.forEach((thunk) => {
      builder

        .addCase(
          thunk.pending,
          handleMutationPending
        )

        .addCase(
          thunk.fulfilled,
          handleMutationFulfilled
        )

        .addCase(
          thunk.rejected,
          handleMutationRejected
        );
    });
  },
});

// ==========================================
// EXPORT ACTIONS
// ==========================================

export const {
  clearCategoryError,
  clearCategoryTreeError,
  clearSelectedCategory,
  clearCreateCategoryState,
  clearUpdateCategoryState,
  clearCategoryAttributes,
  clearProductFormAttributes,
  resetAdminCategoryState,
} = adminCategorySlice.actions;

// ==========================================
// EXPORT REDUCER
// ==========================================

export default adminCategorySlice.reducer;