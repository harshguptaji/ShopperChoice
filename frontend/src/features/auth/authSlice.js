import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import {
  registerUserAPI,
  loginUserAPI,
  getCurrentUserAPI,
  logoutUserAPI,
  editUserDetailsAPI,
  changePasswordAPI,
  sendEmailChangeOTPAPI,
  verifyEmailChangeOTPAPI,
  sendMobileChangeOTPAPI,
  verifyMobileChangeOTPAPI,
  sendEmailOTPAPI,
  verifyEmailOTPAPI,
  sendMobileOTPAPI,
  verifyMobileOTPAPI,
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

const isContactChangeBusy = (auth) =>
  Boolean(
    auth.isSendingEmailChangeOTP ||
    auth.isVerifyingEmailChangeOTP ||
    auth.isSendingMobileChangeOTP ||
    auth.isVerifyingMobileChangeOTP,
  );

const isVerificationBusy = (auth) =>
  Boolean(
    auth.isSendingEmailOTP ||
    auth.isVerifyingEmailOTP ||
    auth.isSendingMobileOTP ||
    auth.isVerifyingMobileOTP,
  );

const canChangeContact = (_, { getState }) => {
  const auth = getState().auth;
  return (
    auth.isAuthenticated &&
    !auth.isLoading &&
    !auth.isSessionLoading &&
    !auth.isLoggingOut &&
    !auth.isUpdatingProfile &&
    !auth.isChangingPassword &&
    !isContactChangeBusy(auth) &&
    !isVerificationBusy(auth)
  );
};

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
        !auth.isLoggingOut &&
        !auth.isUpdatingProfile &&
        !auth.isChangingPassword &&
        !isContactChangeBusy(auth) &&
        !isVerificationBusy(auth)
      );
    },
  },
);

// =============================================
// EDIT LOGGED-IN USER DETAILS
// =============================================

export const editUserDetails = createAsyncThunk(
  "auth/editUserDetails",

  async (userData, thunkAPI) => {
    try {
      const response = await editUserDetailsAPI(userData);

      if (!response.success || !response.user) {
        return thunkAPI.rejectWithValue(
          response.message || "Unable to update user details",
        );
      }

      return response;
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },

  {
    condition: (_, { getState }) => {
      const auth = getState().auth;

      return (
        auth.isAuthenticated &&
        !auth.isLoading &&
        !auth.isLoggingOut &&
        !auth.isSessionLoading &&
        !auth.isUpdatingProfile &&
        !auth.isChangingPassword &&
        !isContactChangeBusy(auth) &&
        !isVerificationBusy(auth)
      );
    },
  },
);

// =============================================
// CHANGE LOGGED-IN USER PASSWORD
// =============================================

export const changePassword = createAsyncThunk(
  "auth/changePassword",

  async (passwordData, thunkAPI) => {
    try {
      const response = await changePasswordAPI(passwordData);

      if (!response.success) {
        return thunkAPI.rejectWithValue(
          response.message || "Unable to change password",
        );
      }

      return response;
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },

  {
    condition: (_, { getState }) => {
      const auth = getState().auth;

      return (
        auth.isAuthenticated &&
        !auth.isLoading &&
        !auth.isLoggingOut &&
        !auth.isSessionLoading &&
        !auth.isUpdatingProfile &&
        !auth.isChangingPassword &&
        !isContactChangeBusy(auth) &&
        !isVerificationBusy(auth)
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

      return (
        !auth.isLoggingOut &&
        !auth.isLoading &&
        !auth.isSessionLoading &&
        !auth.isUpdatingProfile &&
        !auth.isChangingPassword &&
        !isContactChangeBusy(auth) &&
        !isVerificationBusy(auth)
      );
    },
  },
);

// =============================================
// INITIAL STATE
// =============================================

export const sendEmailChangeOTP = createAsyncThunk(
  "auth/sendEmailChangeOTP",
  async (userData, thunkAPI) => {
    try {
      const response = await sendEmailChangeOTPAPI(userData);
      if (!response?.success)
        return thunkAPI.rejectWithValue(
          response?.message || "Contact change request failed",
        );
      return response;
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },
  { condition: canChangeContact },
);

export const verifyEmailChangeOTP = createAsyncThunk(
  "auth/verifyEmailChangeOTP",
  async (userData, thunkAPI) => {
    try {
      const response = await verifyEmailChangeOTPAPI(userData);
      if (!response?.success)
        return thunkAPI.rejectWithValue(
          response?.message || "Contact change request failed",
        );
      return response;
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },
  { condition: canChangeContact },
);

export const sendMobileChangeOTP = createAsyncThunk(
  "auth/sendMobileChangeOTP",
  async (userData, thunkAPI) => {
    try {
      const response = await sendMobileChangeOTPAPI(userData);
      if (!response?.success)
        return thunkAPI.rejectWithValue(
          response?.message || "Contact change request failed",
        );
      return response;
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },
  { condition: canChangeContact },
);

export const verifyMobileChangeOTP = createAsyncThunk(
  "auth/verifyMobileChangeOTP",
  async (userData, thunkAPI) => {
    try {
      const response = await verifyMobileChangeOTPAPI(userData);
      if (!response?.success)
        return thunkAPI.rejectWithValue(
          response?.message || "Contact change request failed",
        );
      return response;
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },
  { condition: canChangeContact },
);

export const sendEmailOTP = createAsyncThunk(
  "auth/sendEmailOTP",
  async (_, thunkAPI) => {
    try {
      const response = await sendEmailOTPAPI();
      if (!response?.success) {
        return thunkAPI.rejectWithValue(
          response?.message || "Email verification request failed",
        );
      }
      return { ...response, sentAt: Date.now() };
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },
  {
    condition: (arg, ctx) =>
      canChangeContact(arg, ctx) &&
      !ctx.getState().auth.user?.userEmailVerified,
  },
);

export const verifyEmailOTP = createAsyncThunk(
  "auth/verifyEmailOTP",
  async (otpData, thunkAPI) => {
    try {
      const response = await verifyEmailOTPAPI(otpData);
      if (!response?.success || response.userEmailVerified !== true) {
        return thunkAPI.rejectWithValue(
          response?.message || "Email verification request failed",
        );
      }
      return { ...response, sentAt: Date.now() };
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },
  {
    condition: (arg, ctx) =>
      canChangeContact(arg, ctx) &&
      !ctx.getState().auth.user?.userEmailVerified,
  },
);

export const sendMobileOTP = createAsyncThunk(
  "auth/sendMobileOTP",
  async (_, thunkAPI) => {
    try {
      const response = await sendMobileOTPAPI();
      if (!response?.success) {
        return thunkAPI.rejectWithValue(
          response?.message || "Mobile verification request failed",
        );
      }
      return { ...response, sentAt: Date.now() };
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },
  {
    condition: (arg, ctx) =>
      canChangeContact(arg, ctx) &&
      !ctx.getState().auth.user?.userMobileVerified,
  },
);

export const verifyMobileOTP = createAsyncThunk(
  "auth/verifyMobileOTP",
  async (otpData, thunkAPI) => {
    try {
      const response = await verifyMobileOTPAPI(otpData);
      if (!response?.success || response.userMobileVerified !== true) {
        return thunkAPI.rejectWithValue(
          response?.message || "Mobile verification request failed",
        );
      }
      return { ...response, sentAt: Date.now() };
    } catch (error) {
      return thunkAPI.rejectWithValue(getErrorMessage(error));
    }
  },
  {
    condition: (arg, ctx) =>
      canChangeContact(arg, ctx) &&
      !ctx.getState().auth.user?.userMobileVerified,
  },
);

const initialState = {
  isSendingEmailOTP: false,
  isVerifyingEmailOTP: false,
  emailOTPData: null,
  isSendingMobileOTP: false,
  isVerifyingMobileOTP: false,
  mobileOTPData: null,
  verificationError: null,
  verificationMessage: null,
  verificationRequestId: null,

  isSendingEmailChangeOTP: false,
  isVerifyingEmailChangeOTP: false,
  isSendingMobileChangeOTP: false,
  isVerifyingMobileChangeOTP: false,
  emailChangeOTPData: null,
  mobileChangeOTPData: null,

  user: null,
  isAuthenticated: false,

  isLoading: false,
  isSessionLoading: false,
  isLoggingOut: false,
  isUpdatingProfile: false,
  isChangingPassword: false,
  isAuthChecked: false,

  error: null,
  sessionError: null,
  successMessage: null,

  sessionRequestId: null,
  contactRequestId: null,
};

// =============================================
// AUTH SLICE
// =============================================

const resetVerificationState = (state) => {
  state.isSendingEmailOTP = false;
  state.isVerifyingEmailOTP = false;
  state.emailOTPData = null;
  state.isSendingMobileOTP = false;
  state.isVerifyingMobileOTP = false;
  state.mobileOTPData = null;
  state.verificationError = null;
  state.verificationMessage = null;
  state.verificationRequestId = null;
};

const resetContactChangeState = (state) => {
  state.isSendingEmailChangeOTP = false;
  state.isVerifyingEmailChangeOTP = false;
  state.isSendingMobileChangeOTP = false;
  state.isVerifyingMobileChangeOTP = false;
  state.emailChangeOTPData = null;
  state.mobileChangeOTPData = null;
  state.contactRequestId = null;
};

const resetSessionAfterContactChange = (state, message) => {
  Object.assign(state, initialState, {
    isAuthChecked: true,
    successMessage: message,
  });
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

    clearContactChangeState: (state) => {
      if (isContactChangeBusy(state)) return;
      resetContactChangeState(state);
      state.error = null;
      state.successMessage = null;
    },

    clearVerificationState: (state) => {
      if (!isVerificationBusy(state)) resetVerificationState(state);
    },

    clearAuthSession: (state) => {
      resetVerificationState(state);
      resetContactChangeState(state);
      state.user = null;
      state.isAuthenticated = false;
      state.isAuthChecked = true;
      state.isLoading = false;
      state.isSessionLoading = false;
      state.sessionRequestId = null;
      state.isLoggingOut = false;
      state.isUpdatingProfile = false;
      state.isChangingPassword = false;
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
        resetVerificationState(state);
        state.isLoading = true;
        state.error = null;
        state.sessionError = null;
        state.successMessage = null;

        // Ignore stale session-check responses.

        state.sessionRequestId = null;
        state.isSessionLoading = false;
      })

      .addCase(loginUser.fulfilled, (state, action) => {
        resetVerificationState(state);
        resetContactChangeState(state);
        state.isLoading = false;
        state.isAuthenticated = true;
        state.isAuthChecked = true;

        state.user = action.payload.user;
        state.error = null;

        state.successMessage = action.payload.message || "Login successful";
      })

      .addCase(loginUser.rejected, (state, action) => {
        resetVerificationState(state);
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
          resetVerificationState(state);
          resetContactChangeState(state);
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
        resetVerificationState(state);
        resetContactChangeState(state);
        state.user = null;
        state.isAuthenticated = false;
        state.isAuthChecked = true;

        state.isLoading = false;
        state.isLoggingOut = false;
        state.isUpdatingProfile = false;
        state.isChangingPassword = false;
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
      })

      // =============================================
      // EDIT USER DETAILS
      // =============================================

      .addCase(editUserDetails.pending, (state) => {
        state.isUpdatingProfile = true;
        state.error = null;
        state.successMessage = null;
      })

      .addCase(editUserDetails.fulfilled, (state, action) => {
        state.isUpdatingProfile = false;

        if (state.isAuthenticated && state.user) {
          state.user = {
            ...state.user,
            ...action.payload.user,
          };
        }

        state.error = null;

        state.successMessage =
          action.payload.message || "User details updated successfully";
      })

      .addCase(editUserDetails.rejected, (state, action) => {
        state.isUpdatingProfile = false;
        state.successMessage = null;

        state.error = action.payload || "Unable to update user details";
      })

      // =============================================
      // CHANGE PASSWORD
      // =============================================

      .addCase(changePassword.pending, (state) => {
        state.isChangingPassword = true;
        state.error = null;
        state.successMessage = null;
      })

      .addCase(changePassword.fulfilled, (state, action) => {
        resetVerificationState(state);
        resetContactChangeState(state);
        // Clear authenticated user
        state.user = null;
        state.isAuthenticated = false;
        state.isAuthChecked = true;

        // Reset loading states
        state.isLoading = false;
        state.isSessionLoading = false;
        state.isLoggingOut = false;
        state.isUpdatingProfile = false;
        state.isChangingPassword = false;

        // Invalidate pending session requests
        state.sessionRequestId = null;

        // Clear errors
        state.error = null;
        state.sessionError = null;

        state.successMessage =
          action.payload.message ||
          "Password changed successfully. Please login again";
      })

      .addCase(changePassword.rejected, (state, action) => {
        state.isChangingPassword = false;
        state.successMessage = null;

        state.error = action.payload || "Unable to change password";
      })

      .addCase(sendEmailChangeOTP.pending, (state, action) => {
        state.isSendingEmailChangeOTP = true;
        state.contactRequestId = action.meta.requestId;
        state.error = null;
        state.successMessage = null;
      })
      .addCase(sendEmailChangeOTP.fulfilled, (state, action) => {
        if (state.contactRequestId !== action.meta.requestId) return;
        state.isSendingEmailChangeOTP = false;
        state.contactRequestId = null;
        state.emailChangeOTPData = action.payload.data;
        state.error = null;
        state.successMessage =
          action.payload.message || "OTP sent successfully";
      })
      .addCase(sendEmailChangeOTP.rejected, (state, action) => {
        if (state.contactRequestId !== action.meta.requestId) return;
        state.isSendingEmailChangeOTP = false;
        state.contactRequestId = null;
        state.successMessage = null;
        state.error = action.payload || "Contact change request failed";
      })

      .addCase(verifyEmailChangeOTP.pending, (state, action) => {
        state.isVerifyingEmailChangeOTP = true;
        state.contactRequestId = action.meta.requestId;
        state.error = null;
        state.successMessage = null;
      })
      .addCase(verifyEmailChangeOTP.fulfilled, (state, action) => {
        if (state.contactRequestId !== action.meta.requestId) return;
        resetSessionAfterContactChange(
          state,
          action.payload.message ||
            "Contact changed successfully. Please login again",
        );
      })
      .addCase(verifyEmailChangeOTP.rejected, (state, action) => {
        if (state.contactRequestId !== action.meta.requestId) return;
        state.isVerifyingEmailChangeOTP = false;
        state.contactRequestId = null;
        state.successMessage = null;
        state.error = action.payload || "Contact change request failed";
      })

      .addCase(sendMobileChangeOTP.pending, (state, action) => {
        state.isSendingMobileChangeOTP = true;
        state.contactRequestId = action.meta.requestId;
        state.error = null;
        state.successMessage = null;
      })
      .addCase(sendMobileChangeOTP.fulfilled, (state, action) => {
        if (state.contactRequestId !== action.meta.requestId) return;
        state.isSendingMobileChangeOTP = false;
        state.contactRequestId = null;
        state.mobileChangeOTPData = action.payload.data;
        state.error = null;
        state.successMessage =
          action.payload.message || "OTP sent successfully";
      })
      .addCase(sendMobileChangeOTP.rejected, (state, action) => {
        if (state.contactRequestId !== action.meta.requestId) return;
        state.isSendingMobileChangeOTP = false;
        state.contactRequestId = null;
        state.successMessage = null;
        state.error = action.payload || "Contact change request failed";
      })

      .addCase(verifyMobileChangeOTP.pending, (state, action) => {
        state.isVerifyingMobileChangeOTP = true;
        state.contactRequestId = action.meta.requestId;
        state.error = null;
        state.successMessage = null;
      })
      .addCase(verifyMobileChangeOTP.fulfilled, (state, action) => {
        if (state.contactRequestId !== action.meta.requestId) return;
        resetSessionAfterContactChange(
          state,
          action.payload.message ||
            "Contact changed successfully. Please login again",
        );
      })
      .addCase(verifyMobileChangeOTP.rejected, (state, action) => {
        if (state.contactRequestId !== action.meta.requestId) return;
        state.isVerifyingMobileChangeOTP = false;
        state.contactRequestId = null;
        state.successMessage = null;
        state.error = action.payload || "Contact change request failed";
      })

      .addCase(sendEmailOTP.pending, (state, action) => {
        state.isSendingEmailOTP = true;
        state.verificationRequestId = action.meta.requestId;
        state.verificationError = null;
        state.verificationMessage = null;
      })
      .addCase(sendEmailOTP.fulfilled, (state, action) => {
        if (state.verificationRequestId !== action.meta.requestId) return;
        state.isSendingEmailOTP = false;
        state.verificationRequestId = null;
        state.emailOTPData = {
          expiresIn: action.payload.expiresIn ?? null,
          resendAfter: action.payload.resendAfter ?? 60,
          sentAt: action.payload.sentAt,
        };
        state.verificationError = null;
        state.verificationMessage =
          action.payload.message || "Email OTP sent successfully";
      })
      .addCase(sendEmailOTP.rejected, (state, action) => {
        if (state.verificationRequestId !== action.meta.requestId) return;
        state.isSendingEmailOTP = false;
        state.verificationRequestId = null;
        state.verificationMessage = null;
        state.verificationError =
          action.payload || "Email verification request failed";
      })

      .addCase(verifyEmailOTP.pending, (state, action) => {
        state.isVerifyingEmailOTP = true;
        state.verificationRequestId = action.meta.requestId;
        state.verificationError = null;
        state.verificationMessage = null;
      })
      .addCase(verifyEmailOTP.fulfilled, (state, action) => {
        if (state.verificationRequestId !== action.meta.requestId) return;
        state.isVerifyingEmailOTP = false;
        state.verificationRequestId = null;
        if (state.isAuthenticated && state.user)
          state.user.userEmailVerified = true;
        state.emailOTPData = null;
        state.verificationError = null;
        state.verificationMessage =
          action.payload.message || "Email verified successfully";
      })
      .addCase(verifyEmailOTP.rejected, (state, action) => {
        if (state.verificationRequestId !== action.meta.requestId) return;
        state.isVerifyingEmailOTP = false;
        state.verificationRequestId = null;
        state.verificationMessage = null;
        state.verificationError =
          action.payload || "Email verification request failed";
      })

      .addCase(sendMobileOTP.pending, (state, action) => {
        state.isSendingMobileOTP = true;
        state.verificationRequestId = action.meta.requestId;
        state.verificationError = null;
        state.verificationMessage = null;
      })
      .addCase(sendMobileOTP.fulfilled, (state, action) => {
        if (state.verificationRequestId !== action.meta.requestId) return;
        state.isSendingMobileOTP = false;
        state.verificationRequestId = null;
        state.mobileOTPData = {
          expiresIn: action.payload.expiresIn ?? null,
          resendAfter: action.payload.resendAfter ?? 60,
          sentAt: action.payload.sentAt,
          mobile: action.payload.mobile ?? null,
        };
        state.verificationError = null;
        state.verificationMessage =
          action.payload.message || "Mobile OTP sent successfully";
      })
      .addCase(sendMobileOTP.rejected, (state, action) => {
        if (state.verificationRequestId !== action.meta.requestId) return;
        state.isSendingMobileOTP = false;
        state.verificationRequestId = null;
        state.verificationMessage = null;
        state.verificationError =
          action.payload || "Mobile verification request failed";
      })

      .addCase(verifyMobileOTP.pending, (state, action) => {
        state.isVerifyingMobileOTP = true;
        state.verificationRequestId = action.meta.requestId;
        state.verificationError = null;
        state.verificationMessage = null;
      })
      .addCase(verifyMobileOTP.fulfilled, (state, action) => {
        if (state.verificationRequestId !== action.meta.requestId) return;
        state.isVerifyingMobileOTP = false;
        state.verificationRequestId = null;
        if (state.isAuthenticated && state.user)
          state.user.userMobileVerified = true;
        state.mobileOTPData = null;
        state.verificationError = null;
        state.verificationMessage =
          action.payload.message || "Mobile verified successfully";
      })
      .addCase(verifyMobileOTP.rejected, (state, action) => {
        if (state.verificationRequestId !== action.meta.requestId) return;
        state.isVerifyingMobileOTP = false;
        state.verificationRequestId = null;
        state.verificationMessage = null;
        state.verificationError =
          action.payload || "Mobile verification request failed";
      });
  },
});

// =============================================
// EXPORT ACTIONS AND REDUCER
// =============================================

export const {
  clearAuthError,
  clearAuthMessage,
  clearAuthSession,
  clearContactChangeState,
  clearVerificationState,
} = authSlice.actions;

export default authSlice.reducer;
