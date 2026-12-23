import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  getReviewEligibilityAPI,
  getMyProductReviewAPI,
  submitCustomerReviewAPI,
} from "./customerReviewAPI";

// ==========================================
// STATE AND HELPERS
// ==========================================

const initialState = () => ({
  context: null,
  eligibility: null,
  myReview: null,
  ratingSummary: null,
  loadStatus: "idle",
  submitStatus: "idle",
  loadError: null,
  submitError: null,
  loadRequestId: null,
  submitRequestId: null,
});

const contextOf = ({ customerId, productId, variantId }) => ({
  customerId: String(customerId),
  productId: String(productId),
  variantId: variantId ? String(variantId) : null,
});

const sameProduct = (a, b) =>
  Boolean(
    a && b && a.customerId === b.customerId && a.productId === b.productId,
  );

const sameContext = (a, b) => sameProduct(a, b) && a.variantId === b.variantId;

const validContext = (arg) =>
  Boolean(
    arg?.customerId &&
    typeof arg.productId === "string" &&
    /^[a-f0-9]{24}$/i.test(arg.productId),
  );

const errorPayload = (error) => ({
  message: error?.message || "Unable to process review",
  status: error?.status || null,
  code: error?.code || null,
});

const selectModule = (state) => state.customerReviews;

// ==========================================
// LOAD CUSTOMER REVIEW AND ELIGIBILITY
// ==========================================

// customerId is only for separating Redux state between accounts.
// The backend determines the identity from the authenticated token.
export const loadCustomerReview = createAsyncThunk(
  "customerReviews/load",
  async (arg, { signal, rejectWithValue }) => {
    try {
      const { productId, variantId } = contextOf(arg);

      const [eligibility, mine] = await Promise.all([
        getReviewEligibilityAPI(productId, variantId, signal),
        getMyProductReviewAPI(productId, signal),
      ]);

      return {
        eligibility,
        myReview: mine?.review || null,
      };
    } catch (error) {
      return rejectWithValue(errorPayload(error));
    }
  },
  {
    condition: (arg) => validContext(arg),
  },
);

// ==========================================
// SUBMIT PRODUCT REVIEW
// ==========================================

// Keep selected File objects in the React form, not Redux state.
// RTK excludes the thunk's meta.arg from serializability checks by default.
export const submitCustomerReview = createAsyncThunk(
  "customerReviews/submit",
  async (arg, { rejectWithValue }) => {
    try {
      const { productId, variantId } = contextOf(arg);
      const fields = arg.fields || {};
      const files = arg.files || [];

      if (
        !Number.isInteger(fields.reviewRating) ||
        fields.reviewRating < 1 ||
        fields.reviewRating > 5
      ) {
        throw new Error("Please select a rating from 1 to 5");
      }

      if (!Array.isArray(files) || files.length > 5) {
        throw new Error("You can upload a maximum of 5 photos");
      }

      if (
        typeof (fields.reviewTitle ?? "") !== "string" ||
        (fields.reviewTitle ?? "").trim().length > 150
      ) {
        throw new Error("Review title cannot exceed 150 characters");
      }

      if (
        typeof (fields.reviewComment ?? "") !== "string" ||
        (fields.reviewComment ?? "").trim().length > 2000
      ) {
        throw new Error("Review comment cannot exceed 2000 characters");
      }

      return await submitCustomerReviewAPI(
        productId,
        {
          variantId,
          reviewRating: fields.reviewRating,
          reviewTitle: (fields.reviewTitle || "").trim(),
          reviewComment: (fields.reviewComment || "").trim(),
        },
        files,
      );
    } catch (error) {
      return rejectWithValue(errorPayload(error));
    }
  },
  {
    condition: (arg, { getState }) => {
      if (!validContext(arg)) return false;
      const state = selectModule(getState());

      return Boolean(
        sameContext(state.context, contextOf(arg)) &&
        state.loadStatus === "succeeded" &&
        state.eligibility?.canReview === true &&
        !state.myReview &&
        state.submitStatus !== "loading",
      );
    },
  },
);

// ==========================================
// CUSTOMER REVIEW SLICE
// ==========================================

const customerReviewSlice = createSlice({
  name: "customerReviews",
  initialState: initialState(),

  reducers: {
    // Call when logging out or leaving the product review screen.
    clearCustomerReview: () => initialState(),

    clearCustomerReviewMessages: (state) => {
      state.submitError = null;
      state.loadError = null;
    },
  },

  extraReducers: (builder) => {
    builder

      // LOAD REVIEW
      .addCase(loadCustomerReview.pending, (state, action) => {
        const context = contextOf(action.meta.arg);

        // Never retain another account's/product's private review.
        if (!sameProduct(state.context, context)) {
          Object.assign(state, initialState());
        }

        state.context = context;
        state.loadRequestId = action.meta.requestId;
        state.loadStatus = "loading";
        state.loadError = null;
        state.eligibility = null;
      })

      .addCase(loadCustomerReview.fulfilled, (state, action) => {
        if (state.loadRequestId !== action.meta.requestId) return;

        state.loadStatus = "succeeded";
        state.loadRequestId = null;
        state.eligibility = action.payload.eligibility;
        state.myReview = action.payload.myReview;

        // Existing review always prevents a second review.
        if (state.myReview) {
          state.eligibility = {
            ...state.eligibility,
            canReview: false,
            reason: "ALREADY_REVIEWED",
            message: "You have already reviewed this product",
            reviewStatus: state.myReview.reviewStatus,
          };
        }
      })

      .addCase(loadCustomerReview.rejected, (state, action) => {
        if (state.loadRequestId !== action.meta.requestId) return;

        state.loadRequestId = null;
        state.loadStatus = action.meta.aborted ? "idle" : "failed";
        state.loadError = action.meta.aborted
          ? null
          : action.payload || errorPayload(action.error);
      })

      // SUBMIT REVIEW
      .addCase(submitCustomerReview.pending, (state, action) => {
        state.submitStatus = "loading";
        state.submitError = null;
        state.submitRequestId = action.meta.requestId;
      })

      .addCase(submitCustomerReview.fulfilled, (state, action) => {
        if (state.submitRequestId !== action.meta.requestId) return;

        state.submitRequestId = null;
        state.submitStatus = "succeeded";
        state.myReview = action.payload.review;
        state.ratingSummary = action.payload.ratingSummary;

        // Invalidate any eligibility read still in flight so that a
        // stale response cannot enable a second review.
        state.loadRequestId = null;
        state.loadStatus = "succeeded";
        state.loadError = null;
        state.eligibility = {
          canReview: false,
          reason: "ALREADY_REVIEWED",
          message: "Your review has been submitted",
          reviewId: action.payload.review?._id || null,
          reviewStatus: action.payload.review?.reviewStatus || null,
        };
      })

      .addCase(submitCustomerReview.rejected, (state, action) => {
        if (state.submitRequestId !== action.meta.requestId) return;

        state.submitRequestId = null;
        state.submitStatus = action.meta.aborted ? "idle" : "failed";
        state.submitError = action.meta.aborted
          ? null
          : action.payload || errorPayload(action.error);

        // A write may have been rejected because ownership or
        // review eligibility changed. Recheck before another attempt.
        if ([401, 403, 409].includes(state.submitError?.status)) {
          state.eligibility = null;
          state.loadRequestId = null;
          state.loadStatus = "idle";
        }
      });
  },
});

export const { clearCustomerReview, clearCustomerReviewMessages } =
  customerReviewSlice.actions;

export const selectCustomerReview = selectModule;

export default customerReviewSlice.reducer;
