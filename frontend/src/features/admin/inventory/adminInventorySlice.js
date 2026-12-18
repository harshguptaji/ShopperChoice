import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  getAllInventoryAPI,
  getInventoryStatsAPI,
  getGlobalInventoryHistoryAPI,
  adjustInventoryStockAPI,
  bulkAdjustStockAPI,
} from "./adminInventoryAPI";

const errorPayload = (error) => ({
  message: error.message || "Inventory request failed",
  status: error.status ?? null,
  code: error.code ?? null,
});

const makeThunk = (name, request, mutation = false) =>
  createAsyncThunk(
    `adminInventory/${name}`,
    async (arg, { rejectWithValue }) => {
      try {
        const response = await request(arg);
        if (!response?.success)
          throw new Error(response?.message || "Inventory request failed");
        return response.data;
      } catch (error) {
        return rejectWithValue(errorPayload(error));
      }
    },
    mutation
      ? {
          condition: (_, { getState }) =>
            !getState().adminInventory?.isAdjusting,
        }
      : {},
  );

export const fetchInventory = makeThunk("fetchInventory", getAllInventoryAPI);
export const fetchInventoryStats = makeThunk(
  "fetchStats",
  getInventoryStatsAPI,
);
export const fetchInventoryHistory = makeThunk(
  "fetchHistory",
  getGlobalInventoryHistoryAPI,
);
export const adjustInventoryStock = makeThunk(
  "adjustStock",
  ({ productId, variantId, adjustmentData }) =>
    adjustInventoryStockAPI(productId, variantId, adjustmentData),
  true,
);
export const bulkAdjustInventoryStock = makeThunk(
  "bulkAdjustStock",
  bulkAdjustStockAPI,
  true,
);

const pagination = () => ({
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
});
const initialState = () => ({
  items: [],
  pagination: pagination(),
  stats: null,
  history: [],
  historyPagination: pagination(),
  isLoading: false,
  isStatsLoading: false,
  isHistoryLoading: false,
  isAdjusting: false,
  error: null,
  statsError: null,
  historyError: null,
  adjustmentError: null,
  lastAdjustment: null,
  refreshVersion: 0,
  listRequestId: null,
  statsRequestId: null,
  historyRequestId: null,
  adjustmentRequestId: null,
});

const slice = createSlice({
  name: "adminInventory",
  initialState: initialState(),
  reducers: {
    clearInventoryErrors(state) {
      state.error =
        state.statsError =
        state.historyError =
        state.adjustmentError =
          null;
    },
    clearInventoryAdjustment(state) {
      state.lastAdjustment = null;
      state.adjustmentError = null;
    },
    invalidateInventory(state) {
      state.refreshVersion += 1;
    },
    resetInventory: () => initialState(),
  },
  extraReducers: (builder) => {
    const read = (thunk, requestId, loading, error, apply) => {
      builder.addCase(thunk.pending, (state, action) => {
        state[requestId] = action.meta.requestId;
        state[loading] = true;
        state[error] = null;
      });
      builder.addCase(thunk.fulfilled, (state, action) => {
        if (state[requestId] !== action.meta.requestId) return;
        state[loading] = false;
        state[requestId] = null;
        apply(state, action.payload);
      });
      builder.addCase(thunk.rejected, (state, action) => {
        if (state[requestId] !== action.meta.requestId) return;
        state[loading] = false;
        state[requestId] = null;
        if (!action.meta.aborted)
          state[error] = action.payload || { message: action.error.message };
      });
    };
    read(
      fetchInventory,
      "listRequestId",
      "isLoading",
      "error",
      (state, data) => {
        state.items = data.items;
        state.pagination = data.pagination;
      },
    );
    read(
      fetchInventoryStats,
      "statsRequestId",
      "isStatsLoading",
      "statsError",
      (state, data) => {
        state.stats = data;
      },
    );
    read(
      fetchInventoryHistory,
      "historyRequestId",
      "isHistoryLoading",
      "historyError",
      (state, data) => {
        state.history = data.items;
        state.historyPagination = data.pagination;
      },
    );
    for (const thunk of [adjustInventoryStock, bulkAdjustInventoryStock]) {
      builder.addCase(thunk.pending, (state, action) => {
        state.adjustmentRequestId = action.meta.requestId;
        state.isAdjusting = true;
        state.adjustmentError = null;
        state.lastAdjustment = null;
      });
      builder.addCase(thunk.fulfilled, (state, action) => {
        if (state.adjustmentRequestId !== action.meta.requestId) return;
        state.adjustmentRequestId = null;
        state.isAdjusting = false;
        state.lastAdjustment = action.payload;
        state.refreshVersion += 1;
      });
      builder.addCase(thunk.rejected, (state, action) => {
        if (state.adjustmentRequestId !== action.meta.requestId) return;
        state.adjustmentRequestId = null;
        state.isAdjusting = false;
        state.adjustmentError = action.payload || {
          message: action.error.message,
        };
        // A failed response may still represent a committed server transaction.
        state.refreshVersion += 1;
      });
    }
  },
});

export const {
  clearInventoryErrors,
  clearInventoryAdjustment,
  invalidateInventory,
  resetInventory,
} = slice.actions;
export default slice.reducer;
