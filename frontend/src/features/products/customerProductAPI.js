// frontend/src/features/products/customerProductAPI.js

import axios from "axios";

// Public catalogue requests have their own Axios instance.
// VITE_CUSTOMER_PRODUCT_API_URL is optional (full endpoint, including /api/products).
const API_URL =
  import.meta.env.VITE_CUSTOMER_PRODUCT_API_URL?.trim().replace(/\/+$/, "") ||
  (import.meta.env.DEV
    ? "http://localhost:3000/api/products"
    : "/api/products");

const customerProductClient = axios.create({
  baseURL: API_URL,
  timeout: 40000,
  withCredentials: false,
  headers: {
    Accept: "application/json",
  },
});

// ==========================================
// REQUEST HELPERS
// ==========================================

const CATALOG_KEYS = [
  "page",
  "limit",
  "search",
  "category",
  "categoryId",
  "brand",
  "brandId",
  "minPrice",
  "maxPrice",
  "minRating",
  "inStock",
  "featured",
  "sort",
  "attributes",
];

const MULTIPLE_KEYS = new Set(["category", "categoryId", "brand", "brandId"]);

const isEmpty = (value) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim() === "");

const isPlainObject = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.prototype.toString.call(value) === "[object Object]";

// JSON is sent as one query parameter, not as attributes[color][]=...
// Keep actual Boolean/Number types inside the JSON.
export const buildCustomerProductParams = (query = {}) => {
  if (!isPlainObject(query)) throw new Error("Invalid product filters");

  const params = new URLSearchParams();

  for (const key of Object.keys(query)) {
    if (!CATALOG_KEYS.includes(key)) {
      throw new Error(`Unsupported product filter: ${key}`);
    }
    const value = query[key];

    if (isEmpty(value)) continue;

    if (key === "attributes") {
      if (!isPlainObject(value)) {
        throw new Error("Attribute filters must be an object");
      }

      const entries = Object.entries(value).filter(
        ([, option]) =>
          !isEmpty(option) && !(Array.isArray(option) && option.length === 0),
      );

      if (entries.length) {
        params.set("attributes", JSON.stringify(Object.fromEntries(entries)));
      }
    } else if (MULTIPLE_KEYS.has(key) && Array.isArray(value)) {
      for (const item of value) {
        if (!isEmpty(item)) {
          if (typeof item !== "string") {
            throw new Error(`Invalid ${key} filter`);
          }
          params.append(key, item.trim());
        }
      }
    } else {
      if (!["string", "number", "boolean"].includes(typeof value)) {
        throw new Error(`Invalid ${key} filter`);
      }

      // Do not use "if (value)": false and zero are valid filters.
      params.set(key, String(value).trim());
    }
  }

  return params;
};

const buildParams = (query, keys) => {
  const params = new URLSearchParams();

  for (const key of keys) {
    const value = query[key];
    if (isEmpty(value)) continue;
    if (!["string", "number", "boolean"].includes(typeof value)) {
      throw new Error(`Invalid ${key}`);
    }
    params.set(key, String(value).trim());
  }

  return params;
};

const productPath = (slug) => {
  if (
    typeof slug !== "string" ||
    slug.length > 250 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  ) {
    throw new Error("A valid product slug is required");
  }

  return encodeURIComponent(slug);
};

// ==========================================
// CENTRAL ERROR HANDLING
// ==========================================

const get = async (path, params, signal) => {
  try {
    const response = await customerProductClient.get(path, {
      params,
      signal,
    });

    const result = response.data;

    if (!result || result.success !== true || result.data == null) {
      const error = new Error(
        typeof result?.message === "string"
          ? result.message
          : "Invalid product API response",
      );
      error.statusCode = response.status;
      throw error;
    }

    // Keep the backend's { success, data } envelope.
    return result;
  } catch (error) {
    // Preserve cancellation for Redux Toolkit / React cleanup.
    if (axios.isCancel(error) || error.code === "ERR_CANCELED") {
      throw error;
    }

    const statusCode = error.response?.status ?? error.statusCode ?? null;
    const serverMessage = error.response?.data?.message;

    const message =
      (typeof serverMessage === "string" && serverMessage) ||
      (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT"
        ? "Product request timed out. Please try again."
        : error.message || "Unable to load product information");

    const apiError = new Error(message);
    apiError.statusCode = statusCode;
    apiError.code = error.code;
    throw apiError;
  }
};

// ==========================================
// PUBLIC PRODUCT APIS
// ==========================================

// GET /api/products
export const getCustomerProductsAPI = (query = {}, { signal } = {}) =>
  get("/", buildCustomerProductParams(query), signal);

// GET /api/products/filters
// Same search/filter state as the listing, without pagination.
export const getCustomerProductFiltersAPI = (query = {}, { signal } = {}) => {
  const { page, limit, ...filters } = query;
  void page;
  void limit;
  return get("/filters", buildCustomerProductParams(filters), signal);
};

// GET /api/products/by-slug/:slug?variantId=...
// Pass the selected variant ID from the product card to preserve
// its actual image, stock, price and attribute combination.
export const getCustomerProductDetailsAPI = (
  slug,
  { variantId, signal } = {},
) =>
  get(
    `/by-slug/${productPath(slug)}`,
    buildParams({ variantId }, ["variantId"]),
    signal,
  );

// GET /api/products/:slug/related?variantId=...&limit=8
export const getCustomerRelatedProductsAPI = (
  slug,
  { variantId, limit = 8, signal } = {},
) =>
  get(
    `/${productPath(slug)}/related`,
    buildParams({ variantId, limit }, ["variantId", "limit"]),
    signal,
  );

// GET /api/products/:slug/reviews?page=1&limit=10&rating=5
export const getCustomerProductReviewsAPI = (
  slug,
  { page = 1, limit = 10, rating, signal } = {},
) =>
  get(
    `/${productPath(slug)}/reviews`,
    buildParams({ page, limit, rating }, ["page", "limit", "rating"]),
    signal,
  );

// ==========================================
// DISPLAY HELPERS
// ==========================================

// API prices are in integer paise. Never send formatted INR strings
// or rupee values as minPrice/maxPrice in the request.
export const formatProductPrice = (paise) => {
  if (!Number.isSafeInteger(paise) || paise < 0) return "—";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(paise / 100);
};
