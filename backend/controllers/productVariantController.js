import ProductVariant from "../models/productVariantModel.js";

import { randomBytes } from "node:crypto";

import {
  getProductCategory,
  validateVariantConfiguration,
  validateVariantAttributes,
} from "../services/productValidationService.js";

import {
  handle,
  ok,
  fail,
  fields,
  money,
  transaction,
  product,
  variant,
  editable,
  refreshProductSummary,
  safeVariant,
  costAllowed,
} from "../services/productSummaryService.js";

import { recordStock } from "./inventoryController.js";

// ==========================================
// VARIANT CONFIGURATION
// ==========================================

const MAX_VARIANTS = 200;

const VARIANT_STATUSES = ["Draft", "Active", "Inactive", "Archived"];
const ALLOWED_VARIANT_STATUS_TRANSITIONS = {
  Draft: ["Active", "Inactive", "Archived"],
  Active: ["Inactive", "Archived"],
  Inactive: ["Active", "Archived"],
  Archived: [],
};

const EDITABLE_VARIANT_FIELDS = [
  "variantSKU",
  "variantBarcode",
  "variantName",
  "variantMRP",
  "variantSellingPrice",
  "variantCostPrice",
  "variantLowStockThreshold",
  "variantShipping",
  "variantSortOrder",
];

const SHIPPING_FIELDS = [
  "weightInGrams",
  "lengthInCM",
  "widthInCM",
  "heightInCM",
];

// ==========================================
// CHECK VARIANT EDITABILITY
// ==========================================

const editableVariant = (variantDocument) => {
  if (variantDocument.variantStatus === "Archived") {
    fail("Archived variant is read-only", 409);
  }
};

// ==========================================
// CONVERT TO PLAIN OBJECT
// ==========================================

const toPlainObject = (value) => {
  if (value && typeof value.toObject === "function") {
    return value.toObject();
  }

  return value || {};
};

// ==========================================
// GENERATE VARIANT SKU
// ==========================================

const generateVariantSKU = (productCode) => {
  const suffix = randomBytes(6).toString("hex").toUpperCase();

  return `${productCode}-${suffix}`;
};

// ==========================================
// VALIDATE VARIANT SKU
// ==========================================

const validateSKU = (value) => {
  if (typeof value !== "string") {
    fail("Invalid SKU");
  }

  const normalized = value.trim().toUpperCase();

  if (!/^[A-Z0-9_-]{3,100}$/.test(normalized)) {
    fail("SKU must contain 3–100 letters, numbers, hyphens or underscores");
  }

  return normalized;
};

// ==========================================
// VALIDATE VARIANT BARCODE
// ==========================================

const validateBarcode = (value) => {
  // REMOVE EXISTING BARCODE

  if (value === null) {
    return undefined;
  }

  if (typeof value !== "string") {
    fail("Invalid barcode");
  }

  const normalized = value.trim();

  if (!normalized) {
    return undefined;
  }

  if (normalized.length > 100) {
    fail("Barcode cannot exceed 100 characters");
  }

  return normalized;
};

// ==========================================
// VALIDATE VARIANT NAME
// ==========================================

const validateVariantName = (value) => {
  if (typeof value !== "string") {
    fail("Invalid variant name");
  }

  const normalized = value.trim();

  if (normalized.length > 200) {
    fail("Variant name cannot exceed 200 characters");
  }

  return normalized;
};

// ==========================================
// VALIDATE SHIPPING INFORMATION
// ==========================================

const validateShipping = (shipping, existingShipping) => {
  fields(shipping, SHIPPING_FIELDS);

  const result = {
    ...toPlainObject(existingShipping),
  };

  for (const [key, value] of Object.entries(shipping)) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      fail(`Invalid shipping field: ${key}`);
    }

    if (key === "weightInGrams" && !Number.isSafeInteger(value)) {
      fail("Shipping weight must be an integer in grams");
    }

    result[key] = value;
  }

  return result;
};

// ==========================================
// APPLY VARIANT FIELD UPDATES
// ==========================================

const applyVariantFields = (variantDocument, body, req) => {
  for (const key of EDITABLE_VARIANT_FIELDS) {
    if (!Object.hasOwn(body, key)) {
      continue;
    }

    const value = body[key];

    switch (key) {
      // ====================================
      // SKU
      // ====================================

      case "variantSKU":
        variantDocument.variantSKU = validateSKU(value);

        break;

      // ====================================
      // BARCODE
      // ====================================

      case "variantBarcode":
        variantDocument.variantBarcode = validateBarcode(value);

        break;

      // ====================================
      // VARIANT NAME
      // ====================================

      case "variantName":
        variantDocument.variantName = validateVariantName(value);

        break;

      // ====================================
      // MRP
      // ====================================

      case "variantMRP":
        variantDocument.variantMRP = money(value, "variant MRP", 1);

        break;

      // ====================================
      // SELLING PRICE
      // ====================================

      case "variantSellingPrice":
        variantDocument.variantSellingPrice = money(value, "selling price", 1);

        break;

      // ====================================
      // PURCHASE COST
      // ====================================

      case "variantCostPrice":
        if (!costAllowed(req)) {
          fail("Purchase cost permission required", 403);
        }

        variantDocument.variantCostPrice =
          value === null ? null : money(value, "purchase cost");

        break;

      // ====================================
      // LOW STOCK THRESHOLD
      // ====================================

      case "variantLowStockThreshold":
        variantDocument.variantLowStockThreshold = money(
          value,
          "low stock threshold",
        );

        break;

      // ====================================
      // SORT ORDER
      // ====================================

      case "variantSortOrder":
        variantDocument.variantSortOrder = money(value, "variant sort order");

        break;

      // ====================================
      // SHIPPING
      // ====================================

      case "variantShipping":
        variantDocument.variantShipping = validateShipping(
          value,
          variantDocument.variantShipping,
        );

        break;

      default:
        fail(`Unsupported variant field: ${key}`);
    }
  }

  // ========================================
  // VALIDATE FINAL PRICING
  // ========================================

  money(variantDocument.variantMRP, "variant MRP", 1);

  money(variantDocument.variantSellingPrice, "selling price", 1);

  if (variantDocument.variantSellingPrice > variantDocument.variantMRP) {
    fail("Selling price cannot exceed MRP");
  }
};

// ==========================================
// VALIDATE EXISTING VARIANT ATTRIBUTES
// ==========================================

const validateExistingVariantAttributes = async (
  productDocument,
  variantDocument,
  session,
) => {
  const { mappingMap } = await getProductCategory(
    String(productDocument.productCategory),
    true,
    session,
  );

  const dimensions = validateVariantConfiguration(
    productDocument.productType,

    productDocument.productVariantAttributes.map(String),

    mappingMap,
  );

  return validateVariantAttributes(
    variantDocument.variantAttributes.map((item) => toPlainObject(item)),

    dimensions,

    mappingMap,
  );
};

// ==========================================
// ADD PRODUCT VARIANT
// ==========================================

export const addVariant = handle(async (req, res) => {
  fields(req.body, [
    ...EDITABLE_VARIANT_FIELDS,
    "variantAttributes",
    "variantStock",
    "variantStatus",
  ]);

  const result = await transaction(async (session) => {
    // FETCH PRODUCT

    const productDocument = await product(req, session);

    editable(productDocument);

    // ==================================
    // ONLY VARIABLE PRODUCTS
    // ==================================

    if (productDocument.productType !== "Variable") {
      fail("Cannot add variants to Simple product");
    }

    // ==================================
    // CHECK VARIANT LIMIT
    // ==================================

    const totalVariants = await ProductVariant.countDocuments({
      productId: productDocument._id,
    }).session(session);

    if (totalVariants >= MAX_VARIANTS) {
      fail(`Maximum ${MAX_VARIANTS} variants allowed per product`, 409);
    }

    // ==================================
    // VALIDATE CATEGORY CONFIGURATION
    // ==================================

    const { mappingMap } = await getProductCategory(
      String(productDocument.productCategory),
      true,
      session,
    );

    const dimensions = validateVariantConfiguration(
      productDocument.productType,

      productDocument.productVariantAttributes.map(String),

      mappingMap,
    );

    // ==================================
    // VALIDATE VARIANT ATTRIBUTES
    // ==================================

    const attributes = validateVariantAttributes(
      req.body.variantAttributes,
      dimensions,
      mappingMap,
    );

    // ==================================
    // VALIDATE VARIANT STATUS
    // ==================================

    const status =
      req.body.variantStatus ??
      (productDocument.productStatus === "Active" ? "Active" : "Draft");

    if (!["Draft", "Active", "Inactive"].includes(status)) {
      fail("Invalid variant status");
    }

    // ==================================
    // VALIDATE OPENING STOCK
    // ==================================

    const openingStock = money(req.body.variantStock ?? 0, "opening stock");

    // ==================================
    // GENERATE COMBINATION KEY
    // ==================================

    const combinationKey = JSON.stringify(
      attributes
        .map((item) => [String(item.attributeId), item.value])
        .sort((a, b) => a[0].localeCompare(b[0])),
    );

    // ==================================
    // CHECK DUPLICATE COMBINATION
    // ==================================

    const existingVariant = await ProductVariant.exists({
      productId: productDocument._id,

      variantCombinationKey: combinationKey,
    }).session(session);

    if (existingVariant) {
      fail("A variant with this attribute combination already exists", 409);
    }

    // ==================================
    // DETERMINE DISPLAY ORDER
    // ==================================

    let nextSortOrder;
    if (Object.hasOwn(req.body, "variantSortOrder")) {
      nextSortOrder = money(req.body.variantSortOrder, "variant sort order");
    } else {
      const lastVariant = await ProductVariant.findOne({
        productId: productDocument._id,
      })
        .sort({ variantSortOrder: -1, _id: -1 })
        .select("variantSortOrder")
        .session(session)
        .lean();
      nextSortOrder = money(
        lastVariant ? lastVariant.variantSortOrder + 1 : 0,
        "variant sort order",
      );
    }

    // ==================================
    // CREATE VARIANT DOCUMENT
    // ==================================

    const variantDocument = new ProductVariant({
      productId: productDocument._id,

      variantSKU: generateVariantSKU(productDocument.productCode),

      variantAttributes: attributes,

      variantCombinationKey: combinationKey,

      variantStatus: status,

      variantStock: openingStock,

      variantReservedStock: 0,

      variantSortOrder: nextSortOrder,

      isDefaultVariant: false,

      createdBy: req.user._id,
    });

    // ==================================
    // APPLY REQUEST FIELDS
    // ==================================

    applyVariantFields(variantDocument, req.body, req);

    // ==================================
    // SAVE VARIANT
    // ==================================

    await variantDocument.save({
      session,
    });

    // ==================================
    // RECORD OPENING INVENTORY
    // ==================================

    if (openingStock > 0) {
      await recordStock({
        p: productDocument,

        v: variantDocument,

        previousStock: 0,

        change: openingStock,

        type: "OpeningStock",

        reason: "New variant opening stock",

        key: `opening-stock:${variantDocument._id}`,

        actor: req.user._id,

        session,
      });
    }

    // ==================================
    // REFRESH PRODUCT SUMMARY
    // ==================================

    productDocument.updatedBy = req.user._id;

    await refreshProductSummary(productDocument, session);

    return safeVariant(variantDocument);
  });

  return ok(res, result, 201);
});

// ==========================================
// EDIT PRODUCT VARIANT
// ==========================================

export const editVariant = handle(async (req, res) => {
  fields(req.body, EDITABLE_VARIANT_FIELDS);

  if (Object.keys(req.body).length === 0) {
    fail("No variant changes provided");
  }

  const result = await transaction(async (session) => {
    // FETCH PRODUCT

    const productDocument = await product(req, session);

    editable(productDocument);

    // FETCH VARIANT

    const variantDocument = await variant(req, session);

    editableVariant(variantDocument);

    // ==================================
    // APPLY VARIANT UPDATES
    // ==================================

    applyVariantFields(variantDocument, req.body, req);

    variantDocument.updatedBy = req.user._id;

    // ==================================
    // SAVE VARIANT
    // ==================================

    await variantDocument.save({
      session,
    });

    // ==================================
    // REFRESH PRODUCT SUMMARY
    // ==================================

    productDocument.updatedBy = req.user._id;

    await refreshProductSummary(productDocument, session);

    return safeVariant(variantDocument);
  });

  return ok(res, result);
});

// ==========================================
// UPDATE VARIANT STATUS
// ==========================================

export const updateVariantStatus = handle(async (req, res) => {
  fields(req.body, ["variantStatus"]);

  const status = req.body.variantStatus;

  if (!VARIANT_STATUSES.includes(status)) {
    fail("Invalid variant status");
  }

  const result = await transaction(async (session) => {
    // FETCH PRODUCT

    const productDocument = await product(req, session);

    editable(productDocument);

    // FETCH VARIANT

    const variantDocument = await variant(req, session);

    // ==================================
    // HANDLE IDENTICAL STATUS REQUEST
    // ==================================

    if (variantDocument.variantStatus === status) {
      return safeVariant(variantDocument);
    }

    editableVariant(variantDocument);
    if (
      !ALLOWED_VARIANT_STATUS_TRANSITIONS[
        variantDocument.variantStatus
      ]?.includes(status)
    ) {
      fail(
        `Cannot change variant status from ${variantDocument.variantStatus} to ${status}`,
        409,
      );
    }

    // ==================================
    // ARCHIVE VALIDATION
    // ==================================

    if (status === "Archived") {
      if (variantDocument.variantStock > 0) {
        fail("Variant must have zero physical stock before archiving", 409);
      }

      if (variantDocument.variantReservedStock > 0) {
        fail("Release all stock reservations before archiving", 409);
      }

      if (variantDocument.isDefaultVariant) {
        fail("Default variant cannot be archived", 409);
      }
    }

    // ==================================
    // PROTECT ACTIVE DEFAULT VARIANT
    // ==================================

    if (
      status !== "Active" &&
      variantDocument.isDefaultVariant &&
      productDocument.productStatus === "Active"
    ) {
      fail("Select another active default variant first", 409);
    }

    // ==================================
    // ACTIVATE VARIANT
    // ==================================

    if (status === "Active") {
      await validateExistingVariantAttributes(
        productDocument,
        variantDocument,
        session,
      );

      money(variantDocument.variantMRP, "variant MRP", 1);

      money(variantDocument.variantSellingPrice, "selling price", 1);

      if (variantDocument.variantSellingPrice > variantDocument.variantMRP) {
        fail("Selling price cannot exceed MRP");
      }
    }

    // ==================================
    // UPDATE VARIANT STATUS
    // ==================================

    variantDocument.variantStatus = status;

    variantDocument.updatedBy = req.user._id;

    await variantDocument.save({
      session,
    });

    // ==================================
    // REFRESH PRODUCT SUMMARY
    // ==================================

    productDocument.updatedBy = req.user._id;

    await refreshProductSummary(productDocument, session);

    return safeVariant(variantDocument);
  });

  return ok(res, result);
});

// ==========================================
// SET DEFAULT VARIANT
// ==========================================

export const setDefaultVariant = handle(async (req, res) => {
  fields(req.body ?? {}, []);

  const result = await transaction(async (session) => {
    // FETCH PRODUCT

    const productDocument = await product(req, session);

    editable(productDocument);

    // FETCH TARGET VARIANT

    const variantDocument = await variant(req, session);

    editableVariant(variantDocument);

    // ==================================
    // DEFAULT MUST BE ACTIVE
    // ==================================

    if (variantDocument.variantStatus !== "Active") {
      fail("Default variant must be active");
    }

    // ==================================
    // ALREADY DEFAULT
    // ==================================

    if (variantDocument.isDefaultVariant) {
      return safeVariant(variantDocument);
    }

    // ==================================
    // VALIDATE TARGET ATTRIBUTES
    // ==================================

    await validateExistingVariantAttributes(
      productDocument,
      variantDocument,
      session,
    );

    // ==================================
    // REMOVE PREVIOUS DEFAULT
    // ==================================

    await ProductVariant.updateMany(
      {
        productId: productDocument._id,

        isDefaultVariant: true,

        _id: {
          $ne: variantDocument._id,
        },
      },

      {
        $set: {
          isDefaultVariant: false,

          updatedBy: req.user._id,
        },

        $inc: {
          __v: 1,
        },
      },

      {
        session,
        runValidators: true,
      },
    );

    // ==================================
    // ASSIGN NEW DEFAULT
    // ==================================

    variantDocument.isDefaultVariant = true;

    variantDocument.updatedBy = req.user._id;

    await variantDocument.save({
      session,
    });

    // ==================================
    // REFRESH PRODUCT SUMMARY
    // ==================================

    productDocument.updatedBy = req.user._id;

    await refreshProductSummary(productDocument, session);

    return safeVariant(variantDocument);
  });

  return ok(res, result);
});
