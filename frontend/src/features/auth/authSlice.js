import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import { registerUserAPI, loginUserAPI, getCurrentUserAPI } from "./authAPI";



const getErrorMessage = (error) => {
  return (
    error.response?.data?.message ||
    error.message ||
    "Something went wrong"
  );
};

export const registerUser = createAsyncThunk(
  "auth/registerUser",
  async (userData, thunkAPI) => {
    try {
      return await registerUserAPI(userData);
    } catch (error) {
      return thunkAPI.rejectWithValue(
        getErrorMessage(error)
      );
    }
  }
);

export const loginUser = createAsyncThunk(
  "auth/loginUser",
  async (credentials, thunkAPI) => {
    try {
      return await loginUserAPI(credentials);
    } catch (error) {
      return thunkAPI.rejectWithValue(
        getErrorMessage(error)
      );
    }
  }
);

export const getCurrentUser = createAsyncThunk(
  "auth/getCurrentUser",
  async (_, thunkAPI) => {
    try {
      return await getCurrentUserAPI();
    } catch (error) {
      return thunkAPI.rejectWithValue(
        error.message
      );
    }
  }
);



const initialState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
  isAuthChecked: false,
  error: null,
  successMessage: null,
};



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
  },

  extraReducers: (builder) => {
    // Register
    builder
      .addCase(registerUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.successMessage = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {

        state.isLoading = false;
        state.user = action.payload.user ?? null;
        state.isAuthenticated = Boolean(action.payload.user);
        state.successMessage = action.payload.message || "Registration successful";

      })
      .addCase(registerUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || "Registration failed";
      });

      // Login
      builder
      .addCase(loginUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.successMessage = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.successMessage = action.payload.message || "Login successful";
        console.log("Login successful:", action.payload);
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.isLoading = false;
        state.user = null;
        state.isAuthenticated = false;
        state.error =
          action.payload || "Login failed";
      })

      // Check existing session
      .addCase(
        getCurrentUser.pending,
        (state) => {
          state.isLoading = true;
          state.isAuthChecked = false;
        }
      )

      .addCase(
        getCurrentUser.fulfilled,
        (state, action) => {
          state.isLoading = false;
          state.isAuthChecked = true;
          state.isAuthenticated = true;
          state.user = action.payload.user;
          state.error = null;
        }
      )
      .addCase(
        getCurrentUser.rejected,
        (state, action) => {
          state.isLoading = false;

          // This must be true even when no cookie exists
          state.isAuthChecked = true;

          state.isAuthenticated = false;
          state.user = null;

          // Do not show an error merely because
          // the visitor is not logged in.
          state.error = null;

          console.log(
            "Session check:",
            action.payload
          );
        }
      );

  },  

});

export const { clearAuthError, clearAuthMessage } = authSlice.actions;

export default authSlice.reducer;