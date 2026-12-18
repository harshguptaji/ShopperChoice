
import adminApi from "../auth/adminAuthAPI";

// ==========================================
// API CONFIGURATION
// ==========================================

const BASE_URL = "/products";

const productPath = (productId) =>
  `${BASE_URL}/${encodeURIComponent(productId)}`;

const variantPath = (productId, variantId) =>
  `${productPath(productId)}/variants/${encodeURIComponent(variantId)}`;

// ==========================================
// COMMON ERROR HANDLER
// ==========================================

const handleAPIError = (error) => {
  const apiError = new Error(
    error.response?.data?.message ||
      error.message ||
      "Something went wrong",
  );

  apiError.status = error.response?.status;
  apiError.code = error.response?.data?.code;
  apiError.data = error.response?.data;

  throw apiError;
};

// ==========================================
// COMMON REQUEST HANDLER
// ==========================================

const request = async (callback) => {
  try {
    const response = await callback();

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==========================================
// MULTIPART CONFIGURATION
// ==========================================

const multipartConfig = {
  headers: {
    "Content-Type": undefined,
  },
};

// ==========================================
// BUILD PRODUCT FORM DATA
// ==========================================

const buildProductFormData = (
  productData,
  imageGroups = {},
) => {
  const formData = new FormData();

  formData.append(
    "productData",
    JSON.stringify(productData),
  );

  for (const [fieldName, files] of Object.entries(
    imageGroups,
  )) {
    if (!Array.isArray(files)) {
      throw new Error(
        `Invalid image group: ${fieldName}`,
      );
    }

    for (const file of files) {
      if (!(file instanceof File)) {
        throw new Error(
          `Invalid image file: ${fieldName}`,
        );
      }

      formData.append(fieldName, file);
    }
  }

  return formData;
};

// ==========================================
// BUILD IMAGE FORM DATA
// ==========================================

const buildImageFormData = (
  images,
  extraFields = {},
) => {
  if (!Array.isArray(images) || images.length === 0) {
    throw new Error("At least one image is required");
  }

  const formData = new FormData();

  for (const image of images) {
    if (!(image instanceof File)) {
      throw new Error("Invalid image file");
    }

    formData.append("images", image);
  }

  for (const [key, value] of Object.entries(
    extraFields,
  )) {
    if (value !== undefined && value !== null) {
      formData.append(key, String(value));
    }
  }

  return formData;
};

// ==========================================
// 1. CREATE PRODUCT
// ==========================================

export const createProductAPI = async (
  productData,
  imageGroups = {},
) => {
  return request(() => {
    const formData =
      productData instanceof FormData
        ? productData
        : buildProductFormData(
            productData,
            imageGroups,
          );

    return adminApi.post(
      BASE_URL,
      formData,
      multipartConfig,
    );
  });
};

// ==========================================
// 2. GET ALL PRODUCTS
// ==========================================

export const getAllProductsAPI = async (
  filters = {},
) => {
  return request(() =>
    adminApi.get(BASE_URL, {
      params: filters,
    }),
  );
};

// ==========================================
// 3. GET PRODUCT BY ID
// ==========================================

export const getProductByIdAPI = async (
  productId,
) => {
  return request(() =>
    adminApi.get(productPath(productId)),
  );
};

// ==========================================
// 4. EDIT PRODUCT
// ==========================================

export const editProductAPI = async (
  productId,
  productData,
) => {
  return request(() =>
    adminApi.patch(
      productPath(productId),
      productData,
    ),
  );
};

// ==========================================
// 5. UPDATE PRODUCT STATUS
// ==========================================

export const updateProductStatusAPI = async (
  productId,
  productStatus,
) => {
  return request(() =>
    adminApi.patch(
      `${productPath(productId)}/status`,
      { productStatus },
    ),
  );
};

// ==========================================
// 6. ADD PRODUCT VARIANT
// ==========================================

export const addVariantAPI = async (
  productId,
  variantData,
) => {
  return request(() =>
    adminApi.post(
      `${productPath(productId)}/variants`,
      variantData,
    ),
  );
};

// ==========================================
// 7. EDIT PRODUCT VARIANT
// ==========================================

export const editVariantAPI = async (
  productId,
  variantId,
  variantData,
) => {
  return request(() =>
    adminApi.patch(
      variantPath(productId, variantId),
      variantData,
    ),
  );
};

// ==========================================
// 8. UPDATE VARIANT STATUS
// ==========================================

export const updateVariantStatusAPI = async (
  productId,
  variantId,
  variantStatus,
) => {
  return request(() =>
    adminApi.patch(
      `${variantPath(productId, variantId)}/status`,
      { variantStatus },
    ),
  );
};

// ==========================================
// 9. SET DEFAULT VARIANT
// ==========================================

export const setDefaultVariantAPI = async (
  productId,
  variantId,
) => {
  return request(() =>
    adminApi.patch(
      `${variantPath(productId, variantId)}/default`,
      {},
    ),
  );
};

// ==========================================
// 10. ADD COMMON PRODUCT IMAGES
// ==========================================

export const addProductImagesAPI = async (
  productId,
  images,
) => {
  return request(() =>
    adminApi.post(
      `${productPath(productId)}/images`,
      buildImageFormData(images),
      multipartConfig,
    ),
  );
};

// ==========================================
// 11. DELETE COMMON PRODUCT IMAGE
// ==========================================

export const deleteProductImageAPI = async (
  productId,
  publicId,
) => {
  return request(() =>
    adminApi.delete(
      `${productPath(productId)}/images`,
      {
        data: { publicId },
      },
    ),
  );
};

// ==========================================
// 12. ADD ATTRIBUTE IMAGES
// ==========================================

export const addProductAttributeImagesAPI =
  async (
    productId,
    attributeId,
    attributeValue,
    images,
  ) => {
    return request(() =>
      adminApi.post(
        `${productPath(productId)}/attribute-images`,
        buildImageFormData(images, {
          attributeId,
          attributeValue,
        }),
        multipartConfig,
      ),
    );
  };

// ==========================================
// 13. DELETE ATTRIBUTE IMAGE
// ==========================================

export const deleteProductAttributeImageAPI =
  async (
    productId,
    attributeId,
    attributeValue,
    publicId,
  ) => {
    return request(() =>
      adminApi.delete(
        `${productPath(productId)}/attribute-images`,
        {
          data: {
            attributeId,
            attributeValue,
            publicId,
          },
        },
      ),
    );
  };

// ==========================================
// 14. ADD VARIANT IMAGES
// ==========================================

export const addVariantImagesAPI = async (
  productId,
  variantId,
  images,
) => {
  return request(() =>
    adminApi.post(
      `${variantPath(productId, variantId)}/images`,
      buildImageFormData(images),
      multipartConfig,
    ),
  );
};

// ==========================================
// 15. DELETE VARIANT IMAGE
// ==========================================

export const deleteVariantImageAPI = async (
  productId,
  variantId,
  publicId,
) => {
  return request(() =>
    adminApi.delete(
      `${variantPath(productId, variantId)}/images`,
      {
        data: { publicId },
      },
    ),
  );
};

// ==========================================
// 16. ADJUST INVENTORY STOCK
// ==========================================

export const adjustStockAPI = async (
  productId,
  variantId,
  adjustmentData,
) => {
  return request(() =>
    adminApi.patch(
      `${productPath(productId)}/inventory/${encodeURIComponent(
        variantId,
      )}`,
      adjustmentData,
    ),
  );
};

// ==========================================
// 17. GET INVENTORY HISTORY
// ==========================================

export const getInventoryHistoryAPI = async (
  productId,
  filters = {},
) => {
  return request(() =>
    adminApi.get(
      `${productPath(productId)}/inventory`,
      {
        params: filters,
      },
    ),
  );
};
