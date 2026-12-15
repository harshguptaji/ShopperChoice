import Category from "../models/categoryModel.js";
import Attribute from "../models/attributeModel.js";

import {
  normalizeId,
  productError,
  getProductCategory,
  getAvailableOptions,
} from "../services/productValidationService.js";

const handleError = (res, error) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (error.name === "VersionError") {
    return res.status(409).json({
      success: false,
      message: "Category was updated. Please retry.",
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  console.error(error);

  return res.status(500).json({
    success: false,
    message: "Unable to process category options",
  });
};

// ==========================================
// GET PRODUCT FORM ATTRIBUTES
// ==========================================

export const getProductFormAttributes = async (req, res) => {
  try {
    const { category, mappingMap } = await getProductCategory(
      req.params.categoryId,
    );

    const attributes = [];

    for (const [id, config] of mappingMap) {
      const { attribute, mapping } = config;

      if (attribute.attributeStatus !== "Active") {
        continue;
      }

      const globalOptions = (attribute.attributeOptions || []).filter(
        (option) => option.isActive,
      );

      const categoryOptions = getAvailableOptions(attribute, mapping);

      const allowedValues = new Set(
        categoryOptions.map((option) => option.value),
      );

      const otherGlobalOptions = globalOptions.filter(
        (option) => !allowedValues.has(option.value),
      );

      attributes.push({
        attributeId: id,

        attributeName: attribute.attributeName,
        attributeCode: attribute.attributeCode,
        attributeType: attribute.attributeType,

        attributeUnit: attribute.attributeUnit,
        attributeMin: attribute.attributeMin,
        attributeMax: attribute.attributeMax,

        isRequired: mapping.isRequired,

        isFilterable: mapping.isFilterable && attribute.isFilterable,

        isVariantAttribute:
          mapping.isVariantAttribute && attribute.isVariantAttribute,

        optionMode: mapping.allowedOptions?.length ? "Custom" : "All",

        categoryOptions,
        otherGlobalOptions,

        sortOrder: mapping.sortOrder,
      });
    }

    attributes.sort((a, b) => a.sortOrder - b.sortOrder);

    return res.status(200).json({
      success: true,

      data: {
        categoryId: category._id,
        categoryName: category.categoryName,
        attributes,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// APPEND GLOBAL OPTIONS TO CATEGORY
// ==========================================

export const appendCategoryAttributeOptions = async (req, res) => {
  try {
    const categoryId = normalizeId(req.params.categoryId);
    const attributeId = normalizeId(req.params.attributeId);

    const { options } = req.body;

    if (
      !Array.isArray(options) ||
      !options.length ||
      options.length > 100 ||
      options.some(
        (value) =>
          typeof value !== "string" ||
          !value.trim() ||
          value.trim().length > 100,
      )
    ) {
      productError("Invalid options array");
    }

    const values = [
      ...new Set(options.map((value) => value.trim().toLowerCase())),
    ];

    const category = await Category.findOne({
      _id: categoryId,
      categoryStatus: "Active",
    });

    if (!category) {
      productError("Active category not found", 404);
    }

    const mapping = category.categoryAttributes.find(
      (item) => String(item.attributeId) === attributeId,
    );

    if (!mapping) {
      productError("Attribute is not assigned to category");
    }

    const attribute = await Attribute.findOne({
      _id: attributeId,
      attributeStatus: "Active",
    }).lean();

    if (!attribute) {
      productError("Active attribute not found", 404);
    }

    if (!["Select", "MultiSelect", "Color"].includes(attribute.attributeType)) {
      productError("Attribute does not support options");
    }

    const activeValues = new Set(
      attribute.attributeOptions
        .filter((option) => option.isActive)
        .map((option) => option.value),
    );

    for (const value of values) {
      if (!activeValues.has(value)) {
        productError(`Invalid global option: ${value}`);
      }
    }

    // Empty allowedOptions means ALL active global options.
    // Never convert it into a restricted list accidentally.

    if (!mapping.allowedOptions.length) {
      return res.status(200).json({
        success: true,
        message: "Options are already available in this category",
        data: {
          allowedOptions: [],
          optionMode: "All",
        },
      });
    }

    const updated = await Category.findOneAndUpdate(
      {
        _id: categoryId,
        __v: category.__v,
        categoryStatus: "Active",

        categoryAttributes: {
          $elemMatch: {
            attributeId,
            "allowedOptions.0": { $exists: true },
          },
        },
      },

      {
        $addToSet: {
          "categoryAttributes.$.allowedOptions": {
            $each: values,
          },
        },

        $set: {
          updatedBy: req.user._id,
        },

        $inc: {
          __v: 1,
        },
      },

      {
        new: true,
        runValidators: true,
      },
    );

    if (!updated) {
      productError("Category configuration changed. Retry.", 409);
    }

    const updatedMapping = updated.categoryAttributes.find(
      (item) => String(item.attributeId) === attributeId,
    );

    return res.status(200).json({
      success: true,
      message: "Options added to category successfully",

      data: {
        attributeId,
        allowedOptions: updatedMapping.allowedOptions,
        optionMode: "Custom",
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};
