import mongoose from "mongoose";

import {
  productImageSchema,
  productAttributeSchema,
  validateProductImages,
  validateProductAttributes,
  validateMoney,
} from "./shared/productSchemas.js";

// ==========================================
// PRODUCT VARIANT SCHEMA
// ==========================================

const productVariantSchema = new mongoose.Schema(
  {
    // ======================================
    // PRODUCT REFERENCE
    // ======================================

    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      immutable: true,
    },

    // ======================================
    // VARIANT IDENTIFICATION
    // ======================================

    variantSKU: {
      type: String,
      required: [true, "Variant SKU is required"],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 100,
    },

    variantBarcode: {
      type: String,
      trim: true,
      maxlength: 100,
      default: undefined,

      set: (value) => {
        if (value === null || value === undefined) {
          return undefined;
        }

        if (typeof value !== "string") {
          return value;
        }

        const normalizedBarcode = value.trim();

        return normalizedBarcode || undefined;
      },
    },

    variantName: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },

    variantCombinationKey: {
      type: String,
      required: true,
      maxlength: 2000,
    },

    isDefaultVariant: {
      type: Boolean,
      default: false,
    },

    // ======================================
    // VARIANT ATTRIBUTES
    // ======================================

    variantAttributes: {
      type: [productAttributeSchema],
      default: [],

      validate: {
        validator: (attributes) =>
          attributes.length <= 5 &&
          validateProductAttributes(attributes) &&
          attributes.every((attribute) => !Array.isArray(attribute.value)),

        message: "Invalid variant attributes",
      },
    },

    // ======================================
    // INDEPENDENT VARIANT PRICING
    // ALL PRICES IN INTEGER PAISE
    // ======================================

    variantMRP: {
      type: Number,
      required: true,
      validate: validateMoney,
    },

    variantSellingPrice: {
      type: Number,
      required: true,
      validate: validateMoney,
    },

    variantCostPrice: {
      type: Number,
      default: null,
      select: false,

      validate: {
        validator: (value) => value === null || validateMoney(value),

        message: "Invalid variant cost price",
      },
    },

    // ======================================
    // INDEPENDENT VARIANT INVENTORY
    // ======================================

    variantStock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    variantReservedStock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    variantLowStockThreshold: {
      type: Number,
      required: true,
      default: 5,
      min: 0,
      validate: Number.isSafeInteger,
    },

    // ======================================
    // EXACT VARIANT SPECIFIC IMAGES
    // ======================================

    variantImages: {
      type: [productImageSchema],
      default: [],

      validate: {
        validator: validateProductImages,
        message: "Invalid variant images",
      },
    },

    // ======================================
    // SHIPPING INFORMATION
    // ======================================

    variantShipping: {
      weightInGrams: {
        type: Number,
        default: 0,
        min: 0,
        validate: Number.isSafeInteger,
      },

      lengthInCM: {
        type: Number,
        default: 0,
        min: 0,
        validate: Number.isFinite,
      },

      widthInCM: {
        type: Number,
        default: 0,
        min: 0,
        validate: Number.isFinite,
      },

      heightInCM: {
        type: Number,
        default: 0,
        min: 0,
        validate: Number.isFinite,
      },
    },

    // ======================================
    // VARIANT STATUS
    // ======================================

    variantStatus: {
      type: String,
      required: true,
      enum: ["Draft", "Active", "Inactive", "Archived"],
      default: "Draft",
    },

    variantSortOrder: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    // ======================================
    // ADMIN TRACKING
    // ======================================

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },

  // ==========================================
  // SCHEMA CONFIGURATION
  // ==========================================

  {
    timestamps: true,

    optimisticConcurrency: true,

    // PROTECT SENSITIVE FIELDS IN JSON RESPONSE

    toJSON: {
      virtuals: true,

      transform: function (doc, ret) {
        delete ret.variantCostPrice;
        delete ret.__v;

        return ret;
      },
    },

    // PROTECT SENSITIVE FIELDS IN PLAIN OBJECTS

    toObject: {
      virtuals: true,

      transform: function (doc, ret) {
        delete ret.variantCostPrice;
        delete ret.__v;

        return ret;
      },
    },
  },
);

// ==========================================
// VARIANT VALIDATION
// ==========================================

productVariantSchema.pre("validate", function () {
  // ========================================
  // GENERATE UNIQUE COMBINATION KEY
  // ========================================

  if (!validateProductAttributes(this.variantAttributes)) {
    this.invalidate("variantAttributes", "Invalid variant attributes");
  } else {
    const attributes = this.variantAttributes
      .map((attribute) => [String(attribute.attributeId), attribute.value])
      .sort((a, b) => a[0].localeCompare(b[0]));

    this.variantCombinationKey =
      attributes.length === 0 ? "default" : JSON.stringify(attributes);
  }

  // ========================================
  // PRICE VALIDATION
  // ========================================

  if (this.variantSellingPrice > this.variantMRP) {
    this.invalidate("variantSellingPrice", "Selling price cannot exceed MRP");
  }

  // ========================================
  // ACTIVE VARIANT VALIDATION
  // ========================================

  if (this.variantStatus === "Active" && this.variantSellingPrice <= 0) {
    this.invalidate(
      "variantSellingPrice",
      "Active variants require a valid selling price",
    );
  }

  // ========================================
  // DEFAULT VARIANT VALIDATION
  // ========================================

  if (this.isDefaultVariant && this.variantStatus === "Archived") {
    this.invalidate(
      "isDefaultVariant",
      "Archived variants cannot be default variants",
    );
  }

  // ========================================
  // INVENTORY VALIDATION
  // ========================================

  if (this.variantReservedStock > this.variantStock) {
    this.invalidate(
      "variantReservedStock",
      "Reserved stock cannot exceed physical stock",
    );
  }

  // ========================================
  // ARCHIVED VARIANT INVENTORY VALIDATION
  // ========================================

  if (
    this.variantStatus === "Archived" &&
    (this.variantStock > 0 || this.variantReservedStock > 0)
  ) {
    this.invalidate(
      "variantStatus",
      "Archived variants cannot contain physical or reserved stock",
    );
  }
});

// ==========================================
// VIRTUAL FIELDS
// ==========================================

// ==========================================
// AVAILABLE STOCK
// ==========================================

productVariantSchema.virtual("variantAvailableStock").get(function () {
  return this.variantStock - this.variantReservedStock;
});

// ==========================================
// DISCOUNT PERCENTAGE
// ==========================================

productVariantSchema.virtual("variantDiscount").get(function () {
  if (!this.variantMRP) return 0;

  return Number(
    (
      ((this.variantMRP - this.variantSellingPrice) / this.variantMRP) *
      100
    ).toFixed(2),
  );
});

// ==========================================
// LOW STOCK STATUS
// ==========================================

productVariantSchema.virtual("variantIsLowStock").get(function () {
  return (
    this.variantStock - this.variantReservedStock <=
    this.variantLowStockThreshold
  );
});

// ==========================================
// DATABASE INDEXES
// ==========================================

// ==========================================
// PREVENT DUPLICATE VARIANT COMBINATIONS
// ==========================================

productVariantSchema.index(
  {
    productId: 1,
    variantCombinationKey: 1,
  },
  {
    unique: true,
  },
);

// ==========================================
// ONE DEFAULT VARIANT PER PRODUCT
// ==========================================

productVariantSchema.index(
  {
    productId: 1,
    isDefaultVariant: 1,
  },
  {
    unique: true,

    partialFilterExpression: {
      isDefaultVariant: true,
    },
  },
);

// ==========================================
// UNIQUE BARCODE IF PROVIDED
// ==========================================

productVariantSchema.index(
  {
    variantBarcode: 1,
  },
  {
    unique: true,

    partialFilterExpression: {
      variantBarcode: {
        $type: "string",
      },
    },
  },
);

// ==========================================
// PRODUCT VARIANT PRICE FILTER
// ==========================================

productVariantSchema.index({
  productId: 1,
  variantStatus: 1,
  variantSellingPrice: 1,
});

// ==========================================
// DYNAMIC VARIANT FILTER
// ==========================================

productVariantSchema.index({
  "variantAttributes.attributeId": 1,
  "variantAttributes.value": 1,
  variantStatus: 1,
  productId: 1,
});

// ==========================================
// EXPORT MODEL
// ==========================================

const ProductVariant = mongoose.model("ProductVariant", productVariantSchema);

export default ProductVariant;
