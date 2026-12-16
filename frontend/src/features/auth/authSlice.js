import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import {
  registerUserAPI,
  loginUserAPI,
  getCurrentUserAPI,
  logoutUserAPI,
} from "./authAPI";

// =============================================
// ERROR HANDLER
// =============================================

const getErrorMessage = (error) => {
  return (
    error.response?.data?.message || error.message || "Something went wrong"
  );
};

// =============================================
// REGISTER USER
// =============================================

export const registerUser = createAsyncThunk(
  "auth/registerUser",

  async (userData, thunkAPI) => {
    try {
      return await registerUserAPI(userData);
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },
);

// =============================================
// LOGIN USER
// =============================================

export const loginUser = createAsyncThunk(
  "auth/loginUser",

  async (credentials, thunkAPI) => {
    try {
      // Authenticate and receive cookies.

      const loginResponse = await loginUserAPI(credentials);

      // Fetch authenticated user details.

      const userResponse = await getCurrentUserAPI();

      if (!userResponse?.user) {
        return thunkAPI.rejectWithValue(
          "Unable to fetch authenticated user details",
        );
      }

      return {
        success: true,
        message: loginResponse.message || "Login successful",

        user: userResponse.user,
      };
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },
);

// =============================================
// GET CURRENT USER
// =============================================

export const getCurrentUser = createAsyncThunk(
  "auth/getCurrentUser",

  async (_, thunkAPI) => {
    try {
      const response = await getCurrentUserAPI();

      if (!response?.user) {
        return thunkAPI.rejectWithValue({
          message: "Unable to fetch user details",
          status: null,
          code: null,
        });
      }

      return response;

    } catch (error) {
      return thunkAPI.rejectWithValue({
        message: getErrorMessage(error),
        status: error.status ?? null,
        code: error.code ?? null,
      });
    }
  },

  {
    condition: (_, { getState }) => {
      const auth = getState().auth;

      return (
        !auth.isSessionLoading &&
        !auth.isLoading &&
        !auth.isLoggingOut
      );
    },
  },
);

// =============================================
// LOGOUT USER
// =============================================

export const logoutUser = createAsyncThunk(
  "auth/logoutUser",

  async (_, thunkAPI) => {
    try {
      return await logoutUserAPI();
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },

  {
    condition: (_, { getState }) => {
      const auth = getState().auth;

      return !auth.isLoggingOut && !auth.isLoading && !auth.isSessionLoading;
    },
  },
);

// =============================================
// INITIAL STATE
// =============================================

const initialState = {
  user: null,
  isAuthenticated: false,

  isLoading: false,
  isSessionLoading: false,
  isLoggingOut: false,
  isAuthChecked: false,

  error: null,
  sessionError: null,
  successMessage: null,

  sessionRequestId: null,
};

// =============================================
// AUTH SLICE
// =============================================

export const authSlice = createSlice({
  name: "auth",

  initialState,

  reducers: {
    clearAuthError: (state) => {
      state.error = null;
    },

    clearAuthMessage: (state) => {
      state.successMessage = null;
    },

    clearAuthSession: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.isAuthChecked = true;
      state.isLoading = false;
      state.isSessionLoading = false;
      state.sessionRequestId = null;
      state.isLoggingOut = false;
      state.error = null;
      state.sessionError = null;
      state.successMessage = null;
    },
  },

  extraReducers: (builder) => {
    builder

      // =======================================
      // REGISTER USER
      // =======================================

      .addCase(registerUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.successMessage = null;
      })

      .addCase(registerUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.error = null;

        state.successMessage =
          action.payload.message || "Registration successful";
      })

      .addCase(registerUser.rejected, (state, action) => {
        state.isLoading = false;
        state.successMessage = null;

        state.error = action.payload || "Registration failed";
      })

      // =======================================
      // LOGIN USER
      // =======================================

      .addCase(loginUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.sessionError = null;
        state.successMessage = null;

        // Ignore stale session-check responses.

        state.sessionRequestId = null;
        state.isSessionLoading = false;
      })

      .addCase(loginUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isAuthenticated = true;
        state.isAuthChecked = true;

        state.user = action.payload.user;
        state.error = null;

        state.successMessage = action.payload.message || "Login successful";
      })

      .addCase(loginUser.rejected, (state, action) => {
        state.isLoading = false;
        state.isAuthChecked = true;
        state.isAuthenticated = false;
        state.user = null;
        state.successMessage = null;

        state.error = action.payload || "Login failed";
      })

      // =======================================
      // CHECK EXISTING SESSION
      // =======================================

      .addCase(getCurrentUser.pending, (state, action) => {
        state.isSessionLoading = true;
        state.sessionError = null;

        state.sessionRequestId = action.meta.requestId;
      })

      .addCase(getCurrentUser.fulfilled, (state, action) => {
        if (state.sessionRequestId !== action.meta.requestId) {
          return;
        }

        state.isSessionLoading = false;
        state.isAuthChecked = true;
        state.isAuthenticated = true;

        state.user = action.payload.user;
        state.sessionError = null;
        state.sessionRequestId = null;
      })

      .addCase(getCurrentUser.rejected, (state, action) => {
        if (state.sessionRequestId !== action.meta.requestId) {
          return;
        }

        state.isSessionLoading = false;
        state.isAuthChecked = true;
        state.sessionRequestId = null;

        const status = action.payload?.status;

        if (status === 401 || status === 403) {
          // Invalid, expired or inactive session.

          state.user = null;
          state.isAuthenticated = false;
          state.sessionError = null;
        } else {
          // Temporary network or server failure.
          // Preserve existing authenticated state.

          state.sessionError =
            action.payload?.message || "Unable to check your session";
        }
      })

      // =======================================
      // LOGOUT USER
      // =======================================

      .addCase(logoutUser.pending, (state) => {
        state.isLoggingOut = true;
        state.error = null;
        state.successMessage = null;

        // Ignore any stale session-check response.
        state.sessionRequestId = null;
        state.isSessionLoading = false;
      })

      .addCase(logoutUser.fulfilled, (state, action) => {
        state.user = null;
        state.isAuthenticated = false;
        state.isAuthChecked = true;

        state.isLoading = false;
        state.isLoggingOut = false;
        state.isSessionLoading = false;

        state.sessionRequestId = null;

        state.error = null;
        state.sessionError = null;

        state.successMessage = action.payload.message || "Logout successful";
      })

      .addCase(logoutUser.rejected, (state, action) => {
        state.isLoggingOut = false;
        state.successMessage = null;

        state.error = action.payload || "Logout failed. Please try again.";
      });
  },
});

// =============================================
// EXPORT ACTIONS AND REDUCER
// =============================================

export const { clearAuthError, clearAuthMessage, clearAuthSession } = authSlice.actions;

export default authSlice.reducer;
