import axios from "axios";

const BASE_URL = "http://localhost:3000/api/admin";

// MAIN ADMIN AXIOS INSTANCE

const adminApi = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// SEPARATE REFRESH AXIOS INSTANCE

const adminRefreshApi = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// ERROR MESSAGE HELPER

const getErrorMessage = (error) => {
  return (
    error.response?.data?.message ||
    error.message ||
    "Something went wrong"
  );
};

// REFRESHABLE ERROR CODES

const REFRESHABLE_ERROR_CODES = new Set([
  "ADMIN_ACCESS_TOKEN_MISSING",
  "ADMIN_ACCESS_TOKEN_EXPIRED",
]);

// EXCLUDED ROUTES

const EXCLUDED_ROUTES = new Set([
  "/login",
  "/refresh",
  "/logout",
]);

// SHARED REFRESH PROMISE

let refreshPromise = null;

// REFRESH ADMIN ACCESS TOKEN

export const refreshAdminAccessTokenAPI = async () => {
  const response = await adminRefreshApi.post("/refresh");

  if (!response.data?.success) {
    throw new Error("Unable to refresh admin session");
  }

  return response.data;
};

// AUTOMATIC ACCESS TOKEN REFRESH

adminApi.interceptors.response.use(
  (response) => response,

  async (error) => {
    const originalRequest = error.config;

    const status = error.response?.status;

    const code = error.response?.data?.code;

    const requestPath =
      originalRequest?.url?.split("?")[0];

    // CHECK WHETHER REQUEST CAN BE RETRIED

    if (
      !originalRequest ||
      originalRequest._retry ||
      status !== 401 ||
      EXCLUDED_ROUTES.has(requestPath) ||
      !REFRESHABLE_ERROR_CODES.has(code)
    ) {
      return Promise.reject(error);
    }

    // PREVENT INFINITE RETRY

    originalRequest._retry = true;

    try {
      // PREVENT MULTIPLE REFRESH REQUESTS

      if (!refreshPromise) {
        refreshPromise = refreshAdminAccessTokenAPI()
          .finally(() => {
            refreshPromise = null;
          });
      }

      // WAIT FOR NEW ACCESS TOKEN

      await refreshPromise;

      // RETRY ORIGINAL API REQUEST

      return adminApi(originalRequest);

    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);

// ADMIN LOGIN

export const adminLoginAPI = async (loginData) => {
  try {
    const response = await adminApi.post(
      "/login",
      loginData
    );

    return response.data;

  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// GET CURRENT AUTHENTICATED ADMIN

export const getCurrentAdminAPI = async () => {
  try {
    const response = await adminApi.get("/me");

    return response.data;

  } catch (error) {
    const apiError = new Error(getErrorMessage(error));

    apiError.status = error.response?.status;
    apiError.code = error.response?.data?.code;

    throw apiError;
  }
};

export default adminApi;