import {
  createAsyncThunk,
  createSlice,
} from "@reduxjs/toolkit";

import {
  adminLoginAPI,
  getCurrentAdminAPI,
} from "./adminAuthAPI";

// ADMIN LOGIN

export const adminLogin = createAsyncThunk(
  "adminAuth/login",

  async (loginData, { rejectWithValue }) => {
    try {
      const response = await adminLoginAPI(loginData);

      if (!response.success || !response.data) {
        return rejectWithValue(
          response.message || "Admin login failed"
        );
      }

      return response;

    } catch (error) {
      return rejectWithValue(
        error.message || "Admin login failed"
      );
    }
  },

  {
    condition: (_, { getState }) => {
      const auth = getState().adminAuth;

      return (
        !auth.isLoading &&
        !auth.isSessionLoading
      );
    },
  }
);

// GET CURRENT AUTHENTICATED ADMIN

export const getCurrentAdmin = createAsyncThunk(
  "adminAuth/getCurrentAdmin",

  async (_, { rejectWithValue }) => {
    try {
      const response = await getCurrentAdminAPI();

      if (!response.success || !response.data) {
        return rejectWithValue({
          message:
            response.message ||
            "Unable to restore admin session",
        });
      }

      return response;

    } catch (error) {
      return rejectWithValue({
        message:
          error.message ||
          "Unable to restore admin session",

        status: error.status,
        code: error.code,
      });
    }
  },

  {
    condition: (_, { getState }) => {
      const auth = getState().adminAuth;

      return (
        !auth.isSessionLoading &&
        !auth.isLoading
      );
    },
  }
);

// INITIAL STATE

const initialState = {
  admin: null,

  isAuthenticated: false,

  isLoading: false,

  isSessionLoading: false,

  isAuthChecked: false,

  error: null,

  sessionError: null,

  successMessage: null,

  sessionRequestId: null,
};

// ADMIN AUTH SLICE

const adminAuthSlice = createSlice({
  name: "adminAuth",

  initialState,

  reducers: {
    clearAdminAuthError: (state) => {
      state.error = null;
    },

    clearAdminAuthMessage: (state) => {
      state.successMessage = null;
    },

    clearAdminAuthSession: (state) => {
      state.admin = null;
      state.isAuthenticated = false;
      state.isLoading = false;
      state.isSessionLoading = false;
      state.isAuthChecked = true;
      state.error = null;
      state.sessionError = null;
      state.successMessage = null;
      state.sessionRequestId = null;
    },
  },

  extraReducers: (builder) => {
    builder

      // ==============================
      // ADMIN LOGIN
      // ==============================

      .addCase(adminLogin.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.sessionError = null;
        state.successMessage = null;
        state.sessionRequestId = null;
      })

      .addCase(
        adminLogin.fulfilled,
        (state, action) => {
          state.isLoading = false;

          state.admin = action.payload.data;

          state.isAuthenticated = true;

          state.isAuthChecked = true;

          state.error = null;

          state.sessionError = null;

          state.successMessage =
            action.payload.message;
        }
      )

      .addCase(
        adminLogin.rejected,
        (state, action) => {
          state.isLoading = false;

          state.admin = null;

          state.isAuthenticated = false;

          state.isAuthChecked = true;

          state.error =
            action.payload || "Admin login failed";
        }
      )

      // ==============================
      // RESTORE ADMIN SESSION
      // ==============================

      .addCase(
        getCurrentAdmin.pending,
        (state, action) => {
          state.isSessionLoading = true;

          state.sessionError = null;

          state.sessionRequestId =
            action.meta.requestId;
        }
      )

      .addCase(
        getCurrentAdmin.fulfilled,
        (state, action) => {
          if (
            state.sessionRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.admin = action.payload.data;

          state.isAuthenticated = true;

          state.isSessionLoading = false;

          state.isAuthChecked = true;

          state.sessionError = null;

          state.sessionRequestId = null;
        }
      )

      .addCase(
        getCurrentAdmin.rejected,
        (state, action) => {
          if (
            state.sessionRequestId !==
            action.meta.requestId
          ) {
            return;
          }

          state.isSessionLoading = false;

          state.isAuthChecked = true;

          state.sessionRequestId = null;

          const status = action.payload?.status;

          // INVALID OR EXPIRED SESSION

          if (status === 401 || status === 403) {
            state.admin = null;

            state.isAuthenticated = false;

            state.sessionError = null;

            return;
          }

          // NETWORK OR SERVER ERROR

          state.sessionError =
            action.payload?.message ||
            "Unable to verify admin session";
        }
      );
  },
});

// EXPORT ACTIONS

export const {
  clearAdminAuthError,
  clearAdminAuthMessage,
  clearAdminAuthSession,
} = adminAuthSlice.actions;

export default adminAuthSlice.reducer;