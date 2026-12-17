import axios from "axios";

// =============================================
// API CONFIGURATION
// =============================================

const API_URL = "http://localhost:3000/api/user";

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Separate Axios instance for token refresh.
// Prevents recursive interceptor calls.

const refreshApi = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// =============================================
// ERROR HANDLER
// =============================================

const getErrorMessage = (error) => {
  return (
    error.response?.data?.message ||
    error.message ||
    "Something went wrong"
  );
};

// =============================================
// REFRESH ACCESS TOKEN
// =============================================

let refreshPromise = null;

export const refreshAccessTokenAPI = async () => {
  if (!refreshPromise) {
    refreshPromise = refreshApi
      .post("/refresh")
      .then((response) => response.data)
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

// =============================================
// RESPONSE INTERCEPTOR
// =============================================

api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const originalRequest = error.config;

    const status = error.response?.status;
    const code = error.response?.data?.code;

    const shouldRefresh =
      status === 401 &&
      (
        code === "ACCESS_TOKEN_MISSING" ||
        code === "ACCESS_TOKEN_EXPIRED"
      );

    if (
      !originalRequest ||
      originalRequest._retry ||
      !shouldRefresh
    ) {
      return Promise.reject(error);
    }

    // Do not refresh for public authentication APIs.

    const excludedRoutes = [
      "/login",
      "/register",
      "/refresh",
      "/logout",
      "/forgot/password",
      "/forgot/password/verify",
      "/reset/password",
    ];

    if (excludedRoutes.includes(originalRequest.url)) {
      return Promise.reject(error);
    }

    // Retry the original request only once.

    originalRequest._retry = true;

    try {
      await refreshAccessTokenAPI();

      // Browser automatically sends the new cookie.

      return api(originalRequest);

    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);

// =============================================
// REGISTER USER
// =============================================

export const registerUserAPI = async (userData) => {
  try {
    const response = await api.post(
      "/register",
      userData
    );

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// =============================================
// LOGIN USER
// =============================================

export const loginUserAPI = async (userData) => {
  try {
    const response = await api.post(
      "/login",
      userData
    );

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// =============================================
// GET CURRENT USER
// =============================================

export const getCurrentUserAPI = async () => {
  try {
    const response = await api.get("/me");

    return response.data;

  } catch (error) {
    const apiError = new Error(getErrorMessage(error));

    apiError.status = error.response?.status;
    apiError.code = error.response?.data?.code;

    throw apiError;
  }
};

// =============================================
// EDIT USER DETAILS
// =============================================

export const editUserDetailsAPI = async (userData) => {
  try {
    const response = await api.patch(
      "/edit",
      userData
    );

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// =============================================
// CHANGE PASSWORD
// =============================================

export const changePasswordAPI = async (passwordData) => {
  const response = await api.put(
    "/password-change",
    passwordData
  );

  return response.data;
};

// =============================================
// FORGOT PASSWORD - SEND OTP
// =============================================

export const forgotPasswordAPI = async ({ userEmail }) => {
  try {
    const response = await api.post(
      "/forgot/password",
      {
        userEmail: userEmail.trim().toLowerCase(),
      }
    );

    return response.data;

  } catch (error) {
    const apiError = new Error(getErrorMessage(error));

    apiError.status = error.response?.status;
    apiError.code = error.response?.data?.code;

    throw apiError;
  }
};

// =============================================
// FORGOT PASSWORD - VERIFY OTP
// =============================================

export const verifyForgotPasswordOTPAPI = async ({
  userEmail,
  otp,
}) => {
  try {
    const response = await api.post(
      "/forgot/password/verify",
      {
        userEmail: userEmail.trim().toLowerCase(),
        otp,
      }
    );

    return response.data;

  } catch (error) {
    const apiError = new Error(getErrorMessage(error));

    apiError.status = error.response?.status;
    apiError.code = error.response?.data?.code;

    apiError.remainingAttempts =
      error.response?.data?.remainingAttempts;

    throw apiError;
  }
};

// =============================================
// RESET PASSWORD
// =============================================

export const resetPasswordAPI = async ({
  userEmail,
  resetToken,
  newPassword,
}) => {
  try {
    const response = await api.post(
      "/reset/password",
      {
        userEmail: userEmail.trim().toLowerCase(),
        resetToken,
        newPassword,
      }
    );

    return response.data;

  } catch (error) {
    const apiError = new Error(getErrorMessage(error));

    apiError.status = error.response?.status;
    apiError.code = error.response?.data?.code;

    throw apiError;
  }
};

// =============================================
// SEND EMAIL CHANGE OTP
// =============================================

export const sendEmailChangeOTPAPI = async (userData) => {
  try {
    const response = await api.post(
      "/email/change/send-otp",
      userData
    );

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// =============================================
// VERIFY OTP AND CHANGE EMAIL
// =============================================

export const verifyEmailChangeOTPAPI = async (userData) => {
  try {
    const response = await api.patch(
      "/email/change",
      userData
    );

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// =============================================
// SEND MOBILE CHANGE OTP
// =============================================

export const sendMobileChangeOTPAPI = async (userData) => {
  try {
    const response = await api.post(
      "/mobile/change/send-otp",
      userData
    );

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// =============================================
// VERIFY OTP AND CHANGE MOBILE
// =============================================

export const verifyMobileChangeOTPAPI = async (userData) => {
  try {
    const response = await api.patch(
      "/mobile/change",
      userData
    );

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// =============================================
// SEND EMAIL VERIFICATION OTP
// =============================================

export const sendEmailOTPAPI = async () => {
  try {
    const response = await api.post(
      "/email/otp/send"
    );

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// =============================================
// VERIFY EMAIL OTP
// =============================================

export const verifyEmailOTPAPI = async (otpData) => {
  try {
    const response = await api.post(
      "/email/otp/verify",
      otpData
    );

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// =============================================
// SEND MOBILE VERIFICATION OTP
// =============================================

export const sendMobileOTPAPI = async () => {
  try {
    const response = await api.post(
      "/mobile/otp/send"
    );

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// =============================================
// VERIFY MOBILE OTP
// =============================================

export const verifyMobileOTPAPI = async (otpData) => {
  try {
    const response = await api.post(
      "/mobile/otp/verify",
      otpData
    );

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// =============================================
// LOGOUT USER
// =============================================

export const logoutUserAPI = async () => {
  try {
    const response = await api.post("/logout");

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

export default api;