// import adminApi from "../auth/adminAuthAPI";

import adminApi from "../auth/adminAuthAPI"

// Reuse the existing admin Axios instance (base URL: /api/admin).
// Authentication, refresh tokens, cookies and CSRF remain centralized.

const BASE_URL = "/reviews";

async function request(operation) {
  try {
    const { data } = await operation();

    if (data?.success !== true) {
      throw new Error(data?.message || "Unexpected server response");
    }

    return data;
  } catch (error) {
    if (error?.code === "ERR_CANCELED") throw error;

    const normalized = new Error(
      error?.response?.data?.message ||
      error?.message ||
      "Unable to process review request",
    );

    normalized.status = error?.response?.status ?? error?.status ?? null;
    normalized.code = error?.response?.data?.code ?? error?.code ?? null;
    throw normalized;
  }
}

const reviewData = async (operation) => {
  const response = await request(operation);
  return response.data;
};

function id(value, label) {
  if (typeof value !== "string" || !/^[a-f0-9]{24}$/i.test(value)) {
    throw new Error(`Invalid ${label} ID`);
  }
  return value;
}

const reviewPath = (reviewId) =>
  `${BASE_URL}/${encodeURIComponent(id(reviewId, "review"))}`;

function pickParams(source, keys) {
  return Object.fromEntries(
    keys.flatMap((key) => {
      const value = source?.[key];

      return value === "" || value === null || value === undefined
        ? []
        : [[key, value]];
    }),
  );
}

// ==========================================
// ALL ADMIN REVIEWS + FILTERS
// ==========================================

export const getAllAdminReviewsAPI = (filters = {}, signal) =>
  reviewData(() =>
    adminApi.get(BASE_URL, {
      params: pickParams(
        { page: 1, limit: 20, sort: "newest", ...filters },
        ["page", "limit", "productId", "userId", "status", "source",
          "rating", "search", "sort"],
      ),
      signal,
    }),
  );

// ==========================================
// SINGLE REVIEW + MODERATION HISTORY
// ==========================================

export const getAdminReviewDetailsAPI = (reviewId, filters = {}, signal) =>
  reviewData(() =>
    adminApi.get(reviewPath(reviewId), {
      params: pickParams({ page: 1, limit: 20, ...filters }, ["page", "limit"]),
      signal,
    }),
  );

// ==========================================
// CREATE REVIEW PAYLOAD
// ==========================================

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const IMAGE_LIMIT = 5;
const IMAGE_MAX_SIZE = 5 * 1024 * 1024;

function reviewBody(fields, files, dummy) {
  const rating = Number(fields.reviewRating);

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("Select a rating from 1 to 5");
  }

  if (!Array.isArray(files) || files.length > IMAGE_LIMIT) {
    throw new Error("You can upload up to five review images");
  }

  if (files.some((file) =>
    !IMAGE_TYPES.includes(file?.type) || file.size > IMAGE_MAX_SIZE
  )) {
    throw new Error("Use JPEG, PNG, WebP or AVIF images, maximum 5 MB each");
  }

  const title = String(fields.reviewTitle ?? "").trim();
  const comment = String(fields.reviewComment ?? "").trim();

  if (title.length > 150 || comment.length > 2000) {
    throw new Error("Review title or comment exceeds the permitted length");
  }

  const body = {
    productId: id(fields.productId, "product"),
    userId: id(fields.userId, "customer"),
    reviewRating: rating,
    reviewTitle: title,
    reviewComment: comment,
  };

  if (fields.variantId) body.variantId = id(fields.variantId, "variant");

  if (!dummy) {
    if (fields.confirmedCustomerFeedback !== true) {
      throw new Error("Confirm that the feedback came from the selected customer");
    }
    body.confirmedCustomerFeedback = true;
  }

  // Do not send customer-supplied purchase verification, source,
  // order ID, timestamps or moderation status. The server sets them.
  if (!files.length) {
    return { body, config: { headers: { "Content-Type": "application/json" } } };
  }

  const form = new FormData();
  for (const [key, value] of Object.entries(body)) {
    form.append(key, String(value));
  }
  for (const file of files) form.append("reviewImages", file);

  // Axios supplies the multipart boundary in the browser.
  return {
    body: form,
    config: { headers: { "Content-Type": "multipart/form-data" } },
  };
}

// ==========================================
// ENTER REAL CUSTOMER FEEDBACK
// ==========================================

export async function createAdminReviewAPI(fields, files = []) {
  const { body, config } = reviewBody(fields, files, false);
  return reviewData(() => adminApi.post(BASE_URL, body, config));
}

// ==========================================
// TEST-ONLY DUMMY REVIEW
// ==========================================

// Expose the form only when getAllAdminReviewsAPI returns dummyEnabled:
// true. The backend additionally enforces isolated test database mode.
export async function createAdminDummyReviewAPI(fields, files = []) {
  const { body, config } = reviewBody(fields, files, true);
  return reviewData(() => adminApi.post(`${BASE_URL}/dummy`, body, config));
}

// ==========================================
// HIDE A REVIEW (AUDITED)
// ==========================================

export async function hideAdminReviewAPI(reviewId, reason) {
  const text = typeof reason === "string" ? reason.trim() : "";

  if (!text || text.length > 500) {
    throw new Error("Enter a moderation reason of 1–500 characters");
  }

  return reviewData(() =>
    adminApi.patch(
      `${reviewPath(reviewId)}/hide`,
      { reason: text },
      { headers: { "Content-Type": "application/json" } },
    ),
  );
}

// ==========================================
// PRODUCT AND CUSTOMER SEARCH FOR REVIEW FORM
// ==========================================

// The user API returns data: users and a top-level pagination object;
// the product API returns data: { items, pagination }. Normalize both.
function normalizeList(body, type, page) {
  const data = body.data;
  const items = [data, data?.items, data?.[type], body.items, body[type]]
    .find(Array.isArray);

  if (!items) {
    throw new Error(`Unexpected ${type} list response`);
  }

  const pagination = data?.pagination || body.pagination || {};
  const currentPage = pagination.page ?? pagination.currentPage ?? page;
  const totalPages = pagination.totalPages ?? null;

  return {
    items,
    pagination: {
      page: currentPage,
      limit: pagination.limit ?? 20,
      total: pagination.total ?? pagination.totalUsers ?? null,
      totalPages,
      hasNextPage: pagination.hasNextPage ??
        (totalPages !== null ? currentPage < totalPages : items.length === 20),
      hasPreviousPage: pagination.hasPreviousPage ?? currentPage > 1,
    },
  };
}

export async function searchReviewProductsAPI(search = "", page = 1, signal) {
  const body = await request(() =>
    adminApi.get("/products", {
      params: pickParams(
        { search: search.trim(), page, limit: 20, productStatus: "Active" },
        ["search", "page", "limit", "productStatus"],
      ),
      signal,
    }),
  );

  return normalizeList(body, "products", page);
}

export async function searchReviewCustomersAPI(search = "", page = 1, signal) {
  const body = await request(() =>
    adminApi.get("/users", {
      params: pickParams(
        { search: search.trim(), page, limit: 20, status: "Active" },
        ["search", "page", "limit", "status"],
      ),
      signal,
    }),
  );

  return normalizeList(body, "users", page);
}

export async function getReviewProductVariantsAPI(productId, signal) {
  const body = await request(() =>
    adminApi.get(`/products/${encodeURIComponent(id(productId, "product"))}`, {
      signal,
    }),
  );

  const variants = body.data?.variants ?? body.data?.product?.variants;

  if (!Array.isArray(variants)) {
    throw new Error("Unexpected product details response");
  }

  return variants;
}
