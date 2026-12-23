import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import {
  getAllAdminReviewsAPI,
  getAdminReviewDetailsAPI,
  createAdminReviewAPI,
  createAdminDummyReviewAPI,
  hideAdminReviewAPI,
} from "./adminReviewAPI";

// ==========================================
// STATE
// ==========================================

const defaultQuery = () => ({
  page: 1,
  limit: 20,
  search: "",
  productId: "",
  userId: "",
  status: "",
  source: "",
  rating: "",
  sort: "newest",
});

const resource = () => ({
  data: null,
  status: "idle",
  error: null,
  requestId: null,
});

const detailResource = () => ({
  ...resource(),
  reviewId: null,
  page: 1,
  limit: 20,
});

const writeResource = () => ({
  ...resource(),
  kind: null,
});

const initialState = () => ({
  query: defaultQuery(),
  list: resource(),
  detail: detailResource(),
  write: writeResource(),
  dummyEnabled: false,

  // The list and open detail page can watch this value.
  // It changes after any successful review mutation.
  revision: 0,
});

const selectModule = (state) => state.adminReviews;

const errorPayload = (error) => ({
  message: error?.message || "Unable to process review request",
  status: Number.isInteger(error?.status) ? error.status : null,
  code: typeof error?.code === "string" ? error.code : null,
});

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
  target.status = action.meta.aborted
    ? target.data
      ? "succeeded"
      : "idle"
    : "failed";

  target.error = action.meta.aborted
    ? null
    : action.payload || errorPayload(action.error);
};

const read = async (operation, thunkAPI) => {
  try {
    return await operation(thunkAPI.signal);
  } catch (error) {
    if (thunkAPI.signal.aborted) throw error;
    return thunkAPI.rejectWithValue(errorPayload(error));
  }
};

const canWrite = (_, { getState }) =>
  selectModule(getState()).write.status !== "loading";

const write = async (operation, thunkAPI) => {
  try {
    // Do not automatically retry a write after a network failure.
    return await operation();
  } catch (error) {
    return thunkAPI.rejectWithValue(errorPayload(error));
  }
};

// ==========================================
// ASYNC THUNKS: READS
// ==========================================

// Dispatch after updating the Redux query; this uses the latest filters.
export const fetchAdminReviews = createAsyncThunk(
  "adminReviews/fetchList",
  (_, thunkAPI) =>
    read(
      (signal) =>
        getAllAdminReviewsAPI(selectModule(thunkAPI.getState()).query, signal),
      thunkAPI,
    ),
);

// Page and limit select the moderation history page, not the list page.
export const fetchAdminReviewDetails = createAsyncThunk(
  "adminReviews/fetchDetails",
  ({ reviewId, page = 1, limit = 20 }, thunkAPI) =>
    read(
      (signal) => getAdminReviewDetailsAPI(reviewId, { page, limit }, signal),
      thunkAPI,
    ),
);

// ==========================================
// ASYNC THUNKS: WRITES
// ==========================================

// Keep File objects in component state, not Redux state.
// Redux Toolkit ignores the thunk argument during serializability checks.
export const createAdminReview = createAsyncThunk(
  "adminReviews/create",
  ({ fields, files = [] }, thunkAPI) =>
    write(() => createAdminReviewAPI(fields, files), thunkAPI),
  { condition: canWrite },
);

export const createAdminDummyReview = createAsyncThunk(
  "adminReviews/createDummy",
  ({ fields, files = [] }, thunkAPI) =>
    write(() => createAdminDummyReviewAPI(fields, files), thunkAPI),
  {
    condition: (arg, thunkAPI) =>
      canWrite(arg, thunkAPI) &&
      selectModule(thunkAPI.getState()).dummyEnabled === true,
  },
);

export const hideAdminReview = createAsyncThunk(
  "adminReviews/hide",
  ({ reviewId, reason }, thunkAPI) =>
    write(() => hideAdminReviewAPI(reviewId, reason), thunkAPI),
  { condition: canWrite },
);

// ==========================================
// QUERY MANAGEMENT
// ==========================================

const filterKeys = [
  "search",
  "productId",
  "userId",
  "status",
  "source",
  "rating",
  "sort",
  "limit",
];

const allowedStatuses = ["", "Approved", "Hidden", "Pending", "Rejected"];
const allowedSources = ["", "Customer", "AdminEntered", "Dummy"];
const allowedSorts = ["newest", "oldest", "highest", "lowest"];

const normalizeFilter = (key, value) => {
  if (key === "limit") {
    const limit = Number(value);
    return Number.isSafeInteger(limit) && limit >= 1 && limit <= 100
      ? limit
      : undefined;
  }

  if (key === "rating") {
    if (value === "" || value === null || value === "All") return "";
    const rating = Number(value);
    return Number.isInteger(rating) && rating >= 1 && rating <= 5
      ? rating
      : undefined;
  }

  if (typeof value !== "string") return undefined;
  const text = value.trim();

  if (key === "status") {
    const status = text === "All" ? "" : text;
    return allowedStatuses.includes(status) ? status : undefined;
  }

  if (key === "source") {
    const source = text === "All" ? "" : text;
    return allowedSources.includes(source) ? source : undefined;
  }

  if (key === "sort") {
    return allowedSorts.includes(text) ? text : undefined;
  }

  if (key === "productId" || key === "userId") {
    return !text || /^[0-9a-f]{24}$/i.test(text) ? text : undefined;
  }

  return text.slice(0, 100);
};

const sameQuery = (a, b) =>
  Object.keys(defaultQuery()).every((key) => a[key] === b[key]);

const setQuery = (state, next) => {
  if (sameQuery(state.query, next)) return;
  state.query = next;

  // Cancel the state's interest in an outstanding request for an old query.
  state.list = resource();
};

// ==========================================
// MUTATION LIFECYCLE
// ==========================================

const invalidateAfterWrite = (state) => {
  // Ignore potentially stale list and detail requests issued before the
  // mutation committed. The UI refetches using query + revision.
  state.list = resource();

  if (state.detail.reviewId) {
    state.detail = {
      ...detailResource(),
      reviewId: state.detail.reviewId,
      page: state.detail.page,
      limit: state.detail.limit,
    };
  }

  state.revision += 1;
};

const bindWrite = (builder, thunk, kind) => {
  builder
    .addCase(thunk.pending, (state, action) => {
      state.write = writeResource();
      state.write.kind = kind;
      pending(state.write, action);
    })
    .addCase(thunk.fulfilled, (state, action) => {
      // For example, a response received after admin logout/reset is ignored.
      if (!fulfilled(state.write, action)) return;
      invalidateAfterWrite(state);
    })
    .addCase(thunk.rejected, (state, action) => {
      rejected(state.write, action);
    });
};

// ==========================================
// ADMIN REVIEW SLICE
// ==========================================

const adminReviewSlice = createSlice({
  name: "adminReviews",
  initialState: initialState(),

  reducers: {
    // Supports search, status, review source, star rating, product,
    // customer, page size and sort. Changing a filter resets the page.
    setAdminReviewFilters(state, { payload }) {
      const next = { ...state.query };
      for (const key of filterKeys) {
        if (!Object.hasOwn(payload || {}, key)) continue;
        const value = normalizeFilter(key, payload[key]);
        if (value !== undefined) next[key] = value;
      }

      if (filterKeys.every((key) => state.query[key] === next[key])) return;
      next.page = 1;
      setQuery(state, next);
    },

    setAdminReviewPage(state, { payload }) {
      const page = Number(payload);
      if (!Number.isSafeInteger(page) || page < 1 || page > 10000) return;
      setQuery(state, { ...state.query, page });
    },

    resetAdminReviewFilters(state) {
      setQuery(state, defaultQuery());
    },

    clearAdminReviewDetails(state) {
      state.detail = detailResource();
    },

    clearAdminReviewMutation(state) {
      if (state.write.status === "loading") return;
      state.write = writeResource();
    },

    // Dispatch when logging out or leaving the admin review feature.
    // This also prevents old responses from repopulating the screen.
    clearAdminReviews: () => initialState(),
  },

  extraReducers: (builder) => {
    builder
      .addCase(fetchAdminReviews.pending, (state, action) => {
        pending(state.list, action);
      })
      .addCase(fetchAdminReviews.fulfilled, (state, action) => {
        if (!fulfilled(state.list, action)) return;
        state.dummyEnabled = action.payload?.dummyEnabled === true;
      })
      .addCase(fetchAdminReviews.rejected, (state, action) => {
        const current = state.list.requestId === action.meta.requestId;
        rejected(state.list, action);
        if (current && !action.meta.aborted) state.dummyEnabled = false;
      })

      .addCase(fetchAdminReviewDetails.pending, (state, action) => {
        const { reviewId, page = 1, limit = 20 } = action.meta.arg;

        if (
          state.detail.reviewId !== reviewId ||
          state.detail.page !== page ||
          state.detail.limit !== limit
        ) {
          state.detail = { ...detailResource(), reviewId, page, limit };
        }

        pending(state.detail, action);
      })
      .addCase(fetchAdminReviewDetails.fulfilled, (state, action) => {
        fulfilled(state.detail, action);
      })
      .addCase(fetchAdminReviewDetails.rejected, (state, action) => {
        rejected(state.detail, action);
      });

    bindWrite(builder, createAdminReview, "create");
    bindWrite(builder, createAdminDummyReview, "dummy");
    bindWrite(builder, hideAdminReview, "hide");
  },
});

export const {
  setAdminReviewFilters,
  setAdminReviewPage,
  resetAdminReviewFilters,
  clearAdminReviewDetails,
  clearAdminReviewMutation,
  clearAdminReviews,
} = adminReviewSlice.actions;

// ==========================================
// SELECTORS
// ==========================================

export const selectAdminReviews = selectModule;
export const selectAdminReviewQuery = (state) => selectModule(state).query;
export const selectAdminReviewList = (state) => selectModule(state).list;
export const selectAdminReviewDetails = (state) => selectModule(state).detail;
export const selectAdminReviewMutation = (state) => selectModule(state).write;
export const selectAdminReviewDummyEnabled = (state) =>
  selectModule(state).dummyEnabled;
export const selectAdminReviewRevision = (state) =>
  selectModule(state).revision;

export default adminReviewSlice.reducer;
