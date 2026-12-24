// frontend/src/features/admin/banners/adminBannerSlice.js
import { createAsyncThunk, createSlice, isAnyOf } from "@reduxjs/toolkit";
import {
  getAdminBannersAPI,
  createBannerAPI,
  updateBannerAPI,
  updateBannerStatusAPI,
  deleteBannerAPI,
} from "./adminBannerAPI.js";

// Register the reducer as adminBanner in src/app/store.js.
export const selectAdminBanner = (state) => state.adminBanner;

const initialState = {
  banners: [],
  revision: null,
  isLoading: false,
  isSaving: false,
  requestId: null,
  error: null,
  message: "",
};

const getErrorPayload = (error) => ({
  message: error.message || "Unable to process the banner request.",
  status: error.status ?? null,
  code: error.code ?? null,
  errors: Array.isArray(error.errors) ? error.errors : [],
});

// All five endpoints return a complete list and its current revision.
// Only the most recent request can replace the list.
function makeRequest(name, api, write = true) {
  return createAsyncThunk(
    "adminBanner/" + name,
    async (options = {}, { getState, signal, rejectWithValue }) => {
      try {
        const { revision } = selectAdminBanner(getState());
        const data = await api(
          write
            ? { ...options, revision: options.revision ?? revision, signal }
            : { signal },
        );

        if (
          !Number.isSafeInteger(data?.revision) ||
          data.revision < 0 ||
          !Array.isArray(data.items)
        ) {
          throw new Error("Invalid banner response. Reload the list.");
        }
        return { items: data.items, revision: data.revision };
      } catch (error) {
        return rejectWithValue(getErrorPayload(error));
      }
    },
    {
      condition: (_, { getState }) => {
        const state = selectAdminBanner(getState());
        return !state.isSaving && (!write || !state.isLoading);
      },
    },
  );
}

export const getAllBanners = makeRequest(
  "getAllBanners",
  getAdminBannersAPI,
  false,
);
// createBanner({ fields: { title, description, buttonText, buttonLink, status, image } })
export const createBanner = makeRequest("createBanner", createBannerAPI);
// editBanner({ id, fields, revision }) can use the revision from when the editor opened.
export const editBanner = makeRequest("editBanner", updateBannerAPI);
// updateBannerStatus({ id, status: "Active" }) or "Inactive"
export const updateBannerStatus = makeRequest(
  "updateBannerStatus",
  updateBannerStatusAPI,
);
// deleteBanner({ id })
export const deleteBanner = makeRequest("deleteBanner", deleteBannerAPI);

const requests = [
  getAllBanners,
  createBanner,
  editBanner,
  updateBannerStatus,
  deleteBanner,
];
const messages = {
  [createBanner.fulfilled.type]: "Banner created.",
  [editBanner.fulfilled.type]: "Banner updated.",
  [updateBannerStatus.fulfilled.type]: "Banner status updated.",
  [deleteBanner.fulfilled.type]: "Banner deleted.",
};

function finish(state) {
  state.requestId = null;
  state.isLoading = false;
  state.isSaving = false;
}

const adminBannerSlice = createSlice({
  name: "adminBanner",
  initialState,
  reducers: {
    clearBannerError(state) {
      state.error = null;
    },
    clearBannerMessage(state) {
      state.message = "";
    },
    resetAdminBannerState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase("adminAuth/clearAdminAuthSession", () => initialState)
      .addCase("adminAuth/login/fulfilled", () => initialState)
      .addMatcher(
        isAnyOf(...requests.map((thunk) => thunk.pending)),
        (state, action) => {
          state.requestId = action.meta.requestId;
          state.isLoading = getAllBanners.pending.match(action);
          state.isSaving = !state.isLoading;
          state.error = null;
          state.message = "";
        },
      )
      .addMatcher(
        isAnyOf(...requests.map((thunk) => thunk.fulfilled)),
        (state, action) => {
          if (state.requestId !== action.meta.requestId) return;
          finish(state);
          state.banners = action.payload.items;
          state.revision = action.payload.revision;
          state.message = messages[action.type] || "";
        },
      )
      .addMatcher(
        isAnyOf(...requests.map((thunk) => thunk.rejected)),
        (state, action) => {
          if (state.requestId !== action.meta.requestId) return;
          finish(state);
          if (action.meta.aborted) return;
          state.error = action.payload || getErrorPayload(action.error);
          if ([401, 403].includes(state.error.status)) {
            state.banners = [];
            state.revision = null;
          }
        },
      );
  },
});

export const { clearBannerError, clearBannerMessage, resetAdminBannerState } =
  adminBannerSlice.actions;
export default adminBannerSlice.reducer;
