import mongoose from "mongoose";

import Category from "../models/categoryModel.js";
import Attribute from "../models/attributeModel.js";
import Product from "../models/productModel.js";
import ProductVariant from "../models/productVariantModel.js";

import { uploadImage, cleanupImage } from "../services/imageService.js";

// ==========================================
// CONSTANTS
// ==========================================

const CATEGORY_STATUSES = ["Active", "Inactive"];

const OPTION_TYPES = ["Select", "MultiSelect", "Color"];

const VARIANT_TYPES = ["Select", "Color", "Number", "Boolean"];

const EDITABLE_FIELDS = [
  "categoryName",
  "categoryDescription",
  "categorySortOrder",
  "categoryFeatured",
  "categorySEO",
  "altText",
];

const ATTRIBUTE_FIELDS = `
  attributeName
  attributeCode
  attributeType
  attributeOptions
  attributeUnit
  attributeMin
  attributeMax
  isFilterable
  isVariantAttribute
  attributeStatus
`;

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

const emptyImage = () => ({
  publicId: "",
  url: "",
  altText: "",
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
      message: "Category name or slug already exists",
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: "Category validation failed",
      errors: Object.values(error.errors).map((item) => item.message),
    });
  }

  if (error.name === "VersionError") {
    return res.status(409).json({
      success: false,
      message: "Category was modified by another user. Please try again",
    });
  }

  if (error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid category data",
    });
  }

  console.error("Category controller error:", error.name, error.code);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};

// ==========================================
// PARSE MULTIPART AND JSON BODY
// ==========================================

// Multer receives form-data fields as strings.
// Convert them into their actual data types.

const parseRequestBody = (req) => {
  const body = req.body ?? {};

  if (!isObject(body)) {
    throwError("Invalid request body");
  }

  const data = { ...body };

  const jsonFields = ["categoryAttributes", "categorySEO"];

  for (const field of jsonFields) {
    if (typeof data[field] === "string") {
      try {
        data[field] = JSON.parse(data[field]);
      } catch {
        throwError(`Invalid JSON in ${field}`);
      }
    }
  }

  if (typeof data.categoryFeatured === "string") {
    if (!["true", "false"].includes(data.categoryFeatured)) {
      throwError("Invalid category featured value");
    }

    data.categoryFeatured = data.categoryFeatured === "true";
  }

  if (typeof data.categorySortOrder === "string") {
    if (!/^\d+$/.test(data.categorySortOrder)) {
      throwError("Invalid category sort order");
    }

    data.categorySortOrder = Number(data.categorySortOrder);
  }

  if (data.parentCategory === "" || data.parentCategory === "null") {
    data.parentCategory = null;
  }

  return data;
};

// ==========================================
// VALIDATE BASIC CATEGORY FIELDS
// ==========================================

const validateCategoryFields = (data) => {
  if (Object.hasOwn(data, "categoryName")) {
    if (
      typeof data.categoryName !== "string" ||
      data.categoryName.trim().length < 2 ||
      data.categoryName.trim().length > 100
    ) {
      throwError("Invalid category name");
    }
  }

  if (Object.hasOwn(data, "categoryDescription")) {
    if (
      typeof data.categoryDescription !== "string" ||
      data.categoryDescription.trim().length > 2000
    ) {
      throwError("Invalid category description");
    }
  }

  if (Object.hasOwn(data, "categoryStatus")) {
    if (!CATEGORY_STATUSES.includes(data.categoryStatus)) {
      throwError("Invalid category status");
    }
  }

  if (Object.hasOwn(data, "categorySortOrder")) {
    if (
      !Number.isSafeInteger(data.categorySortOrder) ||
      data.categorySortOrder < 0
    ) {
      throwError("Invalid category sort order");
    }
  }

  if (Object.hasOwn(data, "categoryFeatured")) {
    if (typeof data.categoryFeatured !== "boolean") {
      throwError("Invalid category featured value");
    }
  }

  if (Object.hasOwn(data, "altText")) {
    if (typeof data.altText !== "string" || data.altText.trim().length > 200) {
      throwError("Invalid image alt text");
    }
  }
};

// ==========================================
// NORMALIZE CATEGORY SEO
// ==========================================

const normalizeCategorySEO = (seo) => {
  if (!isObject(seo)) {
    throwError("Invalid category SEO");
  }

  const { metaTitle = "", metaDescription = "", metaKeywords = [] } = seo;

  if (typeof metaTitle !== "string" || metaTitle.length > 160) {
    throwError("Invalid SEO meta title");
  }

  if (typeof metaDescription !== "string" || metaDescription.length > 320) {
    throwError("Invalid SEO meta description");
  }

  if (
    !Array.isArray(metaKeywords) ||
    metaKeywords.length > 30 ||
    !metaKeywords.every(
      (keyword) =>
        typeof keyword === "string" &&
        keyword.trim().length > 0 &&
        keyword.trim().length <= 100,
    )
  ) {
    throwError("Invalid SEO keywords");
  }

  return {
    metaTitle: metaTitle.trim(),

    metaDescription: metaDescription.trim(),

    metaKeywords: [
      ...new Set(metaKeywords.map((keyword) => keyword.trim().toLowerCase())),
    ],
  };
};

// ==========================================
// GET CATEGORY DOCUMENT
// ==========================================

const findCategory = async (categoryId) => {
  if (!isValidId(categoryId)) {
    throwError("Invalid category ID");
  }

  const category = await Category.findById(categoryId);

  if (!category) {
    throwError("Category not found", 404);
  }

  return category;
};

// ==========================================
// CHECK ACTIVE CATEGORY ANCESTORS
// ==========================================

const ensureActiveAncestors = async (ancestorIds) => {
  if (!ancestorIds.length) return;

  const activeCount = await Category.countDocuments({
    _id: {
      $in: ancestorIds,
    },

    categoryStatus: "Active",
  });

  if (activeCount !== ancestorIds.length) {
    throwError("All parent categories must be active", 409);
  }
};

// ==========================================
// GENERATE CATEGORY HIERARCHY
// ==========================================

const generateCategoryHierarchy = async (parentCategory, categoryStatus) => {
  if (parentCategory === null) {
    return {
      parentCategory: null,
      categoryAncestors: [],
    };
  }

  if (!isValidId(parentCategory)) {
    throwError("Invalid parent category ID");
  }

  const parent = await Category.findById(parentCategory).select(
    "categoryAncestors categoryStatus",
  );

  if (!parent) {
    throwError("Parent category not found", 404);
  }

  const categoryAncestors = [...parent.categoryAncestors, parent._id];

  if (categoryAncestors.length > 5) {
    throwError("Maximum category hierarchy depth exceeded");
  }

  if (categoryStatus === "Active") {
    await ensureActiveAncestors(categoryAncestors);
  }

  return {
    parentCategory: parent._id,
    categoryAncestors,
  };
};

// ==========================================
// VALIDATE CATEGORY ATTRIBUTE CONFIGURATION
// ==========================================

const normalizeCategoryAttributes = async (categoryAttributes) => {
  if (!Array.isArray(categoryAttributes) || categoryAttributes.length > 50) {
    throwError("Category attributes must contain maximum 50 attributes");
  }

  if (!categoryAttributes.length) {
    return [];
  }

  const attributeIds = [];

  for (const item of categoryAttributes) {
    if (!isObject(item) || !isValidId(item.attributeId)) {
      throwError("Invalid attribute ID");
    }

    attributeIds.push(new mongoose.Types.ObjectId(item.attributeId).toString());
  }

  if (new Set(attributeIds).size !== attributeIds.length) {
    throwError("Duplicate category attributes are not allowed");
  }

  const attributes = await Attribute.find({
    _id: {
      $in: attributeIds,
    },
  }).lean();

  const attributeMap = new Map(
    attributes.map((attribute) => [String(attribute._id), attribute]),
  );

  const normalizedAttributes = [];

  let variantCount = 0;

  for (const item of categoryAttributes) {
    const {
      attributeId,
      isRequired = false,
      isFilterable = true,
      isVariantAttribute = false,
      allowedOptions = [],
      sortOrder = 0,
    } = item;

    const normalizedId = new mongoose.Types.ObjectId(attributeId).toString();

    const attribute = attributeMap.get(normalizedId);

    if (!attribute) {
      throwError(`Attribute ${attributeId} does not exist`);
    }

    if (attribute.attributeStatus !== "Active") {
      throwError(`${attribute.attributeName} is inactive`, 409);
    }

    if (
      typeof isRequired !== "boolean" ||
      typeof isFilterable !== "boolean" ||
      typeof isVariantAttribute !== "boolean"
    ) {
      throwError(`Invalid configuration for ${attribute.attributeName}`);
    }

    if (!Number.isSafeInteger(sortOrder) || sortOrder < 0) {
      throwError("Invalid attribute sort order");
    }

    if (isFilterable && !attribute.isFilterable) {
      throwError(`${attribute.attributeName} does not support filtering`);
    }

    if (
      isVariantAttribute &&
      (!attribute.isVariantAttribute ||
        !VARIANT_TYPES.includes(attribute.attributeType))
    ) {
      throwError(`${attribute.attributeName} cannot be used for variants`);
    }

    if (isVariantAttribute) {
      variantCount += 1;
    }

    if (
      !Array.isArray(allowedOptions) ||
      allowedOptions.length > 500 ||
      !allowedOptions.every(
        (option) =>
          typeof option === "string" &&
          option.trim().length > 0 &&
          option.trim().length <= 100,
      )
    ) {
      throwError(`Invalid allowed options for ${attribute.attributeName}`);
    }

    let normalizedOptions = allowedOptions.map((option) =>
      option.trim().toLowerCase(),
    );

    if (new Set(normalizedOptions).size !== normalizedOptions.length) {
      throwError(`Duplicate options for ${attribute.attributeName}`);
    }

    if (
      !OPTION_TYPES.includes(attribute.attributeType) &&
      normalizedOptions.length > 0
    ) {
      throwError(
        `${attribute.attributeName} does not support predefined options`,
      );
    }

    const activeOptions = new Map(
      attribute.attributeOptions
        .filter((option) => option.isActive)
        .map((option) => [option.value.trim().toLowerCase(), option.value]),
    );

    if (
      OPTION_TYPES.includes(attribute.attributeType) &&
      activeOptions.size === 0
    ) {
      throwError(`${attribute.attributeName} has no active options`, 409);
    }

    for (const option of normalizedOptions) {
      if (!activeOptions.has(option)) {
        throwError(
          `Option "${option}" is invalid or inactive for ${attribute.attributeName}`,
        );
      }
    }

    normalizedOptions = normalizedOptions.map((option) =>
      activeOptions.get(option),
    );

    normalizedAttributes.push({
      attributeId: attribute._id,
      isRequired,
      isFilterable,
      isVariantAttribute,
      allowedOptions: normalizedOptions,
      sortOrder,
    });
  }

  if (variantCount > 5) {
    throwError("Maximum 5 variant attributes are allowed");
  }

  return normalizedAttributes.sort((a, b) => a.sortOrder - b.sortOrder);
};

// ==========================================
// CATEGORY IMAGE HELPERS
// ==========================================

const uploadCategoryAsset = async (file, categorySlug, altText) => {
  return uploadImage({
    file,

    type: "category",

    folderData: {
      categorySlug,
    },

    altText,
  });
};

const getImageReference = (image) => ({
  publicId: image.publicId,
  url: image.url,
  altText: image.altText,
});

// Cleanup newly uploaded image when a
// database write fails with a known outcome.

const cleanupFailedUpload = async (uploadedImage, saveAttempted, error) => {
  if (!uploadedImage?.publicId) return;

  const safeToCleanup =
    !saveAttempted ||
    ["ValidationError", "VersionError", "CastError"].includes(error.name) ||
    error.code === 11000;

  if (safeToCleanup) {
    await cleanupImage(uploadedImage.publicId);
  } else {
    console.error(
      "Category image reconciliation required:",
      uploadedImage.publicId,
    );
  }
};

// Only delete category-owned assets.
// Legacy or externally supplied images
// require manual ownership verification.

const cleanupCategoryAsset = async (publicId, categorySlug) => {
  if (!publicId) return true;

  const rootFolder = (process.env.CLOUDINARY_ROOT_FOLDER || "shoppers-choice")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");

  const expectedPrefix = `${rootFolder}/categories/${categorySlug}/`;

  if (!publicId.startsWith(expectedPrefix)) {
    console.warn("Category asset ownership requires verification:", publicId);

    return false;
  }

  const stillReferenced = await Category.exists({
    "categoryImage.publicId": publicId,
  });

  if (stillReferenced) {
    return false;
  }

  return cleanupImage(publicId);
};

// ==========================================
// 1. CREATE CATEGORY WITH IMAGE
// ==========================================

export const createCategory = async (req, res) => {
  let uploadedImage = null;
  let saveAttempted = false;

  try {
    const data = parseRequestBody(req);

    const allowedFields = [
      "categoryName",
      "categorySlug",
      "categoryDescription",
      "parentCategory",
      "categoryAttributes",
      "categoryStatus",
      "categorySortOrder",
      "categoryFeatured",
      "categorySEO",
      "altText",
    ];

    if (Object.keys(data).some((key) => !allowedFields.includes(key))) {
      throwError("Invalid category fields");
    }

    const {
      categoryName,
      categorySlug,

      categoryDescription = "",

      parentCategory = null,

      categoryAttributes = [],

      categoryStatus = "Active",

      categorySortOrder = 0,

      categoryFeatured = false,

      categorySEO = {},

      altText = categoryName,
    } = data;

    validateCategoryFields({
      categoryName,
      categoryDescription,
      categoryStatus,
      categorySortOrder,
      categoryFeatured,
      altText,
    });

    if (categorySlug !== undefined && typeof categorySlug !== "string") {
      throwError("Invalid category slug");
    }

    const finalSlug =
      categorySlug === undefined
        ? generateSlug(categoryName)
        : categorySlug.trim().toLowerCase();

    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(finalSlug) ||
      finalSlug.length > 150
    ) {
      throwError("Invalid category slug format");
    }

    const hierarchy = await generateCategoryHierarchy(
      parentCategory,
      categoryStatus,
    );

    const normalizedAttributes =
      await normalizeCategoryAttributes(categoryAttributes);

    const normalizedSEO = normalizeCategorySEO(categorySEO);

    // Check duplicates before uploading image.

    const [existingSlug, existingName] = await Promise.all([
      Category.exists({
        categorySlug: finalSlug,
      }),

      Category.exists({
        categoryName: categoryName.trim(),

        parentCategory: hierarchy.parentCategory,
      }).collation({
        locale: "en",
        strength: 2,
      }),
    ]);

    if (existingSlug || existingName) {
      throwError("Category name or slug already exists", 409);
    }

    // Prepare category document.

    const category = new Category({
      categoryName: categoryName.trim(),

      categorySlug: finalSlug,

      categoryDescription: categoryDescription.trim(),

      categoryImage: emptyImage(),

      parentCategory: hierarchy.parentCategory,

      categoryAncestors: hierarchy.categoryAncestors,

      categoryAttributes: normalizedAttributes,

      categoryStatus,
      categorySortOrder,
      categoryFeatured,

      categorySEO: normalizedSEO,

      createdBy: req.user._id,
    });

    // Validate model before Cloudinary upload.

    await category.validate();

    // Optional category image.

    if (req.file) {
      uploadedImage = await uploadCategoryAsset(req.file, finalSlug, altText);

      category.categoryImage = getImageReference(uploadedImage);
    }

    saveAttempted = true;

    await category.save();

    return res.status(201).json({
      success: true,

      message: "Category created successfully",

      data: category,

      imageProperties: uploadedImage?.properties || null,
    });
  } catch (error) {
    await cleanupFailedUpload(uploadedImage, saveAttempted, error);

    return handleError(res, error);
  }
};

// ==========================================
// 2. GET ALL CATEGORIES
// ==========================================

export const getAllCategories = async (req, res) => {
  try {
    const {
      page = "1",
      limit = "20",
      search = "",
      status,
      parentCategory,
      ancestorId,
      featured,
      sort = "latest",
    } = req.query;

    const pageNumber = Number(page);
    const limitNumber = Number(limit);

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

    if (typeof search !== "string" || search.length > 100) {
      throwError("Invalid search value");
    }

    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), "i");

      filter.$or = [{ categoryName: regex }, { categorySlug: regex }];
    }

    if (status !== undefined) {
      if (!CATEGORY_STATUSES.includes(status)) {
        throwError("Invalid category status");
      }

      filter.categoryStatus = status;
    }

    if (parentCategory !== undefined) {
      if (parentCategory === "null") {
        filter.parentCategory = null;
      } else {
        if (!isValidId(parentCategory)) {
          throwError("Invalid parent category ID");
        }

        filter.parentCategory = parentCategory;
      }
    }

    if (ancestorId !== undefined) {
      if (!isValidId(ancestorId)) {
        throwError("Invalid ancestor category ID");
      }

      filter.categoryAncestors = ancestorId;
    }

    if (featured !== undefined) {
      if (!["true", "false"].includes(featured)) {
        throwError("Invalid featured filter");
      }

      filter.categoryFeatured = featured === "true";
    }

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
        categoryName: 1,
        _id: 1,
      },

      sortOrder: {
        categorySortOrder: 1,
        _id: 1,
      },
    };

    if (typeof sort !== "string" || !Object.hasOwn(sortOptions, sort)) {
      throwError("Invalid sorting option");
    }

    const skip = (pageNumber - 1) * limitNumber;

    const [categories, total] = await Promise.all([
      Category.find(filter)
        .populate("parentCategory", "categoryName categorySlug categoryStatus")
        .sort(sortOptions[sort])
        .skip(skip)
        .limit(limitNumber)
        .select("-__v")
        .lean(),

      Category.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,

      message: "Categories fetched successfully",

      data: categories,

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
// 3. GET CATEGORY TREE
// ==========================================

export const getCategoryTree = async (req, res) => {
  try {
    const { status } = req.query;

    const filter = {};

    if (status !== undefined) {
      if (!CATEGORY_STATUSES.includes(status)) {
        throwError("Invalid category status");
      }

      filter.categoryStatus = status;
    }

    const categories = await Category.find(filter)
      .select(
        `
        categoryName
        categorySlug
        categoryImage
        parentCategory
        categoryStatus
        categoryFeatured
        categorySortOrder
      `,
      )
      .sort({
        categorySortOrder: 1,
        categoryName: 1,
        _id: 1,
      })
      .limit(5001)
      .lean();

    if (categories.length > 5000) {
      throwError("Category tree is too large. Use paginated listing", 409);
    }

    const categoryMap = new Map();

    const roots = [];
    const unmatchedCategories = [];

    for (const category of categories) {
      categoryMap.set(String(category._id), {
        ...category,
        children: [],
      });
    }

    for (const category of categories) {
      const node = categoryMap.get(String(category._id));

      if (!category.parentCategory) {
        roots.push(node);
        continue;
      }

      const parent = categoryMap.get(String(category.parentCategory));

      if (parent) {
        parent.children.push(node);
      } else {
        unmatchedCategories.push(node);
      }
    }

    return res.status(200).json({
      success: true,

      message: "Category tree fetched successfully",

      totalCategories: categories.length,

      data: roots,

      unmatchedCategories,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 4. GET CATEGORY BY ID
// ==========================================

export const getCategoryById = async (req, res) => {
  try {
    const { categoryId } = req.params;

    if (!isValidId(categoryId)) {
      throwError("Invalid category ID");
    }

    const category = await Category.findById(categoryId)
      .populate("parentCategory", "categoryName categorySlug categoryStatus")
      .populate("categoryAncestors", "categoryName categorySlug categoryStatus")
      .populate("categoryAttributes.attributeId", ATTRIBUTE_FIELDS)
      .select("-__v")
      .lean();

    if (!category) {
      throwError("Category not found", 404);
    }

    const [subCategoryCount, productCount] = await Promise.all([
      Category.countDocuments({
        parentCategory: categoryId,
      }),

      Product.countDocuments({
        productCategory: categoryId,
      }),
    ]);

    return res.status(200).json({
      success: true,

      message: "Category fetched successfully",

      data: {
        ...category,

        subCategoryCount,
        productCount,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 5. EDIT CATEGORY WITH OPTIONAL IMAGE
// ==========================================

export const editCategory = async (req, res) => {
  let uploadedImage = null;
  let saveAttempted = false;

  try {
    const { categoryId } = req.params;

    const data = parseRequestBody(req);

    const keys = Object.keys(data);

    if (
      (!keys.length && !req.file) ||
      keys.some((key) => !EDITABLE_FIELDS.includes(key))
    ) {
      throwError("Invalid or restricted category update fields");
    }

    validateCategoryFields(data);

    const category = await findCategory(categoryId);

    const oldPublicId = category.categoryImage?.publicId;

    // Check duplicate category name.

    if (Object.hasOwn(data, "categoryName")) {
      const duplicateName = await Category.exists({
        _id: {
          $ne: category._id,
        },

        categoryName: data.categoryName.trim(),

        parentCategory: category.parentCategory,
      }).collation({
        locale: "en",
        strength: 2,
      });

      if (duplicateName) {
        throwError("Category name already exists under this parent", 409);
      }
    }

    // Update basic fields.

    for (const key of keys) {
      if (key === "categorySEO" || key === "altText") {
        continue;
      }

      category[key] = data[key];
    }

    // Partial SEO update.

    if (Object.hasOwn(data, "categorySEO")) {
      if (!isObject(data.categorySEO)) {
        throwError("Invalid category SEO");
      }

      const existingSEO = {
        metaTitle: category.categorySEO?.metaTitle || "",

        metaDescription: category.categorySEO?.metaDescription || "",

        metaKeywords: category.categorySEO?.metaKeywords || [],
      };

      category.categorySEO = normalizeCategorySEO({
        ...existingSEO,
        ...data.categorySEO,
      });
    }

    // Update alt text without image upload.

    if (!req.file && Object.hasOwn(data, "altText")) {
      if (!oldPublicId) {
        throwError("Category has no image", 409);
      }

      category.categoryImage.altText = data.altText.trim();
    }

    category.updatedBy = req.user._id;

    // Validate before uploading image.

    await category.validate();

    // Replace image if a new file is provided.

    if (req.file) {
      uploadedImage = await uploadCategoryAsset(
        req.file,

        category.categorySlug,

        data.altText ?? category.categoryName,
      );

      category.categoryImage = getImageReference(uploadedImage);
    }

    saveAttempted = true;

    await category.save();

    // Delete previous image after successful save.

    let cleanupPending = false;

    if (
      uploadedImage &&
      oldPublicId &&
      oldPublicId !== uploadedImage.publicId
    ) {
      try {
        cleanupPending = !(await cleanupCategoryAsset(
          oldPublicId,
          category.categorySlug,
        ));
      } catch (cleanupError) {
        cleanupPending = true;

        console.error(
          "Category image cleanup pending:",
          oldPublicId,
          cleanupError.message,
        );
      }
    }

    return res.status(200).json({
      success: true,

      message: "Category updated successfully",

      data: category,

      imageProperties: uploadedImage?.properties || null,

      cleanupPending,
    });
  } catch (error) {
    await cleanupFailedUpload(uploadedImage, saveAttempted, error);

    return handleError(res, error);
  }
};

// ==========================================
// 6. UPDATE CATEGORY STATUS
// ==========================================

export const updateCategoryStatus = async (req, res) => {
  try {
    const { categoryId } = req.params;

    const { categoryStatus } = req.body || {};

    if (!CATEGORY_STATUSES.includes(categoryStatus)) {
      throwError("Invalid category status");
    }

    const category = await findCategory(categoryId);

    if (category.categoryStatus === categoryStatus) {
      return res.status(200).json({
        success: true,

        message: "No status changes required",

        data: category,
      });
    }

    // Validate ancestors before activation.

    if (categoryStatus === "Active") {
      await ensureActiveAncestors(category.categoryAncestors);

      await normalizeCategoryAttributes(
        category.categoryAttributes.map((item) => item.toObject()),
      );
    }

    // Prevent unsafe deactivation.

    if (categoryStatus === "Inactive") {
      const [activeDescendant, activeProduct] = await Promise.all([
        Category.exists({
          categoryAncestors: category._id,

          categoryStatus: "Active",
        }),

        Product.exists({
          productStatus: "Active",

          $or: [
            {
              productCategory: category._id,
            },

            {
              productCategoryAncestors: category._id,
            },
          ],
        }),
      ]);

      if (activeDescendant) {
        throwError("Deactivate all active subcategories first", 409);
      }

      if (activeProduct) {
        throwError("Category contains active products", 409);
      }
    }

    category.categoryStatus = categoryStatus;

    category.updatedBy = req.user._id;

    await category.save();

    return res.status(200).json({
      success: true,

      message: "Category status updated successfully",

      data: category,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// CHECK VARIANT DEPENDENCIES
// ==========================================

const hasVariantDependency = async (categoryId, filter) => {
  const result = await ProductVariant.aggregate([
    {
      $match: filter,
    },
    {
      $lookup: {
        from: Product.collection.name,
        localField: "productId",
        foreignField: "_id",
        as: "product",
      },
    },
    {
      $match: {
        "product.productCategory": new mongoose.Types.ObjectId(categoryId),
      },
    },
    {
      $limit: 1,
    },
    {
      $project: {
        _id: 1,
      },
    },
  ]);

  return result.length > 0;
};

// ==========================================
// CHECK ATTRIBUTE USAGE
// ==========================================

const isAttributeUsed = async (categoryId, attributeId) => {
  const id = new mongoose.Types.ObjectId(attributeId);

  const productExists = await Product.exists({
    productCategory: categoryId,

    $or: [
      {
        "productAttributes.attributeId": id,
      },
      {
        productVariantAttributes: id,
      },
      {
        "productAttributeImages.attributeId": id,
      },
      {
        productImageAttributePriority: id,
      },
    ],
  });

  if (productExists) return true;

  return hasVariantDependency(categoryId, {
    "variantAttributes.attributeId": id,
  });
};

// ==========================================
// CHECK RESTRICTED OPTION USAGE
// ==========================================

const hasRestrictedOptionDependency = async (
  categoryId,
  attributeId,
  allowedOptions,
) => {
  const id = new mongoose.Types.ObjectId(attributeId);

  const invalidValues = [
    { value: { $nin: allowedOptions } },
    { value: { $elemMatch: { $nin: allowedOptions } } },
  ];

  const productExists = await Product.exists({
    productCategory: categoryId,

    $or: [
      {
        productAttributes: {
          $elemMatch: {
            attributeId: id,
            $or: invalidValues,
          },
        },
      },
      {
        productAttributeImages: {
          $elemMatch: {
            attributeId: id,

            attributeValue: {
              $nin: allowedOptions,
            },
          },
        },
      },
    ],
  });

  if (productExists) return true;

  return hasVariantDependency(categoryId, {
    variantAttributes: {
      $elemMatch: {
        attributeId: id,
        $or: invalidValues,
      },
    },
  });
};

// ==========================================
// CHECK MISSING REQUIRED ATTRIBUTES
// ==========================================

const hasMissingRequiredAttribute = async (categoryId, mapping) => {
  const attributeId = new mongoose.Types.ObjectId(mapping.attributeId);

  const missingProduct = await Product.exists({
    productCategory: categoryId,
    productAttributes: { $not: { $elemMatch: { attributeId } } },
    ...(mapping.isVariantAttribute
      ? { productVariantAttributes: { $ne: attributeId } }
      : {}),
  });

  if (missingProduct) return true;
  if (!mapping.isVariantAttribute) return false;

  // Only check variants of products that selected this dimension.
  const result = await ProductVariant.aggregate([
    { $match: { variantAttributes: { $not: { $elemMatch: { attributeId } } } } },
    { $lookup: { from: Product.collection.name, localField: "productId", foreignField: "_id", as: "product" } },
    { $match: { product: { $elemMatch: {
      productCategory: new mongoose.Types.ObjectId(categoryId),
      productVariantAttributes: attributeId,
    } } } },
    { $limit: 1 },
  ]);
  return result.length > 0;
};

// ==========================================
// PROTECT EXISTING PRODUCT CONFIGURATION
// ==========================================

const protectExistingProducts = async (category, newAttributes) => {
  const categoryId = category._id;

  const existingProduct = await Product.exists({
    productCategory: categoryId,
  });

  if (!existingProduct) return;

  const oldAttributeMap = new Map(
    category.categoryAttributes.map((item) => [String(item.attributeId), item]),
  );

  const newAttributeMap = new Map(
    newAttributes.map((item) => [String(item.attributeId), item]),
  );

  // ========================================
  // CHECK EXISTING ATTRIBUTES
  // ========================================

  for (const oldItem of category.categoryAttributes) {
    const attributeId = String(oldItem.attributeId);

    const newItem = newAttributeMap.get(attributeId);

    // --------------------------------------
    // REMOVE ATTRIBUTE
    // --------------------------------------

    if (!newItem) {
      const isUsed = await isAttributeUsed(categoryId, attributeId);

      if (isUsed) {
        throwError(
          `Cannot remove attribute ${attributeId} because it is used by existing products or variants`,
          409,
        );
      }

      continue;
    }

    // --------------------------------------
    // CHANGE VARIANT CONFIGURATION
    // --------------------------------------

    if (oldItem.isVariantAttribute && !newItem.isVariantAttribute) {
      const id = new mongoose.Types.ObjectId(attributeId);
      const isUsed = await Product.exists({
        productCategory: categoryId,
        $or: [
          { productVariantAttributes: id },
          { "productAttributeImages.attributeId": id },
          { productImageAttributePriority: id },
        ],
      }) || await hasVariantDependency(categoryId, {
        "variantAttributes.attributeId": id,
      });

      if (isUsed) {
        throwError(
          "Cannot change variant configuration while the attribute is in use",
          409,
        );
      }
    }

    // --------------------------------------
    // MAKE ATTRIBUTE REQUIRED
    // --------------------------------------

    if (
      newItem.isRequired &&
      (!oldItem.isRequired ||
        oldItem.isVariantAttribute !== newItem.isVariantAttribute)
    ) {
      const isMissing = await hasMissingRequiredAttribute(categoryId, newItem);

      if (isMissing) {
        throwError(
          "Existing products are missing this required attribute",
          409,
        );
      }
    }

    // --------------------------------------
    // CHANGE ALLOWED OPTIONS
    // --------------------------------------

    const newOptions = new Set(newItem.allowedOptions);

    // Recheck every restricted mapping, including pre-existing inconsistencies.
    const optionsRestricted = newOptions.size > 0;

    if (optionsRestricted) {
      const restrictedOptionsUsed = await hasRestrictedOptionDependency(
        categoryId,
        attributeId,
        [...newOptions],
      );

      if (restrictedOptionsUsed) {
        throwError(
          "Cannot remove options that are used by existing products or variants",
          409,
        );
      }
    }
  }

  // ========================================
  // CHECK NEW ATTRIBUTES
  // ========================================

  for (const newItem of newAttributes) {
    const attributeId = String(newItem.attributeId);

    if (oldAttributeMap.has(attributeId)) {
      continue;
    }

    // Check newly required attributes.

    if (newItem.isRequired) {
      const isMissing = await hasMissingRequiredAttribute(categoryId, newItem);

      if (isMissing) {
        throwError(
          "Cannot add a required attribute because existing products do not contain it",
          409,
        );
      }
    }
  }
};

// ==========================================
// CATEGORY ATTRIBUTE MANAGEMENT
// ==========================================

const getCategoryAttributeMappings = (category) =>
  category.categoryAttributes.map((item) => ({
    attributeId: item.attributeId,
    isRequired: item.isRequired,
    isFilterable: item.isFilterable,
    isVariantAttribute: item.isVariantAttribute,
    allowedOptions: [...item.allowedOptions],
    sortOrder: item.sortOrder,
  }));

const ATTRIBUTE_EDIT_FIELDS = [
  "isRequired",
  "isFilterable",
  "isVariantAttribute",
  "allowedOptions",
  "sortOrder",
];

const validateAttributeBody = (body, fields) => {
  if (
    !isObject(body) ||
    !Object.keys(body).length ||
    Object.keys(body).some((key) => !fields.includes(key))
  ) {
    throwError("Invalid or restricted attribute fields");
  }
};

const validateMappingList = (items, allowEmpty = true) => {
  if (
    !Array.isArray(items) ||
    items.length > 50 ||
    (!allowEmpty && !items.length)
  ) {
    throwError("Invalid category attributes array (maximum 50)");
  }
  for (const item of items) {
    validateAttributeBody(item, ["attributeId", ...ATTRIBUTE_EDIT_FIELDS]);
    if (!isValidId(item.attributeId)) throwError("Invalid attribute ID");
  }
};

const findMappingIndex = (mappings, attributeId) => {
  if (!isValidId(attributeId)) throwError("Invalid attribute ID");
  const id = String(new mongoose.Types.ObjectId(attributeId));
  const index = mappings.findIndex((item) => String(item.attributeId) === id);
  if (index === -1)
    throwError("Attribute is not assigned to this category", 404);
  return index;
};

const saveCategoryAttributes = async (category, mappings, adminId) => {
  const normalized = await normalizeCategoryAttributes(mappings);
  await protectExistingProducts(category, normalized);
  category.categoryAttributes = normalized;
  category.updatedBy = adminId;
  await category.save();
  await category.populate("categoryAttributes.attributeId", ATTRIBUTE_FIELDS);
  return category;
};

const getSavedMapping = (category, id) =>
  category.categoryAttributes.find(
    (item) => String(item.attributeId?._id || item.attributeId) === String(id),
  );

export const addCategoryAttributes = async (req, res) => {
  try {
    validateAttributeBody(req.body, ["categoryAttributes"]);
    const { categoryAttributes } = req.body;
    validateMappingList(categoryAttributes, false);
    const category = await findCategory(req.params.categoryId);
    const mappings = getCategoryAttributeMappings(category);
    const ids = new Set(mappings.map((item) => String(item.attributeId)));
    for (const item of categoryAttributes) {
      const id = String(new mongoose.Types.ObjectId(item.attributeId));
      if (ids.has(id))
        throwError("Attribute already assigned or duplicated", 409);
      ids.add(id);
    }
    const data = await saveCategoryAttributes(
      category,
      [...mappings, ...categoryAttributes],
      req.user._id,
    );
    return res
      .status(200)
      .json({
        success: true,
        message: "Category attributes added successfully",
        addedCount: categoryAttributes.length,
        totalAttributes: data.categoryAttributes.length,
        data,
      });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updateCategoryAttributes = async (req, res) => {
  try {
    validateAttributeBody(req.body, ["categoryAttributes"]);
    validateMappingList(req.body.categoryAttributes);
    const category = await findCategory(req.params.categoryId);
    const data = await saveCategoryAttributes(
      category,
      req.body.categoryAttributes,
      req.user._id,
    );
    return res
      .status(200)
      .json({
        success: true,
        message: "Category attributes updated successfully",
        totalAttributes: data.categoryAttributes.length,
        data,
      });
  } catch (error) {
    return handleError(res, error);
  }
};

export const editCategoryAttribute = async (req, res) => {
  try {
    validateAttributeBody(req.body, ATTRIBUTE_EDIT_FIELDS);
    const category = await findCategory(req.params.categoryId);
    const mappings = getCategoryAttributeMappings(category);
    const index = findMappingIndex(mappings, req.params.attributeId);
    const id = mappings[index].attributeId;
    mappings[index] = { ...mappings[index], ...req.body };
    await saveCategoryAttributes(category, mappings, req.user._id);
    return res
      .status(200)
      .json({
        success: true,
        message: "Category attribute updated successfully",
        data: getSavedMapping(category, id),
      });
  } catch (error) {
    return handleError(res, error);
  }
};

export const removeCategoryAttribute = async (req, res) => {
  try {
    const category = await findCategory(req.params.categoryId);
    const mappings = getCategoryAttributeMappings(category);
    const index = findMappingIndex(mappings, req.params.attributeId);
    const [removed] = mappings.splice(index, 1);
    const data = await saveCategoryAttributes(category, mappings, req.user._id);
    return res
      .status(200)
      .json({
        success: true,
        message: "Category attribute removed successfully",
        removedAttributeId: String(removed.attributeId),
        totalAttributes: data.categoryAttributes.length,
        data,
      });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updateCategoryAttributeOptions = async (req, res) => {
  try {
    validateAttributeBody(req.body, ["allowedOptions"]);
    if (!Array.isArray(req.body.allowedOptions)) {
      throwError("Allowed options must be an array");
    }
    const category = await findCategory(req.params.categoryId);
    const mappings = getCategoryAttributeMappings(category);
    const index = findMappingIndex(mappings, req.params.attributeId);
    const id = mappings[index].attributeId;
    const attribute = await Attribute.findById(id).select(
      "attributeType attributeStatus",
    );
    if (!attribute) throwError("Attribute not found", 404);
    if (attribute.attributeStatus !== "Active")
      throwError("Attribute is inactive", 409);
    if (!OPTION_TYPES.includes(attribute.attributeType)) {
      throwError("This attribute does not support predefined options");
    }
    const previousAllowedOptions = [...mappings[index].allowedOptions];
    mappings[index].allowedOptions = req.body.allowedOptions;
    await saveCategoryAttributes(category, mappings, req.user._id);
    const data = getSavedMapping(category, id);
    return res
      .status(200)
      .json({
        success: true,
        message: "Category attribute options updated successfully",
        changes: {
          previousAllowedOptions,
          currentAllowedOptions: data.allowedOptions,
        },
        data,
      });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 8. GET CATEGORY-SPECIFIC ATTRIBUTES
// ==========================================

export const getCategoryAttributes = async (req, res) => {
  try {
    const { categoryId } = req.params;

    if (!isValidId(categoryId)) {
      throwError("Invalid category ID");
    }

    const category = await Category.findById(categoryId)
      .select(
        `
        categoryName
        categorySlug
        categoryStatus
        categoryAttributes
      `,
      )
      .populate("categoryAttributes.attributeId", ATTRIBUTE_FIELDS)
      .lean();

    if (!category) {
      throwError("Category not found", 404);
    }

    const attributes = category.categoryAttributes
      .map((mapping) => {
        const attribute = mapping.attributeId;

        if (!attribute) return null;

        const isActive = attribute.attributeStatus === "Active";

        const allowedOptions = new Set(mapping.allowedOptions);

        const options = isActive
          ? attribute.attributeOptions
              .filter(
                (option) =>
                  option.isActive &&
                  (allowedOptions.size === 0 ||
                    allowedOptions.has(option.value)),
              )
              .sort((a, b) => a.sortOrder - b.sortOrder)
          : [];

        return {
          attributeId: attribute._id,

          attributeName: attribute.attributeName,

          attributeCode: attribute.attributeCode,

          attributeType: attribute.attributeType,

          attributeUnit: attribute.attributeUnit,

          attributeMin: attribute.attributeMin,

          attributeMax: attribute.attributeMax,

          attributeStatus: attribute.attributeStatus,

          isRequired: mapping.isRequired,

          isFilterable:
            isActive && mapping.isFilterable && attribute.isFilterable,

          isVariantAttribute:
            isActive &&
            mapping.isVariantAttribute &&
            attribute.isVariantAttribute,

          allowedOptions: mapping.allowedOptions,

          options,

          sortOrder: mapping.sortOrder,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    return res.status(200).json({
      success: true,

      message: "Category attributes fetched successfully",

      data: {
        categoryId: category._id,

        categoryName: category.categoryName,

        categorySlug: category.categorySlug,

        categoryStatus: category.categoryStatus,

        totalAttributes: attributes.length,

        attributes,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 9. UPLOAD OR REPLACE CATEGORY IMAGE
// ==========================================

export const uploadCategoryImage = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: "Category image is required",
    });
  }

  const body = req.body || {};

  if (Object.keys(body).some((key) => key !== "altText")) {
    return res.status(400).json({
      success: false,
      message: "Only image and altText are allowed",
    });
  }

  // Reuse the existing image replacement logic.

  return editCategory(req, res);
};

// ==========================================
// 10. UPDATE CATEGORY IMAGE ALT TEXT
// ==========================================

export const updateCategoryImageAltText = async (req, res) => {
  try {
    const { categoryId } = req.params;

    const { altText } = req.body || {};

    if (typeof altText !== "string" || altText.trim().length > 200) {
      throwError("Invalid image alt text");
    }

    const category = await findCategory(categoryId);

    if (!category.categoryImage?.publicId) {
      throwError("Category image not found", 404);
    }

    category.categoryImage.altText = altText.trim();

    category.updatedBy = req.user._id;

    await category.save();

    return res.status(200).json({
      success: true,

      message: "Category image alt text updated successfully",

      data: category.categoryImage,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 11. DELETE CATEGORY IMAGE
// ==========================================

export const deleteCategoryImage = async (req, res) => {
  try {
    const { categoryId } = req.params;

    const category = await findCategory(categoryId);

    const oldPublicId = category.categoryImage?.publicId;

    if (!oldPublicId) {
      return res.status(200).json({
        success: true,

        message: "Category has no image",
      });
    }

    // Remove database reference first.

    category.categoryImage = emptyImage();

    category.updatedBy = req.user._id;

    await category.save();

    // Delete the old Cloudinary asset.

    let cleanupPending = false;

    try {
      cleanupPending = !(await cleanupCategoryAsset(
        oldPublicId,
        category.categorySlug,
      ));
    } catch (cleanupError) {
      cleanupPending = true;

      console.error(
        "Category image cleanup pending:",
        oldPublicId,
        cleanupError.message,
      );
    }

    return res.status(200).json({
      success: true,

      message: "Category image removed successfully",

      data: {
        categoryId: category._id,

        categoryImage: category.categoryImage,

        cleanupPending,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};
