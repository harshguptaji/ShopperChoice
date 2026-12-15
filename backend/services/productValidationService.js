import mongoose from "mongoose";
import Category from "../models/categoryModel.js";
import Attribute from "../models/attributeModel.js";
import Brand from "../models/brandModel.js";

export const productError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

export const isValidId = (value) =>
  typeof value === "string" && /^[a-fA-F0-9]{24}$/.test(value);

export const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export const normalizeId = (value) => {
  const id = String(value);

  if (!isValidId(id)) {
    productError("Invalid ObjectId");
  }

  return id.toLowerCase();
};

export const getProductCategory = async (
  categoryId,
  requireActive = true,
  session = null,
) => {
  const id = normalizeId(categoryId);

  const category = await Category.findById(id).session(session).lean();

  if (!category) {
    productError("Category not found", 404);
  }

  if (requireActive && category.categoryStatus !== "Active") {
    productError("Selected category is inactive");
  }

  const ancestors = category.categoryAncestors || [];

  if (requireActive && ancestors.length) {
    const activeCount = await Category.countDocuments({
      _id: { $in: ancestors },
      categoryStatus: "Active",
    }).session(session);

    if (activeCount !== ancestors.length) {
      productError("A parent category is inactive");
    }
  }

  const mappings = category.categoryAttributes || [];

  const attributes = await Attribute.find({
    _id: {
      $in: mappings.map((item) => item.attributeId),
    },
  })
    .session(session)
    .lean();

  const attributeMap = new Map(
    attributes.map((item) => [String(item._id), item]),
  );

  const mappingMap = new Map();

  for (const mapping of mappings) {
    const id = String(mapping.attributeId);
    const attribute = attributeMap.get(id);

    if (!attribute) {
      productError("Invalid category attribute configuration");
    }

    mappingMap.set(id, {
      mapping,
      attribute,
    });
  }

  return { category, mappingMap };
};

export const validateProductBrand = async (brandId, session = null) => {
  if (brandId === null || brandId === undefined) {
    return null;
  }

  const id = normalizeId(brandId);

  const brand = await Brand.findOne({
    _id: id,
    brandStatus: "Active",
  }).session(session);

  if (!brand) {
    productError("Selected brand is invalid or inactive");
  }

  return brand._id;
};

export const getAvailableOptions = (attribute, mapping) => {
  const allowed = new Set(mapping.allowedOptions || []);

  return (attribute.attributeOptions || []).filter(
    (option) =>
      option.isActive && (allowed.size === 0 || allowed.has(option.value)),
  );
};

export const validateAttributeValue = (value, attribute, mapping) => {
  if (attribute.attributeStatus !== "Active") {
    productError(`${attribute.attributeName} is inactive`);
  }

  const available = new Set(
    getAvailableOptions(attribute, mapping).map((option) => option.value),
  );

  const validateOption = (input) => {
    if (typeof input !== "string") {
      productError(`Invalid ${attribute.attributeName} option`);
    }

    const normalized = input.trim().toLowerCase();

    if (!available.has(normalized)) {
      productError(`${input} is not allowed for ${attribute.attributeName}`);
    }

    return normalized;
  };

  switch (attribute.attributeType) {
    case "Select":
    case "Color":
      return validateOption(value);

    case "MultiSelect": {
      if (!Array.isArray(value) || !value.length || value.length > 100) {
        productError(`Invalid ${attribute.attributeName} options`);
      }

      const normalized = value.map(validateOption);

      if (new Set(normalized).size !== normalized.length) {
        productError("Duplicate attribute options");
      }

      return normalized;
    }

    case "Number":
      if (typeof value !== "number" || !Number.isFinite(value)) {
        productError(`${attribute.attributeName} must be a number`);
      }

      if (attribute.attributeMin != null && value < attribute.attributeMin) {
        productError(`${attribute.attributeName} is below minimum`);
      }

      if (attribute.attributeMax != null && value > attribute.attributeMax) {
        productError(`${attribute.attributeName} exceeds maximum`);
      }

      return value;

    case "Boolean":
      if (typeof value !== "boolean") {
        productError(`${attribute.attributeName} must be boolean`);
      }

      return value;

    case "Text":
      if (
        typeof value !== "string" ||
        !value.trim() ||
        value.trim().length > 500
      ) {
        productError(`Invalid ${attribute.attributeName} value`);
      }

      return value.trim();

    default:
      productError("Unsupported attribute type");
  }
};

export const validateVariantConfiguration = (
  productType,
  dimensions,
  mappingMap,
) => {
  if (!Array.isArray(dimensions) || dimensions.length > 5) {
    productError("Maximum five variant attributes allowed");
  }

  const ids = dimensions.map(normalizeId);

  if (new Set(ids).size !== ids.length) {
    productError("Duplicate variant attributes");
  }

  if (productType === "Simple" && ids.length) {
    productError("Simple product cannot have variant dimensions");
  }

  if (productType === "Variable" && !ids.length) {
    productError("Variable product requires variant attributes");
  }

  for (const id of ids) {
    const item = mappingMap.get(id);

    if (
      !item ||
      item.attribute.attributeStatus !== "Active" ||
      !item.mapping.isVariantAttribute ||
      !item.attribute.isVariantAttribute
    ) {
      productError("Invalid variant attribute configuration");
    }

    if (
      !["Select", "Color", "Number", "Boolean"].includes(
        item.attribute.attributeType,
      )
    ) {
      productError("Unsupported variant attribute type");
    }
  }

  return ids;
};

export const validateProductAttributes = (
  attributes,
  mappingMap,
  dimensions,
  requireComplete = true,
) => {
  if (!Array.isArray(attributes) || attributes.length > 50) {
    productError("Invalid product attributes");
  }

  const used = new Set();

  const result = attributes.map((item) => {
    if (!isObject(item) || item.value === undefined) {
      productError("Invalid product attribute");
    }

    const id = normalizeId(item.attributeId);

    if (used.has(id) || dimensions.includes(id)) {
      productError("Duplicate or overlapping product attribute");
    }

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

  if (requireComplete) {
    for (const [id, config] of mappingMap) {
      if (
        config.mapping.isRequired &&
        !dimensions.includes(id) &&
        !used.has(id)
      ) {
        productError(`${config.attribute.attributeName} is required`);
      }
    }
  }

  return result;
};

export const validateVariantAttributes = (
  attributes,
  dimensions,
  mappingMap,
) => {
  if (!Array.isArray(attributes) || attributes.length !== dimensions.length) {
    productError("Variant must contain every selected dimension");
  }

  const used = new Set();

  const result = attributes.map((item) => {
    if (!isObject(item) || item.value === undefined) {
      productError("Invalid variant attribute");
    }

    const id = normalizeId(item.attributeId);

    if (!dimensions.includes(id) || used.has(id)) {
      productError("Invalid or duplicate variant dimension");
    }

    const config = mappingMap.get(id);

    used.add(id);

    const value = validateAttributeValue(
      item.value,
      config.attribute,
      config.mapping,
    );

    if (Array.isArray(value)) {
      productError("Variant attribute must have a single value");
    }

    return {
      attributeId: id,
      value,
    };
  });

  return result.sort((a, b) => a.attributeId.localeCompare(b.attributeId));
};
