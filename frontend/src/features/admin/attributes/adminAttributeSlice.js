import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";

import {
  createAttributeAPI,
  getAllAttributesAPI,
  getAttributeByIdAPI,
  editAttributeAPI,
  updateAttributeStatusAPI,
  addAttributeOptionsAPI,
  editAttributeOptionAPI,
} from "./adminAttributeAPI";

// ==========================================
// COMMON ERROR HANDLER
// ==========================================

const getErrorPayload = (error) => ({
  message: error.message || "Something went wrong",
  status: error.status ?? null,
  code: error.code ?? null,
  errors: Array.isArray(error.errors) ? error.errors : [],
});

// ==========================================
// 1. CREATE ATTRIBUTE
// ==========================================

export const createAttribute = createAsyncThunk(
  "adminAttribute/createAttribute",
  async (attributeData, { rejectWithValue }) => {
    try {
      return await createAttributeAPI(attributeData);
    } catch (error) {
      return rejectWithValue(getErrorPayload(error));
    }
  }
);

// ==========================================
// 2. GET ALL ATTRIBUTES
// ==========================================

export const getAllAttributes = createAsyncThunk(
  "adminAttribute/getAllAttributes",
  async (filters = {}, { rejectWithValue }) => {
    try {
      return await getAllAttributesAPI(filters);
    } catch (error) {
      return rejectWithValue(getErrorPayload(error));
    }
  }
);

// ==========================================
// 3. GET ATTRIBUTE BY ID
// ==========================================

export const getAttributeById = createAsyncThunk(
  "adminAttribute/getAttributeById",
  async (attributeId, { rejectWithValue }) => {
    try {
      return await getAttributeByIdAPI(attributeId);
    } catch (error) {
      return rejectWithValue(getErrorPayload(error));
    }
  }
);

// ==========================================
// 4. EDIT ATTRIBUTE
// ==========================================

export const editAttribute = createAsyncThunk(
  "adminAttribute/editAttribute",
  async (
    { attributeId, attributeData },
    { rejectWithValue }
  ) => {
    try {
      return await editAttributeAPI(
        attributeId,
        attributeData
      );
    } catch (error) {
      return rejectWithValue(getErrorPayload(error));
    }
  },
  {
    condition: (_, { getState }) =>
      !getState().adminAttribute.isUpdatingAttribute,
  }
);

// ==========================================
// 5. UPDATE ATTRIBUTE STATUS
// ==========================================

export const updateAttributeStatus = createAsyncThunk(
  "adminAttribute/updateAttributeStatus",
  async (
    { attributeId, attributeStatus },
    { rejectWithValue }
  ) => {
    try {
      return await updateAttributeStatusAPI(
        attributeId,
        attributeStatus
      );
    } catch (error) {
      return rejectWithValue(getErrorPayload(error));
    }
  },
  {
    condition: (_, { getState }) =>
      !getState().adminAttribute.isUpdatingAttribute,
  }
);

// ==========================================
// 6. ADD ATTRIBUTE OPTIONS
// ==========================================

export const addAttributeOptions = createAsyncThunk(
  "adminAttribute/addAttributeOptions",
  async (
    { attributeId, options },
    { rejectWithValue }
  ) => {
    try {
      return await addAttributeOptionsAPI(
        attributeId,
        options
      );
    } catch (error) {
      return rejectWithValue(getErrorPayload(error));
    }
  },
  {
    condition: (_, { getState }) =>
      !getState().adminAttribute.isUpdatingAttribute,
  }
);

// ==========================================
// 7. EDIT ATTRIBUTE OPTION
// ==========================================

export const editAttributeOption = createAsyncThunk(
  "adminAttribute/editAttributeOption",
  async (
    { attributeId, optionValue, optionData },
    { rejectWithValue }
  ) => {
    try {
      return await editAttributeOptionAPI(
        attributeId,
        optionValue,
        optionData
      );
    } catch (error) {
      return rejectWithValue(getErrorPayload(error));
    }
  },
  {
    condition: (_, { getState }) =>
      !getState().adminAttribute.isUpdatingAttribute,
  }
);

// ==========================================
// INITIAL STATE
// ==========================================

const initialState = {
  // Attribute listing

  attributes: [],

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

  // Selected attribute details

  selectedAttribute: null,
  isAttributeDetailsLoading: false,
  attributeDetailsError: null,
  attributeDetailsRequestId: null,

  // Create attribute

  createdAttribute: null,
  isCreatingAttribute: false,
  createAttributeError: null,
  createAttributeValidationErrors: [],
  createAttributeMessage: null,
  createAttributeRequestId: null,

  // Edit, status and option management

  isUpdatingAttribute: false,
  updateAttributeError: null,
  updateAttributeValidationErrors: [],
  updateAttributeMessage: null,
  updateAttributeRequestId: null,
  updatingAttributeId: null,

  // Indicates that the current listing needs refreshing

  needsRefresh: false,
};

// ==========================================
// HELPER: MERGE UPDATED ATTRIBUTE
// ==========================================

const mergeUpdatedAttribute = (state, updatedAttribute) => {
  if (!updatedAttribute?._id) return;

  // Update selected attribute

  if (
    state.selectedAttribute?._id === updatedAttribute._id
  ) {
    state.selectedAttribute = {
      ...state.selectedAttribute,
      ...updatedAttribute,
    };
  }

  // Update attribute in existing list

  const index = state.attributes.findIndex(
    (attribute) => attribute._id === updatedAttribute._id
  );

  if (index !== -1) {
    state.attributes[index] = {
      ...state.attributes[index],
      ...updatedAttribute,
    };
  }
};

// ==========================================
// HELPER: INVALIDATE OUTDATED READ REQUESTS
// ==========================================

const invalidateReadRequests = (state) => {
  state.currentRequestId = null;
  state.isLoading = false;

  state.attributeDetailsRequestId = null;
  state.isAttributeDetailsLoading = false;

  state.needsRefresh = true;
};

// ==========================================
// COMMON UPDATE HANDLERS
// ==========================================

const handleUpdatePending = (state, action) => {
  state.isUpdatingAttribute = true;
  state.updateAttributeError = null;
  state.updateAttributeValidationErrors = [];
  state.updateAttributeMessage = null;

  state.updateAttributeRequestId =
    action.meta.requestId;

  state.updatingAttributeId =
    action.meta.arg.attributeId;
};

const handleUpdateFulfilled = (state, action) => {
  if (
    state.updateAttributeRequestId !==
    action.meta.requestId
  ) {
    return;
  }

  state.isUpdatingAttribute = false;

  state.updateAttributeError = null;
  state.updateAttributeValidationErrors = [];

  state.updateAttributeMessage =
    action.payload.message ||
    "Attribute updated successfully";

  state.updateAttributeRequestId = null;
  state.updatingAttributeId = null;

  mergeUpdatedAttribute(
    state,
    action.payload.data
  );

  invalidateReadRequests(state);
};

const handleUpdateRejected = (state, action) => {
  if (
    state.updateAttributeRequestId !==
    action.meta.requestId
  ) {
    return;
  }

  state.isUpdatingAttribute = false;

  state.updateAttributeError =
    action.payload?.message ||
    action.error?.message ||
    "Failed to update attribute";

  state.updateAttributeValidationErrors =
    action.payload?.errors || [];

  state.updateAttributeRequestId = null;
  state.updatingAttributeId = null;
};

// ==========================================
// ATTRIBUTE SLICE
// ==========================================

const adminAttributeSlice = createSlice({
  name: "adminAttribute",

  initialState,

  reducers: {
    // Clear listing error

    clearAttributeError: (state) => {
      state.error = null;
    },

    // Clear selected attribute

    clearSelectedAttribute: (state) => {
      state.selectedAttribute = null;
      state.attributeDetailsError = null;
      state.isAttributeDetailsLoading = false;
      state.attributeDetailsRequestId = null;
    },

    // Clear create attribute messages

    clearCreateAttributeState: (state) => {
      state.createdAttribute = null;
      state.createAttributeError = null;
      state.createAttributeValidationErrors = [];
      state.createAttributeMessage = null;
    },

    // Clear update attribute messages

    clearUpdateAttributeState: (state) => {
      state.updateAttributeError = null;
      state.updateAttributeValidationErrors = [];
      state.updateAttributeMessage = null;
    },

    // Clear all attribute state

    resetAdminAttributeState: () => initialState,
  },

  extraReducers: (builder) => {
    builder

      // ==========================================
      // CREATE ATTRIBUTE
      // ==========================================

      .addCase(createAttribute.pending, (state, action) => {
        state.isCreatingAttribute = true;
        state.createdAttribute = null;

        state.createAttributeError = null;
        state.createAttributeValidationErrors = [];
        state.createAttributeMessage = null;

        state.createAttributeRequestId =
          action.meta.requestId;
      })

      .addCase(
        createAttribute.fulfilled,
        (state, action) => {
          if (
            state.createAttributeRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isCreatingAttribute = false;

          state.createdAttribute =
            action.payload.data;

          state.createAttributeMessage =
            action.payload.message ||
            "Attribute created successfully";

          state.createAttributeRequestId = null;

          invalidateReadRequests(state);
        }
      )

      .addCase(
        createAttribute.rejected,
        (state, action) => {
          if (
            state.createAttributeRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isCreatingAttribute = false;

          state.createAttributeError =
            action.payload?.message ||
            action.error?.message ||
            "Failed to create attribute";

          state.createAttributeValidationErrors =
            action.payload?.errors || [];

          state.createAttributeRequestId = null;
        }
      )

      // ==========================================
      // GET ALL ATTRIBUTES
      // ==========================================

      .addCase(
        getAllAttributes.pending,
        (state, action) => {
          state.isLoading = true;
          state.error = null;

          state.currentRequestId =
            action.meta.requestId;
        }
      )

      .addCase(
        getAllAttributes.fulfilled,
        (state, action) => {
          if (
            state.currentRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isLoading = false;

          state.attributes =
            action.payload.data || [];

          state.pagination =
            action.payload.pagination ||
            initialState.pagination;

          state.currentRequestId = null;
          state.needsRefresh = false;
        }
      )

      .addCase(
        getAllAttributes.rejected,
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
            "Failed to fetch attributes";

          state.currentRequestId = null;
        }
      )

      // ==========================================
      // GET ATTRIBUTE BY ID
      // ==========================================

      .addCase(
        getAttributeById.pending,
        (state, action) => {
          state.isAttributeDetailsLoading = true;
          state.attributeDetailsError = null;

          if (
            state.selectedAttribute?._id !==
            action.meta.arg
          ) {
            state.selectedAttribute = null;
          }

          state.attributeDetailsRequestId =
            action.meta.requestId;
        }
      )

      .addCase(
        getAttributeById.fulfilled,
        (state, action) => {
          if (
            state.attributeDetailsRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isAttributeDetailsLoading = false;

          state.selectedAttribute =
            action.payload.data;

          state.attributeDetailsRequestId = null;
        }
      )

      .addCase(
        getAttributeById.rejected,
        (state, action) => {
          if (
            state.attributeDetailsRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isAttributeDetailsLoading = false;

          state.attributeDetailsError =
            action.payload?.message ||
            action.error?.message ||
            "Failed to fetch attribute details";

          state.attributeDetailsRequestId = null;
        }
      )

      // ==========================================
      // EDIT ATTRIBUTE
      // ==========================================

      .addCase(
        editAttribute.pending,
        handleUpdatePending
      )

      .addCase(
        editAttribute.fulfilled,
        handleUpdateFulfilled
      )

      .addCase(
        editAttribute.rejected,
        handleUpdateRejected
      )

      // ==========================================
      // UPDATE ATTRIBUTE STATUS
      // ==========================================

      .addCase(
        updateAttributeStatus.pending,
        handleUpdatePending
      )

      .addCase(
        updateAttributeStatus.fulfilled,
        handleUpdateFulfilled
      )

      .addCase(
        updateAttributeStatus.rejected,
        handleUpdateRejected
      )

      // ==========================================
      // ADD ATTRIBUTE OPTIONS
      // ==========================================

      .addCase(
        addAttributeOptions.pending,
        handleUpdatePending
      )

      .addCase(
        addAttributeOptions.fulfilled,
        handleUpdateFulfilled
      )

      .addCase(
        addAttributeOptions.rejected,
        handleUpdateRejected
      )

      // ==========================================
      // EDIT ATTRIBUTE OPTION
      // ==========================================

      .addCase(
        editAttributeOption.pending,
        handleUpdatePending
      )

      .addCase(
        editAttributeOption.fulfilled,
        handleUpdateFulfilled
      )

      .addCase(
        editAttributeOption.rejected,
        handleUpdateRejected
      );
  },
});

// ==========================================
// EXPORT ACTIONS
// ==========================================

export const {
  clearAttributeError,
  clearSelectedAttribute,
  clearCreateAttributeState,
  clearUpdateAttributeState,
  resetAdminAttributeState,
} = adminAttributeSlice.actions;

export default adminAttributeSlice.reducer;