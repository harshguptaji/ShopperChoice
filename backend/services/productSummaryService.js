import mongoose from "mongoose";

import Product from "../models/productModel.js";
import ProductVariant from "../models/productVariantModel.js";

import {
  productError,
  normalizeId,
  isObject,
} from "./productValidationService.js";

// ==========================================
// PRODUCT CONFIGURATION
// ==========================================

const COST_ACCESS_ROLES = [
  "Admin",
  "SubAdmin",
  "Financial",
];

// ==========================================
// COMMON ERROR AND ID HELPERS
// ==========================================

export const fail = productError;

export const id = normalizeId;

// ==========================================
// VALIDATE INTEGER MONEY / QUANTITY
// ==========================================

export const money = (value, name, min = 0) => {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < min
  ) {
    fail(`Invalid ${name}`);
  }

  return value;
};

// ==========================================
// VALIDATE REQUEST BODY FIELDS
// ==========================================

export const fields = (body, allowed) => {
  if (!isObject(body)) {
    fail("Invalid request body");
  }

  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) {
      fail(`Unsupported field: ${key}`);
    }
  }
};

// ==========================================
// CHECK COST PRICE PERMISSION
// ==========================================

export const costAllowed = (req) => {
  const roles = req.user?.userRole;

  if (!Array.isArray(roles)) {
    return false;
  }

  return roles.some((role) =>
    COST_ACCESS_ROLES.includes(role),
  );
};

// ==========================================
// SAFE VARIANT RESPONSE
// ==========================================

export const safeVariant = (variant) => {
  if (!variant) {
    return null;
  }

  const result =
    typeof variant.toObject === "function"
      ? variant.toObject({
          virtuals: true,
        })
      : { ...variant };

  // REMOVE SENSITIVE FIELDS

  delete result.variantCostPrice;
  delete result.__v;

  // CALCULATE AVAILABLE STOCK

  result.variantAvailableStock =
    result.variantStock - result.variantReservedStock;

  // CALCULATE DISCOUNT

  result.variantDiscount =
    result.variantMRP > 0
      ? Number(
          (
            ((result.variantMRP -
              result.variantSellingPrice) /
              result.variantMRP) *
            100
          ).toFixed(2),
        )
      : 0;

  // CALCULATE LOW STOCK STATUS

  result.variantIsLowStock =
    result.variantAvailableStock <=
    result.variantLowStockThreshold;

  return result;
};

// ==========================================
// CONTROLLER ERROR HANDLER
// ==========================================

export const handle = (fn) => {
  return async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      // ====================================
      // RESPONSE ALREADY STARTED
      // ====================================

      if (res.headersSent) {
        return next(error);
      }

      // ====================================
      // UNKNOWN TRANSACTION COMMIT RESULT
      // MUST RECEIVE HIGHEST PRIORITY
      // ====================================

      if (
        error.hasErrorLabel?.(
          "UnknownTransactionCommitResult",
        )
      ) {
        console.error(
          "Unknown product transaction result:",
          error,
        );

        return res.status(503).json({
          success: false,
          code: "TRANSACTION_RESULT_UNKNOWN",
          message:
            "The transaction result could not be confirmed. Verify the current record before retrying.",
        });
      }

      // ====================================
      // CUSTOM APPLICATION ERRORS
      // ====================================

      if (
        Number.isInteger(error.statusCode) &&
        error.statusCode >= 400 &&
        error.statusCode < 500
      ) {
        return res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
      }

      // ====================================
      // DUPLICATE DATABASE VALUE
      // ====================================

      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          code: "DUPLICATE_VALUE",
          message:
            "A product, SKU, barcode or other unique value already exists",
        });
      }

      // ====================================
      // CONCURRENT DOCUMENT UPDATE
      // ====================================

      if (error.name === "VersionError") {
        return res.status(409).json({
          success: false,
          code: "CONCURRENT_UPDATE",
          message:
            "The record was modified by another request. Refresh and try again.",
        });
      }

      // ====================================
      // MONGOOSE VALIDATION ERROR
      // ====================================

      if (error.name === "ValidationError") {
        const errors = Object.values(
          error.errors || {},
        ).map((item) => ({
          field: item.path,
          message: item.message,
        }));

        return res.status(400).json({
          success: false,
          code: "VALIDATION_ERROR",
          message: "Product validation failed",
          errors,
        });
      }

      // ====================================
      // INVALID DATABASE FIELD VALUE
      // ====================================

      if (error.name === "CastError") {
        return res.status(400).json({
          success: false,
          code: "INVALID_FIELD_VALUE",
          message: `Invalid value for ${error.path}`,
        });
      }

      // ====================================
      // TRANSACTION CONFLICT
      // ====================================

      if (
        error.hasErrorLabel?.(
          "TransientTransactionError",
        ) ||
        error.code === 112
      ) {
        return res.status(409).json({
          success: false,
          code: "TRANSACTION_CONFLICT",
          message:
            "A concurrent operation interrupted this request. Refresh and try again.",
        });
      }

      // ====================================
      // UNKNOWN SERVER ERROR
      // ====================================

      console.error(
        "Product operation failed:",
        error,
      );

      return res.status(500).json({
        success: false,
        code: "PRODUCT_OPERATION_FAILED",
        message:
          "Product operation failed; verify state before retrying",
      });
    }
  };
};

// ==========================================
// STANDARD SUCCESS RESPONSE
// ==========================================

export const ok = (res, data, status = 200) => {
  return res.status(status).json({
    success: true,
    data,
  });
};

// ==========================================
// MONGODB TRANSACTION HELPER
// ==========================================

export async function transaction(fn) {
  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(
      async () => {
        return await fn(session);
      },
      {
        readPreference: "primary",

        readConcern: {
          level: "snapshot",
        },

        writeConcern: {
          w: "majority",
        },
      },
    );
  } finally {
    await session.endSession();
  }
}

// ==========================================
// FETCH PRODUCT BY REQUEST PARAMETER
// ==========================================

export async function product(req, session = null) {
  const productId = id(req.params.productId);

  const result = await Product.findById(
    productId,
  ).session(session);

  if (!result) {
    fail("Product not found", 404);
  }

  return result;
}

// ==========================================
// FETCH VARIANT BELONGING TO PRODUCT
// ==========================================

export async function variant(req, session = null) {
  const productId = id(req.params.productId);

  const variantId = id(req.params.variantId);

  const result = await ProductVariant.findOne({
    _id: variantId,
    productId,
  }).session(session);

  if (!result) {
    fail("Variant not found", 404);
  }

  return result;
}

// ==========================================
// CHECK PRODUCT EDITABILITY
// ==========================================

export function editable(productDocument) {
  if (!productDocument) {
    fail("Product not found", 404);
  }

  if (productDocument.productStatus === "Archived") {
    fail("Archived product is read-only", 409);
  }
}

// ==========================================
// VALIDATE VARIANT STOCK AND PRICING
// ==========================================

const validateVariantSummaryData = (variant) => {
  // ========================================
  // PHYSICAL STOCK VALIDATION
  // ========================================

  money(
    variant.variantStock,
    "variant stock",
  );

  // ========================================
  // RESERVED STOCK VALIDATION
  // ========================================

  money(
    variant.variantReservedStock,
    "variant reserved stock",
  );

  if (
    variant.variantReservedStock >
    variant.variantStock
  ) {
    fail(
      "Reserved stock cannot exceed physical stock",
      409,
    );
  }

  // ========================================
  // ARCHIVED VARIANT STOCK PROTECTION
  // ========================================

  if (
    variant.variantStatus === "Archived" &&
    (
      variant.variantStock > 0 ||
      variant.variantReservedStock > 0
    )
  ) {
    fail(
      "Archived variant cannot contain physical or reserved stock",
      409,
    );
  }

  // ========================================
  // MRP VALIDATION
  // ========================================

  money(
    variant.variantMRP,
    "variant MRP",
  );

  // ========================================
  // SELLING PRICE VALIDATION
  // ========================================

  money(
    variant.variantSellingPrice,
    "variant selling price",
  );

  if (
    variant.variantSellingPrice >
    variant.variantMRP
  ) {
    fail(
      "Variant selling price cannot exceed MRP",
    );
  }

  // ========================================
  // ACTIVE VARIANT PRICE VALIDATION
  // ========================================

  if (
    variant.variantStatus === "Active" &&
    variant.variantSellingPrice <= 0
  ) {
    fail(
      "Active variant requires a valid selling price",
    );
  }
};

// ==========================================
// SAFE DISCOUNT CALCULATION
// ==========================================

const calculateDiscount = (variant) => {
  if (variant.variantMRP <= 0) {
    return 0;
  }

  return (
    ((variant.variantMRP -
      variant.variantSellingPrice) /
      variant.variantMRP) *
    100
  );
};

// ==========================================
// REFRESH PRODUCT SUMMARY
// ==========================================

export async function refreshProductSummary(
  productDocument,
  session,
) {
  // ========================================
  // VALIDATE PRODUCT AND TRANSACTION
  // ========================================

  if (!productDocument?._id) {
    fail("Invalid product document");
  }

  if (!session?.inTransaction()) {
    fail(
      "Product summary refresh requires an active transaction",
      500,
    );
  }

  // ========================================
  // FETCH ALL PRODUCT VARIANTS
  // ========================================

  const allVariants = await ProductVariant.find({
    productId: productDocument._id,
  }).session(session);

  // ========================================
  // NON-ARCHIVED VARIANTS
  // ========================================

  const variants = allVariants.filter(
    (variant) =>
      variant.variantStatus !== "Archived",
  );

  // ========================================
  // ACTIVE VARIANTS
  // ========================================

  const activeVariants = variants.filter(
    (variant) =>
      variant.variantStatus === "Active",
  );

  // ========================================
  // DEFAULT VARIANTS
  // ========================================

  const defaultVariants = allVariants.filter(
    (variant) => variant.isDefaultVariant,
  );

  // ========================================
  // VALIDATE ALL VARIANT DATA
  // ========================================

  for (const variant of allVariants) {
    validateVariantSummaryData(variant);
  }

  // ========================================
  // VALIDATE SIMPLE PRODUCT
  // ========================================

  if (
    productDocument.productType === "Simple" &&
    allVariants.length > 1
  ) {
    fail(
      "Simple product cannot contain multiple variants",
    );
  }

  // ========================================
  // VALIDATE DEFAULT VARIANT
  // ========================================

  if (defaultVariants.length > 1) {
    fail(
      "Product cannot contain multiple default variants",
      409,
    );
  }

  if (
    defaultVariants.some(
      (variant) =>
        variant.variantStatus === "Archived",
    )
  ) {
    fail(
      "Archived variant cannot be the default variant",
      409,
    );
  }

  // ========================================
  // VALIDATE ACTIVE PRODUCT
  // ========================================

  if (productDocument.productStatus === "Active") {
    // AT LEAST ONE ACTIVE VARIANT

    if (activeVariants.length === 0) {
      fail(
        "Active product requires at least one active variant",
      );
    }

    // EXACTLY ONE DEFAULT VARIANT

    if (defaultVariants.length !== 1) {
      fail(
        "Active product requires exactly one default variant",
      );
    }

    // DEFAULT VARIANT MUST BE ACTIVE

    if (
      defaultVariants[0].variantStatus !== "Active"
    ) {
      fail("Default variant must be active");
    }

    // SIMPLE PRODUCT MUST HAVE ONE VARIANT

    if (
      productDocument.productType === "Simple" &&
      variants.length !== 1
    ) {
      fail(
        "Active simple product requires exactly one variant",
      );
    }

    // COMMON PRODUCT IMAGES REQUIRED

    if (!productDocument.productImages?.length) {
      fail(
        "Active product requires common product images",
      );
    }
  }

  // ========================================
  // INITIALIZE SUMMARY VALUES
  // ========================================

  let totalStock = 0;

  let availableStock = 0;

  let minMRP = 0;

  let maxMRP = 0;

  let minPrice = 0;

  let maxPrice = 0;

  let maxDiscount = 0;

  // ========================================
  // CALCULATE TOTAL PHYSICAL STOCK
  // EXCLUDE ARCHIVED VARIANTS
  // ========================================

  for (const variant of variants) {
    totalStock += variant.variantStock;
  }

  // ========================================
  // CALCULATE ACTIVE VARIANT SUMMARY
  // ========================================

  for (
    let index = 0;
    index < activeVariants.length;
    index++
  ) {
    const variant = activeVariants[index];

    const mrp = variant.variantMRP;

    const sellingPrice =
      variant.variantSellingPrice;

    const available =
      variant.variantStock -
      variant.variantReservedStock;

    const discount =
      calculateDiscount(variant);

    // AVAILABLE STOCK

    availableStock += available;

    // INITIAL PRICE RANGE

    if (index === 0) {
      minMRP = mrp;

      maxMRP = mrp;

      minPrice = sellingPrice;

      maxPrice = sellingPrice;
    } else {
      // MINIMUM AND MAXIMUM MRP

      minMRP = Math.min(
        minMRP,
        mrp,
      );

      maxMRP = Math.max(
        maxMRP,
        mrp,
      );

      // MINIMUM AND MAXIMUM SELLING PRICE

      minPrice = Math.min(
        minPrice,
        sellingPrice,
      );

      maxPrice = Math.max(
        maxPrice,
        sellingPrice,
      );
    }

    // MAXIMUM DISCOUNT

    maxDiscount = Math.max(
      maxDiscount,
      discount,
    );
  }

  // ========================================
  // VALIDATE CALCULATED STOCK
  // ========================================

  money(
    totalStock,
    "total stock",
  );

  money(
    availableStock,
    "available stock",
  );

  if (availableStock > totalStock) {
    fail(
      "Available stock cannot exceed total stock",
      409,
    );
  }

  // ========================================
  // UPDATE PRODUCT SUMMARY
  // ========================================

  Object.assign(productDocument, {
    productTotalVariants: variants.length,

    productTotalStock: totalStock,

    productAvailableStock: availableStock,

    productMinMRP: minMRP,

    productMaxMRP: maxMRP,

    productMinPrice: minPrice,

    productMaxPrice: maxPrice,

    productMaxDiscount: Number(
      maxDiscount.toFixed(2),
    ),

    productInStock: availableStock > 0,
  });

  // ========================================
  // FORCE PRODUCT VERSION UPDATE
  // ========================================

  productDocument.increment();

  // ========================================
  // SAVE PRODUCT SUMMARY
  // ========================================

  await productDocument.save({
    session,
  });

  return productDocument;
}