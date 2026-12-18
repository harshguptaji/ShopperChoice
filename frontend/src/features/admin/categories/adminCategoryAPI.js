import adminApi from "../auth/adminAuthAPI";

// ==========================================
// CENTRALIZED ERROR HANDLING
// ==========================================

const handleAPIError = (error) => {
  const response = error.response?.data;

  const apiError = new Error(
    response?.message ||
      error.message ||
      "Something went wrong"
  );

  apiError.status = error.response?.status;
  apiError.code = response?.code;

  apiError.errors = Array.isArray(response?.errors)
    ? response.errors
    : [];

  throw apiError;
};

// ==========================================
// COMMON HELPERS
// ==========================================

const CATEGORY_PATH = "/categories";

const getCategoryPath = (categoryId) =>
  `${CATEGORY_PATH}/${encodeURIComponent(categoryId)}`;

const getAttributePath = (categoryId, attributeId) =>
  `${getCategoryPath(categoryId)}/attributes/${encodeURIComponent(
    attributeId
  )}`;

// Centralized request execution

const executeRequest = async (request) => {
  try {
    const response = await request();

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==========================================
// MULTIPART FORM DATA HELPER
// ==========================================

const buildCategoryFormData = (
  categoryData = {},
  image = null
) => {
  const formData = new FormData();

  Object.entries(categoryData).forEach(
    ([key, value]) => {
      if (
        value === undefined ||
        key === "image"
      ) {
        return;
      }

      if (value === null) {
        formData.append(key, "null");

        return;
      }

      if (typeof value === "object") {
        formData.append(
          key,
          JSON.stringify(value)
        );

        return;
      }

      formData.append(key, String(value));
    }
  );

  if (image) {
    formData.append("image", image);
  }

  return formData;
};

const multipartConfig = {
  headers: {
    "Content-Type": undefined,
  },
};

// ==========================================
// 1. CREATE CATEGORY
// ==========================================

export const createCategoryAPI = (
  categoryData,
  image = null
) => {
  return executeRequest(() => {
    if (image) {
      const formData = buildCategoryFormData(
        categoryData,
        image
      );

      return adminApi.post(
        CATEGORY_PATH,
        formData,
        multipartConfig
      );
    }

    return adminApi.post(
      CATEGORY_PATH,
      categoryData
    );
  });
};

// ==========================================
// 2. GET ALL CATEGORIES
// ==========================================

export const getAllCategoriesAPI = (
  filters = {}
) => {
  const params = {};

  const allowedFilters = [
    "page",
    "limit",
    "search",
    "status",
    "parentCategory",
    "ancestorId",
    "featured",
    "sort",
  ];

  allowedFilters.forEach((key) => {
    const value = filters[key];

    if (
      key === "parentCategory" &&
      value === null
    ) {
      params[key] = "null";

      return;
    }

    if (
      value !== undefined &&
      value !== null &&
      value !== ""
    ) {
      params[key] = value;
    }
  });

  return executeRequest(() =>
    adminApi.get(CATEGORY_PATH, {
      params,
    })
  );
};

// ==========================================
// 3. GET CATEGORY TREE
// ==========================================

export const getCategoryTreeAPI = (
  filters = {}
) => {
  const params = {};

  Object.entries(filters).forEach(
    ([key, value]) => {
      if (
        value !== undefined &&
        value !== null &&
        value !== ""
      ) {
        params[key] = value;
      }
    }
  );

  return executeRequest(() =>
    adminApi.get(
      `${CATEGORY_PATH}/tree`,
      { params }
    )
  );
};

// ==========================================
// 4. GET CATEGORY BY ID
// ==========================================

export const getCategoryByIdAPI = (
  categoryId
) => {
  return executeRequest(() =>
    adminApi.get(
      getCategoryPath(categoryId)
    )
  );
};

// ==========================================
// 5. EDIT CATEGORY
// ==========================================

export const editCategoryAPI = (
  categoryId,
  categoryData,
  image = null
) => {
  return executeRequest(() => {
    const path = getCategoryPath(categoryId);

    if (image) {
      const formData = buildCategoryFormData(
        categoryData,
        image
      );

      return adminApi.patch(
        path,
        formData,
        multipartConfig
      );
    }

    return adminApi.patch(
      path,
      categoryData
    );
  });
};

// ==========================================
// 6. UPDATE CATEGORY STATUS
// ==========================================

export const updateCategoryStatusAPI = (
  categoryId,
  categoryStatus
) => {
  return executeRequest(() =>
    adminApi.patch(
      `${getCategoryPath(categoryId)}/status`,
      {
        categoryStatus,
      }
    )
  );
};

// ==========================================
// CATEGORY ATTRIBUTE MANAGEMENT
// ==========================================

// ==========================================
// 7. GET CATEGORY ATTRIBUTES
// ==========================================

export const getCategoryAttributesAPI = (
  categoryId
) => {
  return executeRequest(() =>
    adminApi.get(
      `${getCategoryPath(categoryId)}/attributes`
    )
  );
};

// ==========================================
// 8. ADD CATEGORY ATTRIBUTES
// ==========================================

export const addCategoryAttributesAPI = (
  categoryId,
  categoryAttributes
) => {
  return executeRequest(() =>
    adminApi.post(
      `${getCategoryPath(categoryId)}/attributes`,
      {
        categoryAttributes,
      }
    )
  );
};

// ==========================================
// 9. UPDATE ALL CATEGORY ATTRIBUTES
// ==========================================

export const updateCategoryAttributesAPI = (
  categoryId,
  categoryAttributes
) => {
  return executeRequest(() =>
    adminApi.patch(
      `${getCategoryPath(categoryId)}/attributes`,
      {
        categoryAttributes,
      }
    )
  );
};

// ==========================================
// 10. EDIT INDIVIDUAL CATEGORY ATTRIBUTE
// ==========================================

export const editCategoryAttributeAPI = (
  categoryId,
  attributeId,
  attributeData
) => {
  return executeRequest(() =>
    adminApi.patch(
      getAttributePath(
        categoryId,
        attributeId
      ),
      attributeData
    )
  );
};

// ==========================================
// 11. REMOVE CATEGORY ATTRIBUTE
// ==========================================

export const removeCategoryAttributeAPI = (
  categoryId,
  attributeId
) => {
  return executeRequest(() =>
    adminApi.delete(
      getAttributePath(
        categoryId,
        attributeId
      )
    )
  );
};

// ==========================================
// 12. UPDATE CATEGORY ATTRIBUTE OPTIONS
// Replace existing allowed options
// ==========================================

export const updateCategoryAttributeOptionsAPI = (
  categoryId,
  attributeId,
  allowedOptions
) => {
  return executeRequest(() =>
    adminApi.patch(
      `${getAttributePath(
        categoryId,
        attributeId
      )}/options`,
      {
        allowedOptions,
      }
    )
  );
};

// ==========================================
// CATEGORY IMAGE MANAGEMENT
// ==========================================

// ==========================================
// 13. UPLOAD OR REPLACE CATEGORY IMAGE
// ==========================================

export const uploadCategoryImageAPI = (
  categoryId,
  image,
  altText
) => {
  return executeRequest(() => {
    if (!image) {
      throw new Error(
        "Category image is required"
      );
    }

    const formData = new FormData();

    formData.append("image", image);

    if (
      altText !== undefined &&
      altText !== null
    ) {
      formData.append(
        "altText",
        String(altText)
      );
    }

    return adminApi.put(
      `${getCategoryPath(categoryId)}/image`,
      formData,
      multipartConfig
    );
  });
};

// ==========================================
// 14. UPDATE CATEGORY IMAGE ALT TEXT
// ==========================================

export const updateCategoryImageAltTextAPI = (
  categoryId,
  altText
) => {
  return executeRequest(() =>
    adminApi.patch(
      `${getCategoryPath(categoryId)}/image/alt-text`,
      {
        altText,
      }
    )
  );
};

// ==========================================
// 15. DELETE CATEGORY IMAGE
// ==========================================

export const deleteCategoryImageAPI = (
  categoryId
) => {
  return executeRequest(() =>
    adminApi.delete(
      `${getCategoryPath(categoryId)}/image`
    )
  );
};

// ==========================================
// PRODUCT FORM INTEGRATION
// ==========================================

// ==========================================
// 16. GET PRODUCT FORM ATTRIBUTES
// ==========================================

export const getProductFormAttributesAPI = (
  categoryId
) => {
  return executeRequest(() =>
    adminApi.get(
      `${getCategoryPath(categoryId)}/product-form`
    )
  );
};

// ==========================================
// 17. APPEND CATEGORY ATTRIBUTE OPTIONS
// Preserve existing allowed options
// ==========================================

export const appendCategoryAttributeOptionsAPI = (
  categoryId,
  attributeId,
  options
) => {
  return executeRequest(() =>
    adminApi.post(
      `${getAttributePath(
        categoryId,
        attributeId
      )}/options`,
      {
        options,
      }
    )
  );
};