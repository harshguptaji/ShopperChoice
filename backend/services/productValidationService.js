import mongoose from "mongoose";

import Category from "../models/categoryModel.js";
import Attribute from "../models/attributeModel.js";
import Brand from "../models/brandModel.js";

// ==========================================
// PRODUCT CONFIGURATION
// ==========================================

const PRODUCT_TYPES = ["Simple", "Variable"];

const VARIANT_ATTRIBUTE_TYPES = ["Select", "Color", "Number", "Boolean"];

const MAX_VARIANT_DIMENSIONS = 5;
const MAX_PRODUCT_ATTRIBUTES = 50;
const MAX_MULTISELECT_OPTIONS = 100;
const MAX_TEXT_LENGTH = 500;

// ==========================================
// PRODUCT ERROR HANDLER
// ==========================================

export const productError = (message, statusCode = 400) => {
  const error = new Error(message);

  error.statusCode = statusCode;

  throw error;
};

// ==========================================
// COMMON VALIDATION HELPERS
// ==========================================

export const isValidId = (value) => mongoose.isObjectIdOrHexString(value);

export const isObject = (value) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
};

// ==========================================
// NORMALIZE OBJECT ID
// ==========================================

export const normalizeId = (value) => {
  if (!mongoose.isObjectIdOrHexString(value)) {
    productError("Invalid ObjectId");
  }

  return String(value).toLowerCase();
};

// ==========================================
// FETCH AND VALIDATE PRODUCT CATEGORY
// ==========================================

export const getProductCategory = async (
  categoryId,
  requireActive = true,
  session = null,
) => {
  const id = normalizeId(categoryId);

  const category = await Category.findById(id).session(session).lean();

  // CATEGORY EXISTENCE

  if (!category) {
    productError("Category not found", 404);
  }

  // CATEGORY STATUS

  if (requireActive && category.categoryStatus !== "Active") {
    productError("Selected category is inactive");
  }

  // ========================================
  // VALIDATE CATEGORY HIERARCHY
  // ========================================

  const ancestors = category.categoryAncestors || [];

  if (!Array.isArray(ancestors)) {
    productError("Invalid category hierarchy");
  }

  const ancestorIds = ancestors.map(normalizeId);

  if (
    ancestorIds.length > 5 ||
    new Set(ancestorIds).size !== ancestorIds.length ||
    ancestorIds.includes(id)
  ) {
    productError("Invalid category hierarchy");
  }

  // VALIDATE PARENT RELATIONSHIP

  const parentId = category.parentCategory
    ? normalizeId(category.parentCategory)
    : null;

  if (
    (!parentId && ancestorIds.length > 0) ||
    (parentId && ancestorIds[ancestorIds.length - 1] !== parentId)
  ) {
    productError("Invalid category parent configuration");
  }

  // VALIDATE ANCESTOR EXISTENCE AND STATUS

  if (ancestorIds.length > 0) {
    const ancestorCategories = await Category.find({
      _id: { $in: ancestorIds },
    })
      .select("_id parentCategory categoryStatus")
      .session(session)
      .lean();

    if (ancestorCategories.length !== ancestorIds.length) {
      productError("Invalid parent category hierarchy");
    }

    const ancestorMap = new Map(
      ancestorCategories.map((item) => [normalizeId(item._id), item]),
    );

    for (let i = 0; i < ancestorIds.length; i++) {
      const ancestor = ancestorMap.get(ancestorIds[i]);

      const expectedParentId = i === 0 ? null : ancestorIds[i - 1];

      const actualParentId = ancestor.parentCategory
        ? normalizeId(ancestor.parentCategory)
        : null;

      if (actualParentId !== expectedParentId) {
        productError("Invalid category ancestor chain");
      }

      if (requireActive && ancestor.categoryStatus !== "Active") {
        productError("A parent category is inactive");
      }
    }
  }

  // ========================================
  // FETCH CATEGORY ATTRIBUTE MAPPINGS
  // ========================================

  const mappings = category.categoryAttributes || [];

  if (!Array.isArray(mappings) || mappings.length > MAX_PRODUCT_ATTRIBUTES) {
    productError("Invalid category attribute configuration");
  }

  const mappingIds = mappings.map((item) => normalizeId(item.attributeId));

  // PREVENT DUPLICATE MAPPINGS

  if (new Set(mappingIds).size !== mappingIds.length) {
    productError("Duplicate category attribute mappings");
  }

  // ========================================
  // FETCH ATTRIBUTE DOCUMENTS
  // ========================================

  const attributes = await Attribute.find({
    _id: {
      $in: mappingIds,
    },
  })
    .session(session)
    .lean();

  const attributeMap = new Map(
    attributes.map((item) => [normalizeId(item._id), item]),
  );

  const mappingMap = new Map();

  // ========================================
  // PREPARE ATTRIBUTE CONFIGURATION
  // ========================================

  for (const mapping of mappings) {
    const attributeId = normalizeId(mapping.attributeId);

    const attribute = attributeMap.get(attributeId);

    if (!attribute) {
      productError("Invalid category attribute configuration");
    }

    mappingMap.set(attributeId, {
      mapping,
      attribute,
    });
  }

  return {
    category,
    mappingMap,
  };
};

// ==========================================
// VALIDATE PRODUCT BRAND
// ==========================================

export const validateProductBrand = async (brandId, session = null) => {
  // BRAND IS OPTIONAL

  if (brandId === null || brandId === undefined) {
    return null;
  }

  const id = normalizeId(brandId);

  const brand = await Brand.findOne({
    _id: id,
    brandStatus: "Active",
  })
    .select("_id")
    .session(session)
    .lean();

  if (!brand) {
    productError("Selected brand is invalid or inactive");
  }

  return brand._id;
};

// ==========================================
// GET AVAILABLE CATEGORY ATTRIBUTE OPTIONS
// ==========================================

export const getAvailableOptions = (attribute, mapping) => {
  const allowedOptions = mapping.allowedOptions || [];

  const globalOptions = attribute.attributeOptions || [];

  if (!Array.isArray(allowedOptions) || !Array.isArray(globalOptions)) {
    productError("Invalid attribute option configuration");
  }

  const allowed = new Set(allowedOptions);

  return globalOptions.filter(
    (option) =>
      option.isActive === true &&
      (allowed.size === 0 || allowed.has(option.value)),
  );
};

// ==========================================
// VALIDATE ATTRIBUTE VALUE
// ==========================================

export const validateAttributeValue = (value, attribute, mapping) => {
  if (!attribute || !mapping) {
    productError("Invalid attribute configuration");
  }

  if (attribute.attributeStatus !== "Active") {
    productError(`${attribute.attributeName} is inactive`);
  }

  // ========================================
  // VALIDATE SELECTABLE OPTION
  // ========================================

  const validateOption = (input, available) => {
    if (
      typeof input !== "string" ||
      !input.trim() ||
      input.trim().length > 100
    ) {
      productError(`Invalid ${attribute.attributeName} option`);
    }

    const normalized = input.trim().toLowerCase();

    if (!available.has(normalized)) {
      productError(`${input} is not allowed for ${attribute.attributeName}`);
    }

    return normalized;
  };

  // ========================================
  // ATTRIBUTE TYPE VALIDATION
  // ========================================

  switch (attribute.attributeType) {
    // ======================================
    // SELECT AND COLOR
    // ======================================

    case "Select":
    case "Color": {
      const available = new Set(
        getAvailableOptions(attribute, mapping).map((option) => option.value),
      );

      return validateOption(value, available);
    }

    // ======================================
    // MULTISELECT
    // ======================================

    case "MultiSelect": {
      if (
        !Array.isArray(value) ||
        value.length === 0 ||
        value.length > MAX_MULTISELECT_OPTIONS
      ) {
        productError(`Invalid ${attribute.attributeName} options`);
      }

      const available = new Set(
        getAvailableOptions(attribute, mapping).map((option) => option.value),
      );

      const normalized = value.map((option) =>
        validateOption(option, available),
      );

      if (new Set(normalized).size !== normalized.length) {
        productError(`Duplicate options for ${attribute.attributeName}`);
      }

      return normalized;
    }

    // ======================================
    // NUMBER
    // ======================================

    case "Number": {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        productError(`${attribute.attributeName} must be a number`);
      }

      if (attribute.attributeMin != null && value < attribute.attributeMin) {
        productError(
          `${attribute.attributeName} must be at least ${attribute.attributeMin}`,
        );
      }

      if (attribute.attributeMax != null && value > attribute.attributeMax) {
        productError(
          `${attribute.attributeName} cannot exceed ${attribute.attributeMax}`,
        );
      }

      return value;
    }

    // ======================================
    // BOOLEAN
    // ======================================

    case "Boolean": {
      if (typeof value !== "boolean") {
        productError(`${attribute.attributeName} must be boolean`);
      }

      return value;
    }

    // ======================================
    // TEXT
    // ======================================

    case "Text": {
      if (
        typeof value !== "string" ||
        !value.trim() ||
        value.trim().length > MAX_TEXT_LENGTH
      ) {
        productError(`Invalid ${attribute.attributeName} value`);
      }

      return value.trim();
    }

    // ======================================
    // UNSUPPORTED ATTRIBUTE TYPE
    // ======================================

    default:
      productError("Unsupported attribute type");
  }
};

// ==========================================
// VALIDATE VARIANT CONFIGURATION
// ==========================================

export const validateVariantConfiguration = (
  productType,
  dimensions,
  mappingMap,
) => {
  // VALIDATE PRODUCT TYPE

  if (!PRODUCT_TYPES.includes(productType)) {
    productError("Invalid product type");
  }

  // VALIDATE DIMENSIONS

  if (
    !Array.isArray(dimensions) ||
    dimensions.length > MAX_VARIANT_DIMENSIONS
  ) {
    productError("Maximum five variant attributes allowed");
  }

  const ids = dimensions.map(normalizeId);

  // PREVENT DUPLICATE DIMENSIONS

  if (new Set(ids).size !== ids.length) {
    productError("Duplicate variant attributes");
  }

  // SIMPLE PRODUCT VALIDATION

  if (productType === "Simple" && ids.length > 0) {
    productError("Simple product cannot have variant dimensions");
  }

  // VARIABLE PRODUCT VALIDATION

  if (productType === "Variable" && ids.length === 0) {
    productError("Variable product requires variant attributes");
  }

  // ========================================
  // VALIDATE EACH VARIANT DIMENSION
  // ========================================

  for (const id of ids) {
    const config = mappingMap.get(id);

    if (!config) {
      productError("Variant attribute is not assigned to category");
    }

    const { attribute, mapping } = config;

    if (attribute.attributeStatus !== "Active") {
      productError(`${attribute.attributeName} is inactive`);
    }

    if (!mapping.isVariantAttribute || !attribute.isVariantAttribute) {
      productError(
        `${attribute.attributeName} cannot be used as a variant attribute`,
      );
    }

    if (!VARIANT_ATTRIBUTE_TYPES.includes(attribute.attributeType)) {
      productError(`Unsupported variant type for ${attribute.attributeName}`);
    }

    // SELECT AND COLOR REQUIRE AVAILABLE OPTIONS

    if (
      ["Select", "Color"].includes(attribute.attributeType) &&
      getAvailableOptions(attribute, mapping).length === 0
    ) {
      productError(`${attribute.attributeName} has no available options`);
    }
  }

  return ids;
};

// ==========================================
// VALIDATE COMMON PRODUCT ATTRIBUTES
// ==========================================

export const validateProductAttributes = (
  attributes,
  mappingMap,
  dimensions,
  requireComplete = true,
) => {
  if (
    !Array.isArray(attributes) ||
    attributes.length > MAX_PRODUCT_ATTRIBUTES
  ) {
    productError("Invalid product attributes");
  }

  // VALIDATE VARIANT DIMENSIONS

  if (
    !Array.isArray(dimensions) ||
    dimensions.length > MAX_VARIANT_DIMENSIONS
  ) {
    productError("Invalid variant dimensions");
  }

  const normalizedDimensions = dimensions.map(normalizeId);

  const dimensionIds = new Set(normalizedDimensions);

  if (dimensionIds.size !== normalizedDimensions.length) {
    productError("Duplicate variant dimensions");
  }

  const used = new Set();

  // ========================================
  // VALIDATE PROVIDED ATTRIBUTES
  // ========================================

  const result = attributes.map((item) => {
    if (!isObject(item) || item.value === undefined || item.value === null) {
      productError("Invalid product attribute");
    }

    const id = normalizeId(item.attributeId);

    // PREVENT DUPLICATE ATTRIBUTES

    if (used.has(id)) {
      productError("Duplicate product attribute");
    }

    // PREVENT COMMON AND VARIANT OVERLAP

    if (dimensionIds.has(id)) {
      productError("An attribute cannot be both common and variant-specific");
    }

    // VALIDATE CATEGORY MAPPING

    const config = mappingMap.get(id);

    if (!config) {
      productError("Attribute is not assigned to category");
    }

    used.add(id);

    return {
      attributeId: id,

      value: validateAttributeValue(
        item.value,
        config.attribute,
        config.mapping,
      ),
    };
  });

  // ========================================
  // VALIDATE REQUIRED CATEGORY ATTRIBUTES
  // ========================================

  if (requireComplete) {
    for (const [id, config] of mappingMap) {
      if (config.mapping.isRequired && !dimensionIds.has(id) && !used.has(id)) {
        productError(`${config.attribute.attributeName} is required`);
      }
    }
  }

  return result;
};

// ==========================================
// VALIDATE INDIVIDUAL VARIANT ATTRIBUTES
// ==========================================

export const validateVariantAttributes = (
  attributes,
  dimensions,
  mappingMap,
) => {
  // VALIDATE VARIANT DIMENSIONS

  if (
    !Array.isArray(dimensions) ||
    dimensions.length > MAX_VARIANT_DIMENSIONS
  ) {
    productError("Invalid variant dimensions");
  }

  const normalizedDimensions = dimensions.map(normalizeId);

  const dimensionIds = new Set(normalizedDimensions);

  if (dimensionIds.size !== normalizedDimensions.length) {
    productError("Duplicate variant dimensions");
  }

  if (!Array.isArray(attributes) || attributes.length !== dimensionIds.size) {
    productError("Variant must contain every selected dimension");
  }

  const used = new Set();

  // ========================================
  // VALIDATE EACH VARIANT ATTRIBUTE
  // ========================================

  const result = attributes.map((item) => {
    if (!isObject(item) || item.value === undefined || item.value === null) {
      productError("Invalid variant attribute");
    }

    const id = normalizeId(item.attributeId);

    // VALIDATE SELECTED DIMENSION

    if (!dimensionIds.has(id)) {
      productError("Attribute is not a selected variant dimension");
    }

    // PREVENT DUPLICATE DIMENSIONS

    if (used.has(id)) {
      productError("Duplicate variant dimension");
    }

    // VALIDATE ATTRIBUTE CONFIGURATION

    const config = mappingMap.get(id);

    if (!config) {
      productError("Invalid variant attribute configuration");
    }

    const { attribute, mapping } = config;

    // VALIDATE VARIANT ELIGIBILITY

    if (
      !mapping.isVariantAttribute ||
      !attribute.isVariantAttribute ||
      !VARIANT_ATTRIBUTE_TYPES.includes(attribute.attributeType)
    ) {
      productError(
        `${attribute.attributeName} is not a valid variant attribute`,
      );
    }

    // VALIDATE ATTRIBUTE VALUE

    const value = validateAttributeValue(item.value, attribute, mapping);

    // VARIANTS REQUIRE SINGLE VALUES

    if (Array.isArray(value)) {
      productError("Variant attribute must have a single value");
    }

    used.add(id);

    return {
      attributeId: id,
      value,
    };
  });

  // ========================================
  // VERIFY ALL DIMENSIONS ARE PROVIDED
  // ========================================

  for (const id of dimensionIds) {
    if (!used.has(id)) {
      productError("Variant must contain every selected dimension");
    }
  }

  // ========================================
  // SORT FOR CONSISTENT COMBINATION KEYS
  // ========================================

  return result.sort((a, b) => a.attributeId.localeCompare(b.attributeId));
};
