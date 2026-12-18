import mongoose from "mongoose";
import Attribute from "../models/attributeModel.js";
import Product from "../models/productModel.js";
import ProductVariant from "../models/productVariantModel.js";
import Category from "../models/categoryModel.js";


// CONSTANTS
const ATTRIBUTE_TYPES = [
  "Select",
  "MultiSelect",
  "Number",
  "Boolean",
  "Text",
  "Color",
];

const ATTRIBUTE_STATUSES = ["Active", "Inactive"];

const OPTION_TYPES = ["Select", "MultiSelect", "Color"];

const VARIANT_TYPES = ["Select", "Color", "Number", "Boolean"];

const EDITABLE_FIELDS = [
  "attributeName",
  "attributeUnit",
  "attributeMin",
  "attributeMax",
  "isFilterable",
  "isVariantAttribute",
  "attributeSortOrder",
];

// HELPER FUNCTIONS
const isValidId = (id) => mongoose.isObjectIdOrHexString(id);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const generateAttributeCode = (name) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const normalizeOptionValue = (value) => value.trim().toLowerCase();

// Check all product and variant statuses, including archived records.
const hasAttributeDependency = async (attributeId, value) => {
  const id = new mongoose.Types.ObjectId(attributeId);
  const entry = value === undefined ? { attributeId: id } : { attributeId: id, value };
  const imageEntry = value === undefined ? { attributeId: id } : { attributeId: id, attributeValue: value };
  const conditions = [
    { productAttributes: { $elemMatch: entry } },
    { productAttributeImages: { $elemMatch: imageEntry } },
  ];
  if (value === undefined) {
    conditions.push({ productVariantAttributes: id }, { productImageAttributePriority: id });
  }
  const [product, variant] = await Promise.all([
    Product.exists({ $or: conditions }),
    ProductVariant.exists({ variantAttributes: { $elemMatch: entry } }),
  ]);
  return Boolean(product || variant);
};

const handleError = (res, error) => {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Attribute code already exists",
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: "Attribute validation failed",
      errors: Object.values(error.errors).map((item) => item.message),
    });
  }

  if (error.name === "VersionError") {
    return res.status(409).json({
      success: false,
      message: "Attribute was modified by another user. Please try again",
    });
  }

  if (error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid attribute data",
    });
  }

  console.error("Attribute controller error:", error.name, error.code);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};

// NORMALIZE ATTRIBUTE OPTION
const normalizeOption = (option, attributeType) => {
  if (!option || typeof option !== "object" || Array.isArray(option)) {
    throw new Error("Invalid attribute option");
  }

  const {
    label,
    value,
    colorCode = null,
    sortOrder = 0,
    isActive = true,
  } = option;

  if (typeof label !== "string" || !label.trim() || label.trim().length > 100) {
    throw new Error("Invalid option label");
  }

  if (typeof value !== "string" || !value.trim() || value.trim().length > 100) {
    throw new Error("Invalid option value");
  }

  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0) {
    throw new Error("Invalid option sort order");
  }

  if (typeof isActive !== "boolean") {
    throw new Error("Invalid option active status");
  }

  let normalizedColorCode = null;

  if (attributeType === "Color") {
    if (
      colorCode !== null &&
      (typeof colorCode !== "string" || !/^#[0-9a-fA-F]{6}$/.test(colorCode))
    ) {
      throw new Error("Invalid HEX color code");
    }

    if (isActive && !colorCode) {
      throw new Error("Active color options require a HEX color code");
    }

    normalizedColorCode = colorCode ? colorCode.toUpperCase() : null;
  } else if (colorCode !== null) {
    throw new Error("Color code is only allowed for Color attributes");
  }

  return {
    label: label.trim(),
    value: normalizeOptionValue(value),
    colorCode: normalizedColorCode,
    sortOrder,
    isActive,
  };
};

// VALIDATE ATTRIBUTE CONFIGURATION
const validateAttributeConfiguration = (data) => {
  const {
    attributeType,
    attributeOptions,
    attributeMin,
    attributeMax,
    isVariantAttribute,
    isFilterable,
    attributeSortOrder,
  } = data;

  if (!ATTRIBUTE_TYPES.includes(attributeType)) {
    return "Invalid attribute type";
  }

  if (
    typeof isFilterable !== "boolean" ||
    typeof isVariantAttribute !== "boolean"
  ) {
    return "Invalid attribute configuration";
  }

  if (!Number.isSafeInteger(attributeSortOrder) || attributeSortOrder < 0) {
    return "Invalid attribute sort order";
  }

  if (!Array.isArray(attributeOptions)) {
    return "Attribute options must be an array";
  }

  if (attributeOptions.length > 500) {
    return "Maximum 500 options are allowed";
  }

  if (OPTION_TYPES.includes(attributeType)) {
    if (!attributeOptions.some((option) => option.isActive)) {
      return "At least one active option is required";
    }

    const values = attributeOptions.map((option) =>
      normalizeOptionValue(option.value),
    );

    if (new Set(values).size !== values.length) {
      return "Duplicate attribute options are not allowed";
    }
  } else if (attributeOptions.length > 0) {
    return "Options are not allowed for this attribute type";
  }

  if (isVariantAttribute && !VARIANT_TYPES.includes(attributeType)) {
    return "This attribute type cannot be used for variants";
  }

  if (attributeType === "Number") {
    if (attributeMin !== null && !Number.isFinite(attributeMin)) {
      return "Invalid minimum value";
    }

    if (attributeMax !== null && !Number.isFinite(attributeMax)) {
      return "Invalid maximum value";
    }

    if (
      attributeMin !== null &&
      attributeMax !== null &&
      attributeMin > attributeMax
    ) {
      return "Minimum value cannot exceed maximum value";
    }
  } else if (attributeMin !== null || attributeMax !== null) {
    return "Numeric limits are only allowed for Number attributes";
  }

  return null;
};

// ==========================================
// 1. CREATE ATTRIBUTE
// ==========================================

export const createAttribute = async (req, res) => {
  try {
    const {
      attributeName,
      attributeCode,
      attributeType,
      attributeOptions = [],
      attributeUnit = "",
      attributeMin = null,
      attributeMax = null,
      isFilterable = true,
      isVariantAttribute = false,
      attributeStatus = "Active",
      attributeSortOrder = 0,
    } = req.body || {};

    if (
      typeof attributeName !== "string" ||
      attributeName.trim().length < 2 ||
      attributeName.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid attribute name is required",
      });
    }

    if (attributeCode !== undefined && typeof attributeCode !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute code",
      });
    }

    const finalCode =
      attributeCode === undefined
        ? generateAttributeCode(attributeName)
        : attributeCode.trim().toLowerCase();

    if (!/^[a-z][a-z0-9_]*$/.test(finalCode) || finalCode.length > 60) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute code format",
      });
    }

    if (!ATTRIBUTE_TYPES.includes(attributeType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute type",
      });
    }

    if (!ATTRIBUTE_STATUSES.includes(attributeStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute status",
      });
    }

    if (typeof attributeUnit !== "string" || attributeUnit.trim().length > 30) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute unit",
      });
    }

    if (!Array.isArray(attributeOptions) || attributeOptions.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute options",
      });
    }

    let normalizedOptions;

    try {
      normalizedOptions = attributeOptions.map((option) =>
        normalizeOption(option, attributeType),
      );
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    const attributeData = {
      attributeName: attributeName.trim(),
      attributeCode: finalCode,
      attributeType,
      attributeOptions: normalizedOptions,
      attributeUnit: attributeUnit.trim(),
      attributeMin,
      attributeMax,
      isFilterable,
      isVariantAttribute,
      attributeStatus,
      attributeSortOrder,
      createdBy: req.user._id,
    };

    const validationError = validateAttributeConfiguration(attributeData);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const attribute = await Attribute.create(attributeData);

    return res.status(201).json({
      success: true,
      message: "Attribute created successfully",
      data: attribute,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 2. GET ALL ATTRIBUTES
// ==========================================

export const getAllAttributes = async (req, res) => {
  try {
    const {
      page = "1",
      limit = "20",
      search = "",
      status,
      type,
      isFilterable,
      isVariantAttribute,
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
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters",
      });
    }

    const filter = {};

    if (typeof search !== "string" || search.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Invalid search value",
      });
    }

    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), "i");

      filter.$or = [{ attributeName: regex }, { attributeCode: regex }];
    }

    if (status !== undefined) {
      if (!ATTRIBUTE_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid attribute status",
        });
      }

      filter.attributeStatus = status;
    }

    if (type !== undefined) {
      if (!ATTRIBUTE_TYPES.includes(type)) {
        return res.status(400).json({
          success: false,
          message: "Invalid attribute type",
        });
      }

      filter.attributeType = type;
    }

    for (const [key, value] of Object.entries({
      isFilterable,
      isVariantAttribute,
    })) {
      if (value !== undefined) {
        if (!["true", "false"].includes(value)) {
          return res.status(400).json({
            success: false,
            message: `Invalid ${key} filter`,
          });
        }

        filter[key] = value === "true";
      }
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
        attributeName: 1,
        _id: 1,
      },
      sortOrder: {
        attributeSortOrder: 1,
        _id: 1,
      },
    };

    if (typeof sort !== "string" || !Object.hasOwn(sortOptions, sort)) {
      return res.status(400).json({
        success: false,
        message: "Invalid sorting option",
      });
    }

    const skip = (pageNumber - 1) * limitNumber;

    const [attributes, total] = await Promise.all([
      Attribute.find(filter)
        .sort(sortOptions[sort])
        .skip(skip)
        .limit(limitNumber)
        .select("-__v")
        .lean(),

      Attribute.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Attributes fetched successfully",
      data: attributes,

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
// 3. GET ATTRIBUTE BY ID
// ==========================================

export const getAttributeById = async (req, res) => {
  try {
    const { attributeId } = req.params;

    if (!isValidId(attributeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute ID",
      });
    }

    const attribute = await Attribute.findById(attributeId)
      .select("-__v")
      .lean();

    if (!attribute) {
      return res.status(404).json({
        success: false,
        message: "Attribute not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Attribute fetched successfully",
      data: attribute,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 4. EDIT ATTRIBUTE
// ==========================================

export const editAttribute = async (req, res) => {
  try {
    const { attributeId } = req.params;
    const body = req.body || {};

    if (!isValidId(attributeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute ID",
      });
    }

    const attribute = await Attribute.findById(attributeId);

    if (!attribute) {
      return res.status(404).json({
        success: false,
        message: "Attribute not found",
      });
    }

    const keys = Object.keys(body);

    if (
      keys.length === 0 ||
      keys.some((key) => !EDITABLE_FIELDS.includes(key))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or restricted update fields",
        allowedFields: EDITABLE_FIELDS,
      });
    }

    // Restrict structural changes until usage
    // validation is implemented.

    const structuralFields = [
      "attributeUnit",
      "attributeMin",
      "attributeMax",
      "isVariantAttribute",
    ];

    for (const key of structuralFields) {
      if (Object.hasOwn(body, key) && body[key] !== attribute[key]) {
        return res.status(409).json({
          success: false,
          message: `${key} cannot be changed through general editing`,
        });
      }
    }

    if (
      Object.hasOwn(body, "attributeName") &&
      (typeof body.attributeName !== "string" ||
        body.attributeName.trim().length < 2 ||
        body.attributeName.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute name",
      });
    }

    if (
      Object.hasOwn(body, "isFilterable") &&
      typeof body.isFilterable !== "boolean"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid filterable status",
      });
    }

    if (
      Object.hasOwn(body, "attributeSortOrder") &&
      (!Number.isSafeInteger(body.attributeSortOrder) ||
        body.attributeSortOrder < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute sort order",
      });
    }

    for (const key of keys) {
      attribute[key] = body[key];
    }

    attribute.updatedBy = req.user._id;

    await attribute.save();

    return res.status(200).json({
      success: true,
      message: "Attribute updated successfully",
      data: attribute,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 5. UPDATE ATTRIBUTE STATUS
// ==========================================

export const updateAttributeStatus = async (req, res) => {
  try {
    const { attributeId } = req.params;
    const { attributeStatus } = req.body || {};

    if (!isValidId(attributeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute ID",
      });
    }

    if (!ATTRIBUTE_STATUSES.includes(attributeStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute status",
      });
    }

    const attribute = await Attribute.findById(attributeId);

    if (!attribute) {
      return res.status(404).json({
        success: false,
        message: "Attribute not found",
      });
    }

    if (attribute.attributeStatus === attributeStatus) {
      return res.status(200).json({
        success: true,
        message: "No status changes required",
        data: attribute,
      });
    }

    if (attributeStatus === "Inactive") {
      const [used, mapped] = await Promise.all([
        hasAttributeDependency(attribute._id),
        Category.exists({ "categoryAttributes.attributeId": attribute._id }),
      ]);
      if (used || mapped) {
        return res.status(409).json({
          success: false,
          message: "Cannot deactivate an attribute used by products, variants or categories",
        });
      }
    }

    attribute.attributeStatus = attributeStatus;
    attribute.updatedBy = req.user._id;

    await attribute.save();

    return res.status(200).json({
      success: true,
      message: "Attribute status updated successfully",
      data: attribute,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 6. ADD ATTRIBUTE OPTIONS
// ==========================================

export const addAttributeOptions = async (req, res) => {
  try {
    const { attributeId } = req.params;
    const { options } = req.body || {};

    if (!isValidId(attributeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute ID",
      });
    }

    if (
      !Array.isArray(options) ||
      options.length === 0 ||
      options.length > 500
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid options are required",
      });
    }

    const attribute = await Attribute.findById(attributeId);

    if (!attribute) {
      return res.status(404).json({
        success: false,
        message: "Attribute not found",
      });
    }

    if (!OPTION_TYPES.includes(attribute.attributeType)) {
      return res.status(400).json({
        success: false,
        message: "This attribute does not support options",
      });
    }

    let newOptions;

    try {
      newOptions = options.map((option) =>
        normalizeOption(option, attribute.attributeType),
      );
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    const existingValues = new Set(
      attribute.attributeOptions.map((option) =>
        normalizeOptionValue(option.value),
      ),
    );

    for (const option of newOptions) {
      if (existingValues.has(option.value)) {
        return res.status(409).json({
          success: false,
          message: `Option "${option.value}" already exists`,
        });
      }

      existingValues.add(option.value);
    }

    if (attribute.attributeOptions.length + newOptions.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Maximum 500 options are allowed",
      });
    }

    attribute.attributeOptions.push(...newOptions);
    attribute.updatedBy = req.user._id;

    await attribute.save();

    return res.status(200).json({
      success: true,
      message: "Attribute options added successfully",
      data: attribute,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 7. EDIT ATTRIBUTE OPTION
// ==========================================

export const editAttributeOption = async (req, res) => {
  try {
    const { attributeId, optionValue } = req.params;
    const body = req.body || {};

    if (!isValidId(attributeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attribute ID",
      });
    }

    const allowedFields = ["label", "colorCode", "sortOrder", "isActive"];

    const keys = Object.keys(body);

    if (keys.length === 0 || keys.some((key) => !allowedFields.includes(key))) {
      return res.status(400).json({
        success: false,
        message: "Invalid or restricted option fields",
      });
    }

    const attribute = await Attribute.findById(attributeId);

    if (!attribute) {
      return res.status(404).json({
        success: false,
        message: "Attribute not found",
      });
    }

    const optionIndex = attribute.attributeOptions.findIndex(
      (option) =>
        normalizeOptionValue(option.value) ===
        normalizeOptionValue(optionValue),
    );

    if (optionIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "Attribute option not found",
      });
    }

    const existingOption = attribute.attributeOptions[optionIndex];

    let updatedOption;

    try {
      updatedOption = normalizeOption(
        {
          ...existingOption.toObject(),
          ...body,
        },
        attribute.attributeType,
      );

      // Preserve the original stored value.
      updatedOption.value = existingOption.value;
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (existingOption.isActive && !updatedOption.isActive) {
      const [used, mapped] = await Promise.all([
        hasAttributeDependency(attribute._id, existingOption.value),
        Category.exists({
          categoryAttributes: { $elemMatch: {
            attributeId: attribute._id,
            allowedOptions: existingOption.value,
          } },
        }),
      ]);
      if (used || mapped) {
        return res.status(409).json({
          success: false,
          message: "Cannot deactivate an option used by products, variants or explicitly allowed by a category",
        });
      }
    }

    attribute.attributeOptions[optionIndex] = updatedOption;

    if (!attribute.attributeOptions.some((option) => option.isActive)) {
      return res.status(409).json({
        success: false,
        message: "At least one active option must remain",
      });
    }

    attribute.updatedBy = req.user._id;

    await attribute.save();

    return res.status(200).json({
      success: true,
      message: "Attribute option updated successfully",
      data: attribute,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
