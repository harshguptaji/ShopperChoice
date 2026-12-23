import authApi from "../auth/authAPI";

// Shared API helpers. Always use the authenticated Axios instances.
async function reviewRequest(operation) {
  try {
    const { data } = await operation();
    if (data?.success !== true)
      throw new Error(data?.message || "Review request failed");
    return data.data;
  } catch (error) {
    const normalized = new Error(
      error?.response?.data?.message ||
        error?.message ||
        (typeof error === "string" ? error : "Unable to process review"),
    );
    normalized.status = error?.response?.status || error?.status;
    normalized.code = error?.response?.data?.code || error?.code;
    throw normalized;
  }
}

function reviewBody(fields, files = []) {
  const body = Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== "" && value != null),
  );
  if (!files.length)
    return {
      body,
      config: { headers: { "Content-Type": "application/json" } },
    };
  const form = new FormData();
  Object.entries(body).forEach(([name, value]) =>
    form.append(name, String(value)),
  );
  files.forEach((file) => form.append("reviewImages", file));
  return {
    body: form,
    config: { headers: { "Content-Type": "multipart/form-data" } },
  };
}

const idPath = (value) => {
  if (typeof value !== "string" || !/^[0-9a-f]{24}$/i.test(value)) {
    throw new Error("Invalid product ID");
  }
  return encodeURIComponent(value);
};

// Reuse the existing customer token, refresh interceptor and server URL.
// authAPI's base URL in this project ends in /api/user.
function getReviewBaseURL() {
  const base = String(authApi.defaults.baseURL || "").replace(/\/+$/, "");
  if (!/\/api\/user$/.test(base)) {
    throw new Error("Check authAPI baseURL: expected it to end with /api/user");
  }
  return base.replace(/\/api\/user$/, "/api/reviews");
}

export const getReviewEligibilityAPI = (productId, variantId, signal) =>
  reviewRequest(() =>
    authApi.get(`/products/${idPath(productId)}/eligibility`, {
      baseURL: getReviewBaseURL(),
      signal,
      params: variantId ? { variantId } : {},
    }),
  );

export const getMyProductReviewAPI = (productId, signal) =>
  reviewRequest(() =>
    authApi.get(`/products/${idPath(productId)}/me`, {
      baseURL: getReviewBaseURL(),
      signal,
    }),
  );

export const submitCustomerReviewAPI = (productId, fields, files = []) => {
  const { body, config } = reviewBody(
    {
      variantId: fields.variantId,
      reviewRating: fields.reviewRating,
      reviewTitle: fields.reviewTitle,
      reviewComment: fields.reviewComment,
    },
    files,
  );
  return reviewRequest(() =>
    authApi.post(`/products/${idPath(productId)}`, body, {
      ...config,
      baseURL: getReviewBaseURL(),
    }),
  );
};
