import adminApi from "../auth/adminAuthAPI";

// ==========================================
// COMMON API ERROR HANDLER
// ==========================================

const handleAPIError = (error) => {
  const response = error.response;

  const apiError = new Error(
    response?.data?.message ||
      error.message ||
      "Something went wrong",
  );

  apiError.status = response?.status || null;

  apiError.code = response?.data?.code || null;

  apiError.errors = Array.isArray(response?.data?.errors)
    ? response.data.errors
    : [];

  throw apiError;
};

// ==========================================
// BUILD BRAND FORM DATA
// ==========================================

const buildBrandFormData = (
  brandData = {},
  logo = null,
) => {
  const formData = new FormData();

  Object.entries(brandData).forEach(([key, value]) => {
    if (value === undefined || key === "logo") {
      return;
    }

    if (value === null) {
      formData.append(key, "null");
    } else if (typeof value === "object") {
      formData.append(key, JSON.stringify(value));
    } else {
      formData.append(key, String(value));
    }
  });

  if (logo) {
    formData.append("logo", logo);
  }

  return formData;
};

// Allow Axios/browser to generate the multipart boundary.

const multipartConfig = {
  headers: {
    "Content-Type": undefined,
  },
};

// ==========================================
// 1. CREATE BRAND
// ==========================================

export const createBrandAPI = async (
  brandData,
  logo = null,
) => {
  try {
    let response;

    if (logo) {
      const formData = buildBrandFormData(
        brandData,
        logo,
      );

      response = await adminApi.post(
        "/brands",
        formData,
        multipartConfig,
      );
    } else {
      response = await adminApi.post(
        "/brands",
        brandData,
      );
    }

    return response.data;
  } catch (error) {
    return handleAPIError(error);
  }
};

// ==========================================
// 2. GET ALL BRANDS
// ==========================================

export const getAllBrandsAPI = async (
  filters = {},
) => {
  try {
    const allowedFilters = [
      "page",
      "limit",
      "search",
      "status",
      "featured",
      "sort",
    ];

    const params = {};

    allowedFilters.forEach((key) => {
      const value = filters[key];

      if (
        value !== undefined &&
        value !== null &&
        value !== ""
      ) {
        params[key] = value;
      }
    });

    const response = await adminApi.get(
      "/brands",
      {
        params,
      },
    );

    return response.data;
  } catch (error) {
    return handleAPIError(error);
  }
};

// ==========================================
// 3. GET BRAND BY ID
// ==========================================

export const getBrandByIdAPI = async (
  brandId,
) => {
  try {
    const response = await adminApi.get(
      `/brands/${encodeURIComponent(brandId)}`,
    );

    return response.data;
  } catch (error) {
    return handleAPIError(error);
  }
};

// ==========================================
// 4. EDIT BRAND
// ==========================================

export const editBrandAPI = async (
  brandId,
  brandData,
  logo = null,
) => {
  try {
    const endpoint =
      `/brands/${encodeURIComponent(brandId)}`;

    let response;

    if (logo) {
      const formData = buildBrandFormData(
        brandData,
        logo,
      );

      response = await adminApi.patch(
        endpoint,
        formData,
        multipartConfig,
      );
    } else {
      response = await adminApi.patch(
        endpoint,
        brandData,
      );
    }

    return response.data;
  } catch (error) {
    return handleAPIError(error);
  }
};

// ==========================================
// 5. UPDATE BRAND STATUS
// ==========================================

export const updateBrandStatusAPI = async (
  brandId,
  brandStatus,
) => {
  try {
    const response = await adminApi.patch(
      `/brands/${encodeURIComponent(brandId)}/status`,
      {
        brandStatus,
      },
    );

    return response.data;
  } catch (error) {
    return handleAPIError(error);
  }
};

// ==========================================
// 6. UPLOAD OR REPLACE BRAND LOGO
// ==========================================

export const uploadBrandLogoAPI = async (
  brandId,
  logo,
) => {
  try {
    if (!logo) {
      throw new Error("Brand logo is required");
    }

    const formData = new FormData();

    formData.append("logo", logo);

    const response = await adminApi.put(
      `/brands/${encodeURIComponent(brandId)}/logo`,
      formData,
      multipartConfig,
    );

    return response.data;
  } catch (error) {
    return handleAPIError(error);
  }
};

// ==========================================
// 7. DELETE BRAND LOGO
// ==========================================

export const deleteBrandLogoAPI = async (
  brandId,
) => {
  try {
    const response = await adminApi.delete(
      `/brands/${encodeURIComponent(brandId)}/logo`,
    );

    return response.data;
  } catch (error) {
    return handleAPIError(error);
  }
};