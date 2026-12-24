// frontend/src/features/banners/bannerSlice.js
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { getActiveBannersAPI } from "./bannerAPI.js";

// Register this reducer under "banners" in src/app/store.js.
const initialState = {
  items: [],
  status: "idle",
  error: null,
  requestId: null,
};

export const fetchActiveBanners = createAsyncThunk(
  "banners/fetchActive",
  async (_, { signal, rejectWithValue }) => {
    try {
      const { items } = await getActiveBannersAPI({ signal });
      return items;
    } catch (error) {
      if (signal.aborted) throw error;
      return rejectWithValue({
        message: error.message || "Unable to load homepage banners.",
        status: error.status ?? null,
        code: error.code ?? null,
      });
    }
  },
);

const bannerSlice = createSlice({
  name: "banners",
  initialState,
  reducers: {
    resetBanners: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchActiveBanners.pending, (state, action) => {
        // Keep visible slides on screen while fetching the latest list.
        state.requestId = action.meta.requestId;
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchActiveBanners.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.requestId = null;
        state.status = "succeeded";
        state.items = action.payload;
      })
      .addCase(fetchActiveBanners.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.requestId = null;
        if (action.meta.aborted) {
          state.status = state.items.length ? "succeeded" : "idle";
          return;
        }
        state.status = "failed";
        state.error = action.payload || {
          message: action.error.message || "Unable to load homepage banners.",
          status: null,
          code: null,
        };
      });
  },
});

export const { resetBanners } = bannerSlice.actions;
export const selectBannerState = (state) => state.banners;
export const selectActiveBanners = (state) => state.banners.items;
export default bannerSlice.reducer;
