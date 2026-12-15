import mongoose from "mongoose";

import Brand from "../models/brandModel.js";
import Product from "../models/productModel.js";

import { uploadImage, cleanupImage } from "../services/imageService.js";

// ==========================================
// CONSTANTS
// ==========================================

const BRAND_STATUSES = ["Active", "Inactive"];

const EDITABLE_FIELDS = [
  "brandName",
  "brandDescription",
  "brandFeatured",
  "brandSortOrder",
  "brandSEO",
];

// ==========================================
// COMMON HELPERS
// ==========================================

const isValidId = (id) => mongoose.isObjectIdOrHexString(id);

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const generateSlug = (name) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const emptyLogo = () => ({
  publicId: "",
  url: "",
});

// ==========================================
// ERROR HANDLING
// ==========================================

const throwError = (message, statusCode = 400) => {
  const error = new Error(message);

  error.statusCode = statusCode;

  throw error;
};

const handleError = (res, error) => {
  if (
    Number.isInteger(error.statusCode) &&
    error.statusCode >= 400 &&
    error.statusCode <= 599
  ) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Brand name or slug already exists",
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: "Brand validation failed",
      errors: Object.values(error.errors).map((item) => item.message),
    });
  }

  if (error.name === "VersionError") {
    return res.status(409).json({
      success: false,
      message: "Brand was modified by another user. Please try again",
    });
  }

  if (error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid brand data",
    });
  }

  console.error("Brand controller error:", error.name, error.code);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};

// ==========================================
// PARSE MULTIPART AND JSON BODY
// ==========================================

const parseRequestBody = (req) => {
  const body = req.body ?? {};

  if (!isObject(body)) {
    throwError("Invalid request body");
  }

  const data = { ...body };

  // Parse SEO JSON received from form-data.

  if (typeof data.brandSEO === "string") {
    try {
      data.brandSEO = JSON.parse(data.brandSEO);
    } catch {
      throwError("Invalid JSON in brandSEO");
    }
  }

  // Convert featured string into boolean.

  if (typeof data.brandFeatured === "string") {
    if (!["true", "false"].includes(data.brandFeatured)) {
      throwError("Invalid brand featured value");
    }

    data.brandFeatured = data.brandFeatured === "true";
  }

  // Convert sort order into number.

  if (typeof data.brandSortOrder === "string") {
    if (!/^\d+$/.test(data.brandSortOrder)) {
      throwError("Invalid brand sort order");
    }

    data.brandSortOrder = Number(data.brandSortOrder);
  }

  return data;
};

// ==========================================
// VALIDATE BRAND FIELDS
// ==========================================

const validateBrandFields = (data) => {
  if (Object.hasOwn(data, "brandName")) {
    if (
      typeof data.brandName !== "string" ||
      data.brandName.trim().length < 2 ||
      data.brandName.trim().length > 100
    ) {
      throwError("Brand name must contain 2 to 100 characters");
    }
  }

  if (Object.hasOwn(data, "brandDescription")) {
    if (
      typeof data.brandDescription !== "string" ||
      data.brandDescription.trim().length > 2000
    ) {
      throwError("Invalid brand description");
    }
  }

  if (Object.hasOwn(data, "brandStatus")) {
    if (!BRAND_STATUSES.includes(data.brandStatus)) {
      throwError("Invalid brand status");
    }
  }

  if (Object.hasOwn(data, "brandFeatured")) {
    if (typeof data.brandFeatured !== "boolean") {
      throwError("Invalid brand featured value");
    }
  }

  if (Object.hasOwn(data, "brandSortOrder")) {
    if (!Number.isSafeInteger(data.brandSortOrder) || data.brandSortOrder < 0) {
      throwError("Invalid brand sort order");
    }
  }
};

// ==========================================
// NORMALIZE BRAND SEO
// ==========================================

const normalizeBrandSEO = (seo) => {
  if (!isObject(seo)) {
    throwError("Invalid brand SEO");
  }

  const allowedFields = ["metaTitle", "metaDescription"];

  if (Object.keys(seo).some((key) => !allowedFields.includes(key))) {
    throwError("Invalid brand SEO fields");
  }

  const { metaTitle = "", metaDescription = "" } = seo;

  if (typeof metaTitle !== "string" || metaTitle.trim().length > 160) {
    throwError("Invalid SEO meta title");
  }

  if (
    typeof metaDescription !== "string" ||
    metaDescription.trim().length > 320
  ) {
    throwError("Invalid SEO meta description");
  }

  return {
    metaTitle: metaTitle.trim(),
    metaDescription: metaDescription.trim(),
  };
};

// ==========================================
// FIND BRAND
// ==========================================

const findBrand = async (brandId) => {
  if (!isValidId(brandId)) {
    throwError("Invalid brand ID");
  }

  const brand = await Brand.findById(brandId);

  if (!brand) {
    throwError("Brand not found", 404);
  }

  return brand;
};

// ==========================================
// UPLOAD BRAND LOGO
// ==========================================

const uploadBrandAsset = async (file, brandSlug, brandName) => {
  return uploadImage({
    file,

    type: "brand",

    folderData: {
      brandSlug,
    },

    altText: brandName,
  });
};

// ==========================================
// GET LOGO DATABASE REFERENCE
// ==========================================

const getLogoReference = (image) => ({
  publicId: image.publicId,
  url: image.url,
});

// ==========================================
// CLEANUP FAILED UPLOAD
// ==========================================

const cleanupFailedUpload = async (uploadedLogo, saveAttempted, error) => {
  if (!uploadedLogo?.publicId) return;

  const safeToCleanup =
    !saveAttempted ||
    ["ValidationError", "VersionError", "CastError"].includes(error.name) ||
    error.code === 11000;

  if (safeToCleanup) {
    try {
      const cleaned = await cleanupImage(uploadedLogo.publicId);

      if (!cleaned) {
        console.error("Brand logo cleanup pending:", uploadedLogo.publicId);
      }
    } catch (cleanupError) {
      console.error(
        "Brand logo cleanup failed:",
        uploadedLogo.publicId,
        cleanupError.message,
      );
    }
  } else {
    // Database write outcome is uncertain.
    // Do not delete a potentially referenced image.

    console.error("Brand logo reconciliation required:", uploadedLogo.publicId);
  }
};

// ==========================================
// CLEANUP OLD BRAND LOGO
// ==========================================

const cleanupBrandAsset = async (publicId, brandSlug) => {
  if (!publicId) return true;

  const rootFolder = (process.env.CLOUDINARY_ROOT_FOLDER || "shoppers-choice")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");

  const expectedPrefix = `${rootFolder}/brands/${brandSlug}/`;

  // Only delete brand-owned Cloudinary assets.

  if (!publicId.startsWith(expectedPrefix)) {
    console.warn("Brand asset ownership requires verification:", publicId);

    return false;
  }

  // Prevent deletion if another brand references it.

  const stillReferenced = await Brand.exists({
    "brandLogo.publicId": publicId,
  });

  if (stillReferenced) {
    return false;
  }

  return cleanupImage(publicId);
};

// ==========================================
// 1. CREATE BRAND
// ==========================================

export const createBrand = async (req, res) => {
  let uploadedLogo = null;
  let saveAttempted = false;

  try {
    const data = parseRequestBody(req);

    const allowedFields = [
      "brandName",
      "brandSlug",
      "brandDescription",
      "brandStatus",
      "brandFeatured",
      "brandSortOrder",
      "brandSEO",
    ];

    if (Object.keys(data).some((key) => !allowedFields.includes(key))) {
      throwError("Invalid brand fields");
    }

    const {
      brandName,
      brandSlug,
      brandDescription = "",
      brandStatus = "Active",
      brandFeatured = false,
      brandSortOrder = 0,
      brandSEO = {},
    } = data;

    validateBrandFields({
      brandName,
      brandDescription,
      brandStatus,
      brandFeatured,
      brandSortOrder,
    });

    if (brandSlug !== undefined && typeof brandSlug !== "string") {
      throwError("Invalid brand slug");
    }

    const finalSlug =
      brandSlug === undefined
        ? generateSlug(brandName)
        : brandSlug.trim().toLowerCase();

    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(finalSlug) ||
      finalSlug.length > 150
    ) {
      throwError("Invalid brand slug format");
    }

    const normalizedSEO = normalizeBrandSEO(brandSEO);

    // Check duplicates before Cloudinary upload.

    const [existingName, existingSlug] = await Promise.all([
      Brand.exists({
        brandName: brandName.trim(),
      }).collation({
        locale: "en",
        strength: 2,
      }),

      Brand.exists({
        brandSlug: finalSlug,
      }),
    ]);

    if (existingName || existingSlug) {
      throwError("Brand name or slug already exists", 409);
    }

    // Prepare brand document.

    const brand = new Brand({
      brandName: brandName.trim(),

      brandSlug: finalSlug,

      brandDescription: brandDescription.trim(),

      brandLogo: emptyLogo(),

      brandStatus,

      brandFeatured,

      brandSortOrder,

      brandSEO: normalizedSEO,

      createdBy: req.user._id,
    });

    // Validate before uploading.

    await brand.validate();

    // Logo is optional.

    if (req.file) {
      uploadedLogo = await uploadBrandAsset(
        req.file,
        finalSlug,
        brand.brandName,
      );

      brand.brandLogo = getLogoReference(uploadedLogo);
    }

    saveAttempted = true;

    await brand.save();

    return res.status(201).json({
      success: true,

      message: "Brand created successfully",

      data: brand,

      imageProperties: uploadedLogo?.properties || null,
    });
  } catch (error) {
    await cleanupFailedUpload(uploadedLogo, saveAttempted, error);

    return handleError(res, error);
  }
};

// ==========================================
// 2. GET ALL BRANDS
// ==========================================

export const getAllBrands = async (req, res) => {
  try {
    const {
      page = "1",
      limit = "20",
      search = "",
      status,
      featured,
      sort = "latest",
    } = req.query;

    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    // Validate pagination.

    if (
      typeof page !== "string" ||
      typeof limit !== "string" ||
      !Number.isSafeInteger(pageNumber) ||
      pageNumber < 1 ||
      pageNumber > 100000 ||
      !Number.isSafeInteger(limitNumber) ||
      limitNumber < 1 ||
      limitNumber > 100
    ) {
      throwError("Invalid pagination parameters");
    }

    const filter = {};

    // Search by brand name or slug.

    if (typeof search !== "string" || search.length > 100) {
      throwError("Invalid search value");
    }

    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), "i");

      filter.$or = [
        {
          brandName: regex,
        },
        {
          brandSlug: regex,
        },
      ];
    }

    // Filter by status.

    if (status !== undefined) {
      if (!BRAND_STATUSES.includes(status)) {
        throwError("Invalid brand status");
      }

      filter.brandStatus = status;
    }

    // Filter featured brands.

    if (featured !== undefined) {
      if (!["true", "false"].includes(featured)) {
        throwError("Invalid featured filter");
      }

      filter.brandFeatured = featured === "true";
    }

    // Sorting.

    const sortOptions = {
      latest: {
        createdAt: -1,
        _id: -1,
      },

      oldest: {
        createdAt: 1,
        _id: 1,
      },

      name: {
        brandName: 1,
        _id: 1,
      },

      sortOrder: {
        brandSortOrder: 1,
        _id: 1,
      },
    };

    if (typeof sort !== "string" || !Object.hasOwn(sortOptions, sort)) {
      throwError("Invalid sorting option");
    }

    const skip = (pageNumber - 1) * limitNumber;

    const [brands, total] = await Promise.all([
      Brand.find(filter)
        .sort(sortOptions[sort])
        .skip(skip)
        .limit(limitNumber)
        .select("-__v")
        .lean(),

      Brand.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,

      message: "Brands fetched successfully",

      data: brands,

      pagination: {
        page: pageNumber,

        limit: limitNumber,

        total,

        totalPages: Math.ceil(total / limitNumber),

        hasNextPage: pageNumber * limitNumber < total,

        hasPreviousPage: pageNumber > 1,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 3. GET BRAND BY ID
// ==========================================

export const getBrandById = async (req, res) => {
  try {
    const { brandId } = req.params;

    if (!isValidId(brandId)) {
      throwError("Invalid brand ID");
    }

    const brand = await Brand.findById(brandId).select("-__v").lean();

    if (!brand) {
      throwError("Brand not found", 404);
    }

    // Product statistics grouped by status.

    const productStats = await Product.aggregate([
      {
        $match: {
          productBrand: brand._id,
        },
      },

      {
        $group: {
          _id: "$productStatus",
          count: {
            $sum: 1,
          },
        },
      },
    ]);

    const stats = {
      totalProducts: 0,
      activeProducts: 0,
      inactiveProducts: 0,
      draftProducts: 0,
      archivedProducts: 0,
    };

    const statusMap = {
      Active: "activeProducts",
      Inactive: "inactiveProducts",
      Draft: "draftProducts",
      Archived: "archivedProducts",
    };

    for (const item of productStats) {
      stats.totalProducts += item.count;

      if (Object.hasOwn(statusMap, item._id)) {
        stats[statusMap[item._id]] = item.count;
      }
    }

    return res.status(200).json({
      success: true,

      message: "Brand fetched successfully",

      data: {
        ...brand,

        productStats: stats,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 4. EDIT BRAND
// ==========================================

export const editBrand = async (req, res) => {
  let uploadedLogo = null;
  let saveAttempted = false;

  try {
    const { brandId } = req.params;

    const data = parseRequestBody(req);

    const keys = Object.keys(data);

    if (
      (!keys.length && !req.file) ||
      keys.some((key) => !EDITABLE_FIELDS.includes(key))
    ) {
      throwError("Invalid or restricted brand update fields");
    }

    validateBrandFields(data);

    const brand = await findBrand(brandId);

    const oldPublicId = brand.brandLogo?.publicId;

    // Check duplicate brand name.

    if (Object.hasOwn(data, "brandName")) {
      const duplicateName = await Brand.exists({
        _id: {
          $ne: brand._id,
        },

        brandName: data.brandName.trim(),
      }).collation({
        locale: "en",
        strength: 2,
      });

      if (duplicateName) {
        throwError("Brand name already exists", 409);
      }
    }

    // Update basic fields.

    for (const key of keys) {
      if (key === "brandSEO") continue;

      brand[key] = typeof data[key] === "string" ? data[key].trim() : data[key];
    }

    // Partial SEO update.

    if (Object.hasOwn(data, "brandSEO")) {
      if (!isObject(data.brandSEO)) {
        throwError("Invalid brand SEO");
      }

      const existingSEO = {
        metaTitle: brand.brandSEO?.metaTitle || "",

        metaDescription: brand.brandSEO?.metaDescription || "",
      };

      brand.brandSEO = normalizeBrandSEO({
        ...existingSEO,
        ...data.brandSEO,
      });
    }

    brand.updatedBy = req.user._id;

    // Validate before uploading new logo.

    await brand.validate();

    // Upload new logo if provided.

    if (req.file) {
      uploadedLogo = await uploadBrandAsset(
        req.file,

        brand.brandSlug,

        brand.brandName,
      );

      brand.brandLogo = getLogoReference(uploadedLogo);
    }

    saveAttempted = true;

    await brand.save();

    // Remove old logo after successful save.

    let cleanupPending = false;

    if (uploadedLogo && oldPublicId && oldPublicId !== uploadedLogo.publicId) {
      try {
        cleanupPending = !(await cleanupBrandAsset(
          oldPublicId,
          brand.brandSlug,
        ));
      } catch (cleanupError) {
        cleanupPending = true;

        console.error(
          "Brand logo cleanup pending:",
          oldPublicId,
          cleanupError.message,
        );
      }
    }

    return res.status(200).json({
      success: true,

      message: "Brand updated successfully",

      data: brand,

      imageProperties: uploadedLogo?.properties || null,

      cleanupPending,
    });
  } catch (error) {
    await cleanupFailedUpload(uploadedLogo, saveAttempted, error);

    return handleError(res, error);
  }
};

// ==========================================
// 5. UPDATE BRAND STATUS
// ==========================================

export const updateBrandStatus = async (req, res) => {
  try {
    const { brandId } = req.params;

    const body = req.body || {};

    if (
      !isObject(body) ||
      Object.keys(body).some((key) => key !== "brandStatus")
    ) {
      throwError("Invalid brand status fields");
    }

    const { brandStatus } = body;

    if (!BRAND_STATUSES.includes(brandStatus)) {
      throwError("Invalid brand status");
    }

    const brand = await findBrand(brandId);

    // No status change required.

    if (brand.brandStatus === brandStatus) {
      return res.status(200).json({
        success: true,

        message: "No status changes required",

        data: brand,
      });
    }

    // Prevent deactivation while active products
    // are associated with the brand.

    if (brandStatus === "Inactive") {
      const activeProduct = await Product.exists({
        productBrand: brand._id,

        productStatus: "Active",
      });

      if (activeProduct) {
        throwError(
          "Cannot deactivate brand while active products are associated with it",
          409,
        );
      }
    }

    brand.brandStatus = brandStatus;

    brand.updatedBy = req.user._id;

    await brand.save();

    return res.status(200).json({
      success: true,

      message: "Brand status updated successfully",

      data: brand,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 6. UPLOAD OR REPLACE BRAND LOGO
// ==========================================

export const uploadBrandLogo = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,

      message: "Brand logo is required",
    });
  }

  const body = req.body || {};

  if (!isObject(body) || Object.keys(body).length > 0) {
    return res.status(400).json({
      success: false,

      message: "Only brand logo is allowed",
    });
  }

  // Reuse existing brand editing logic.

  return editBrand(req, res);
};

// ==========================================
// 7. DELETE BRAND LOGO
// ==========================================

export const deleteBrandLogo = async (req, res) => {
  try {
    const { brandId } = req.params;

    const brand = await findBrand(brandId);

    const oldPublicId = brand.brandLogo?.publicId;

    if (!oldPublicId) {
      return res.status(200).json({
        success: true,

        message: "Brand has no logo",

        data: {
          brandId: brand._id,

          brandLogo: brand.brandLogo,

          cleanupPending: false,
        },
      });
    }

    // Remove database reference first.

    brand.brandLogo = emptyLogo();

    brand.updatedBy = req.user._id;

    await brand.save();

    // Remove Cloudinary asset after database save.

    let cleanupPending = false;

    try {
      cleanupPending = !(await cleanupBrandAsset(oldPublicId, brand.brandSlug));
    } catch (cleanupError) {
      cleanupPending = true;

      console.error(
        "Brand logo cleanup pending:",
        oldPublicId,
        cleanupError.message,
      );
    }

    return res.status(200).json({
      success: true,

      message: "Brand logo removed successfully",

      data: {
        brandId: brand._id,

        brandLogo: brand.brandLogo,

        cleanupPending,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};
