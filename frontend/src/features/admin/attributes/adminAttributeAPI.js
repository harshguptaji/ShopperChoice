import adminApi from "../auth/adminAuthAPI";

// ==========================================
// COMMON ERROR HANDLER
// ==========================================

const handleAPIError = (error) => {
  const response = error.response?.data;

  const apiError = new Error(
    response?.message ||
      error.message ||
      "Something went wrong"
  );

  apiError.status = error.response?.status ?? null;
  apiError.code = response?.code ?? null;
  apiError.errors = response?.errors ?? [];

  throw apiError;
};

// ==========================================
// 1. CREATE ATTRIBUTE
// ==========================================

export const createAttributeAPI = async (attributeData) => {
  try {
    const response = await adminApi.post(
      "/attributes",
      attributeData
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==========================================
// 2. GET ALL ATTRIBUTES
// ==========================================

export const getAllAttributesAPI = async (filters = {}) => {
  try {
    const params = {};

    const allowedFilters = [
      "page",
      "limit",
      "search",
      "status",
      "type",
      "isFilterable",
      "isVariantAttribute",
      "sort",
    ];

    for (const key of allowedFilters) {
      const value = filters[key];

      if (
        value !== undefined &&
        value !== null &&
        value !== ""
      ) {
        params[key] = value;
      }
    }

    const response = await adminApi.get(
      "/attributes",
      { params }
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==========================================
// 3. GET ATTRIBUTE BY ID
// ==========================================

export const getAttributeByIdAPI = async (attributeId) => {
  try {
    const response = await adminApi.get(
      `/attributes/${encodeURIComponent(attributeId)}`
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==========================================
// 4. EDIT ATTRIBUTE
// ==========================================

export const editAttributeAPI = async (
  attributeId,
  attributeData
) => {
  try {
    const response = await adminApi.patch(
      `/attributes/${encodeURIComponent(attributeId)}`,
      attributeData
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==========================================
// 5. UPDATE ATTRIBUTE STATUS
// ==========================================

export const updateAttributeStatusAPI = async (
  attributeId,
  attributeStatus
) => {
  try {
    const response = await adminApi.patch(
      `/attributes/${encodeURIComponent(attributeId)}/status`,
      {
        attributeStatus,
      }
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==========================================
// 6. ADD ATTRIBUTE OPTIONS
// ==========================================

export const addAttributeOptionsAPI = async (
  attributeId,
  options
) => {
  try {
    const response = await adminApi.post(
      `/attributes/${encodeURIComponent(attributeId)}/options`,
      {
        options,
      }
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==========================================
// 7. EDIT ATTRIBUTE OPTION
// ==========================================

export const editAttributeOptionAPI = async (
  attributeId,
  optionValue,
  optionData
) => {
  try {
    const response = await adminApi.patch(
      `/attributes/${encodeURIComponent(attributeId)}/options/${encodeURIComponent(optionValue)}`,
      optionData
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};