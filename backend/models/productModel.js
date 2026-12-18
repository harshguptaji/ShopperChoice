import mongoose from "mongoose";

import {
  productImageSchema,
  productAttributeSchema,
  validateProductImages,
  validateProductAttributes,
  validateMoney,
} from "./shared/productSchemas.js";

// ==========================================
// ATTRIBUTE SPECIFIC IMAGE SCHEMA
// ==========================================

const productAttributeImageSchema = new mongoose.Schema(
  {
    attributeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Attribute",
      required: true,
    },

    attributeValue: {
      type: mongoose.Schema.Types.Mixed,
      required: true,

      validate: {
        validator: (value) =>
          (typeof value === "string" &&
            value.trim().length > 0 &&
            value.length <= 100) ||
          (typeof value === "number" && Number.isFinite(value)) ||
          typeof value === "boolean",

        message: "Invalid attribute image value",
      },
    },

    images: {
      type: [productImageSchema],
      required: true,

      validate: {
        validator: (images) =>
          images.length > 0 && validateProductImages(images),

        message: "Invalid attribute images",
      },
    },
  },
  {
    _id: false,
  },
);

// ==========================================
// MAIN PRODUCT SCHEMA
// ==========================================

const productSchema = new mongoose.Schema(
  {
    // ======================================
    // BASIC PRODUCT INFORMATION
    // ======================================

    productName: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      minlength: 3,
      maxlength: 200,
    },

    productSlug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 250,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },

    productCode: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      uppercase: true,
      trim: true,
      maxlength: 60,
    },

    productShortDescription: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    productDescription: {
      type: String,
      trim: true,
      maxlength: 30000,
      default: "",
    },

    // ======================================
    // CATEGORY AND BRAND
    // ======================================

    productCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },

    productCategoryAncestors: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Category",
        },
      ],
      default: [],

      validate: {
        validator: (values) =>
          values.length <= 5 &&
          new Set(values.map(String)).size === values.length,

        message: "Invalid product category hierarchy",
      },
    },

    productBrand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
      default: null,
    },

    productTags: {
      type: [String],
      default: [],

      validate: {
        validator: (tags) =>
          tags.length <= 30 &&
          tags.every((tag) => tag.trim().length > 0 && tag.length <= 100),

        message: "Invalid product tags",
      },
    },

    // ======================================
    // PRODUCT TYPE
    // ======================================

    productType: {
      type: String,
      enum: ["Simple", "Variable"],
      default: "Simple",
    },

    // ======================================
    // COMMON PRODUCT IMAGES
    // ======================================

    productImages: {
      type: [productImageSchema],
      default: [],

      validate: {
        validator: validateProductImages,
        message: "Invalid product images",
      },
    },

    // ======================================
    // ATTRIBUTE SPECIFIC IMAGES
    // ======================================

    productAttributeImages: {
      type: [productAttributeImageSchema],
      default: [],

      validate: {
        validator: function (groups) {
          const keys = groups.map((group) =>
            JSON.stringify([String(group.attributeId), group.attributeValue]),
          );

          return groups.length <= 100 && new Set(keys).size === keys.length;
        },

        message: "Duplicate or excessive attribute image groups",
      },
    },

    // ======================================
    // IMAGE ATTRIBUTE PRIORITY
    // ======================================

    productImageAttributePriority: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Attribute",
        },
      ],
      default: [],

      validate: {
        validator: (values) =>
          values.length <= 5 &&
          new Set(values.map(String)).size === values.length,

        message: "Invalid image attribute priority",
      },
    },

    // ======================================
    // COMMON PRODUCT ATTRIBUTES
    // ======================================

    productAttributes: {
      type: [productAttributeSchema],
      default: [],

      validate: {
        validator: validateProductAttributes,

        message: "Duplicate or excessive product attributes",
      },
    },

    // ======================================
    // VARIANT ATTRIBUTE DEFINITIONS
    // ======================================

    productVariantAttributes: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Attribute",
        },
      ],
      default: [],

      validate: {
        validator: (values) =>
          values.length <= 5 &&
          new Set(values.map(String)).size === values.length,

        message: "Invalid variant attributes",
      },
    },

    // ======================================
    // CALCULATED PRICE SUMMARY
    // ALL PRICES IN INTEGER PAISE
    // ======================================

    productMinMRP: {
      type: Number,
      default: 0,
      validate: validateMoney,
    },

    productMaxMRP: {
      type: Number,
      default: 0,
      validate: validateMoney,
    },

    productMinPrice: {
      type: Number,
      default: 0,
      validate: validateMoney,
    },

    productMaxPrice: {
      type: Number,
      default: 0,
      validate: validateMoney,
    },

    productMaxDiscount: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
      validate: Number.isFinite,
    },

    // ======================================
    // TAX INFORMATION
    // ======================================

    productGST: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      validate: Number.isFinite,
    },

    productHSNCode: {
      type: String,
      trim: true,
      default: "",
      match: /^(?:\d{4}|\d{6}|\d{8})?$/,
    },

    // ======================================
    // CALCULATED INVENTORY SUMMARY
    // ======================================

    productTotalStock: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    productAvailableStock: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    productInStock: {
      type: Boolean,
      default: false,
    },

    productTotalVariants: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    // ======================================
    // RATINGS AND REVIEWS
    // ======================================

    productAvgRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    productTotalReviews: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    // ======================================
    // PRODUCT STATUS
    // ======================================

    productStatus: {
      type: String,
      enum: ["Draft", "Active", "Inactive", "Archived"],
      default: "Draft",
    },

    productFeatured: {
      type: Boolean,
      default: false,
    },

    productPublishedAt: {
      type: Date,
      default: null,
    },

    // ======================================
    // RETURN AND REPLACEMENT POLICY
    // ======================================

    productReturnPolicy: {
      isReturnable: {
        type: Boolean,
        default: false,
      },

      returnDays: {
        type: Number,
        default: 0,
        min: 0,
        max: 365,
        validate: Number.isSafeInteger,
      },

      isReplaceable: {
        type: Boolean,
        default: false,
      },

      replacementDays: {
        type: Number,
        default: 0,
        min: 0,
        max: 365,
        validate: Number.isSafeInteger,
      },
    },

    // ======================================
    // SEO INFORMATION
    // ======================================

    productSEO: {
      metaTitle: {
        type: String,
        trim: true,
        maxlength: 160,
        default: "",
      },

      metaDescription: {
        type: String,
        trim: true,
        maxlength: 320,
        default: "",
      },

      metaKeywords: {
        type: [
          {
            type: String,
            trim: true,
            maxlength: 100,
          },
        ],

        default: [],

        validate: {
          validator: (keywords) =>
            Array.isArray(keywords) &&
            keywords.length <= 30 &&
            keywords.every(
              (keyword) =>
                typeof keyword === "string" && keyword.trim().length > 0,
            ) &&
            new Set(keywords.map((keyword) => keyword.trim().toLowerCase()))
              .size === keywords.length,

          message: "Invalid or duplicate SEO keywords",
        },
      },
    },

    // ======================================
    // MLM CONFIGURATION
    // ======================================

    productMLM: {
      isEligible: {
        type: Boolean,
        default: false,
      },

      businessVolume: {
        type: Number,
        default: 0,
        min: 0,
        validate: Number.isFinite,
      },

      pointValue: {
        type: Number,
        default: 0,
        min: 0,
        validate: Number.isFinite,
      },

      commissionPlanId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "CommissionPlan",
        default: null,
      },
    },

    // ======================================
    // EXISTING WEBSITE MIGRATION
    // ======================================

    legacyProductId: {
      type: String,
      trim: true,
      immutable: true,
      default: undefined,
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
  {
    timestamps: true,
    optimisticConcurrency: true,
  },
);

// PRODUCT VALIDATION
productSchema.pre("validate", function () {
  const variantAttributeIds = new Set(
    this.productVariantAttributes.map(String),
  );

  const imageAttributeIds = new Set(
    this.productAttributeImages.map((group) =>
      String(group.attributeId),
    ),
  );

  // ==========================================
  // CATEGORY HIERARCHY VALIDATION
  // ==========================================

  if (
    this.productCategory &&
    this.productCategoryAncestors.some(
      (ancestorId) =>
        String(ancestorId) === String(this.productCategory),
    )
  ) {
    this.invalidate(
      "productCategoryAncestors",
      "Product category cannot be its own ancestor",
    );
  }

  // ==========================================
  // SIMPLE PRODUCT VALIDATION
  // ==========================================

  if (this.productType === "Simple") {
    if (this.productVariantAttributes.length > 0) {
      this.invalidate(
        "productVariantAttributes",
        "Simple products cannot have variant attributes",
      );
    }

    if (this.productAttributeImages.length > 0) {
      this.invalidate(
        "productAttributeImages",
        "Simple products cannot have attribute image groups",
      );
    }

    if (this.productImageAttributePriority.length > 0) {
      this.invalidate(
        "productImageAttributePriority",
        "Simple products cannot have image attribute priority",
      );
    }

    if (this.productTotalVariants > 1) {
      this.invalidate(
        "productTotalVariants",
        "Simple products can have only one variant",
      );
    }
  }

  // ==========================================
  // VARIABLE PRODUCT VALIDATION
  // ==========================================

  if (
    this.productType === "Variable" &&
    this.productVariantAttributes.length === 0
  ) {
    this.invalidate(
      "productVariantAttributes",
      "Variable products require variant attributes",
    );
  }

  // ==========================================
  // VALIDATE ATTRIBUTE IMAGE GROUPS
  // ==========================================

  for (const group of this.productAttributeImages) {
    if (!variantAttributeIds.has(String(group.attributeId))) {
      this.invalidate(
        "productAttributeImages",
        "Image groups must reference product variant attributes",
      );
    }
  }

  // ==========================================
  // VALIDATE IMAGE ATTRIBUTE PRIORITY
  // ==========================================

  const priorityIds = new Set(
    this.productImageAttributePriority.map(String),
  );

  for (const attributeId of priorityIds) {
    if (!imageAttributeIds.has(attributeId)) {
      this.invalidate(
        "productImageAttributePriority",
        "Image priority must reference an existing image group attribute",
      );
    }
  }

  if (priorityIds.size !== imageAttributeIds.size) {
    this.invalidate(
      "productImageAttributePriority",
      "All image group attributes must have a priority",
    );
  }

  // ==========================================
  // PREVENT DUPLICATE COMMON AND VARIANT ATTRIBUTES
  // ==========================================

  for (const attribute of this.productAttributes) {
    if (variantAttributeIds.has(String(attribute.attributeId))) {
      this.invalidate(
        "productAttributes",
        "An attribute cannot be both common and variant-specific",
      );
    }
  }

  // ==========================================
  // ACTIVE PRODUCT VALIDATION
  // ==========================================

  if (this.productStatus === "Active") {
    if (this.productImages.length === 0) {
      this.invalidate(
        "productImages",
        "Active products require default images",
      );
    }

    if (this.productTotalVariants === 0) {
      this.invalidate(
        "productTotalVariants",
        "Active products require at least one variant",
      );
    }

    if (this.productMinPrice <= 0) {
      this.invalidate(
        "productMinPrice",
        "Active products require valid pricing",
      );
    }
  }

  // ==========================================
  // PRICE RANGE VALIDATION
  // ==========================================

  if (
    this.productMinPrice > this.productMaxPrice ||
    this.productMinMRP > this.productMaxMRP
  ) {
    this.invalidate(
      "productMinPrice",
      "Invalid product price range",
    );
  }

  if (
    this.productMinPrice > this.productMinMRP ||
    this.productMaxPrice > this.productMaxMRP
  ) {
    this.invalidate(
      "productMinPrice",
      "Selling price summary cannot exceed MRP summary",
    );
  }

  // ==========================================
  // INVENTORY SUMMARY VALIDATION
  // ==========================================

  if (this.productAvailableStock > this.productTotalStock) {
    this.invalidate(
      "productAvailableStock",
      "Available stock cannot exceed total stock",
    );
  }

  if (this.productInStock !== (this.productAvailableStock > 0)) {
    this.invalidate(
      "productInStock",
      "Invalid stock availability summary",
    );
  }

  // ==========================================
  // RETURN POLICY VALIDATION
  // ==========================================

  if (
    this.productReturnPolicy.isReturnable !==
    (this.productReturnPolicy.returnDays > 0)
  ) {
    this.invalidate(
      "productReturnPolicy",
      "Invalid return policy",
    );
  }

  // ==========================================
  // REPLACEMENT POLICY VALIDATION
  // ==========================================

  if (
    this.productReturnPolicy.isReplaceable !==
    (this.productReturnPolicy.replacementDays > 0)
  ) {
    this.invalidate(
      "productReturnPolicy",
      "Invalid replacement policy",
    );
  }
});

// PRODUCT INDEXES

// LATEST PRODUCTS
productSchema.index({
  productStatus: 1,
  createdAt: -1,
  _id: -1,
});

// CATEGORY PRODUCTS

productSchema.index({
  productCategory: 1,
  productStatus: 1,
  createdAt: -1,
});

// PARENT CATEGORY PRODUCTS

productSchema.index({
  productCategoryAncestors: 1,
  productStatus: 1,
});

// BRAND FILTER

productSchema.index({
  productBrand: 1,
  productStatus: 1,
});

// PRICE FILTER

productSchema.index({
  productCategory: 1,
  productStatus: 1,
  productMinPrice: 1,
});

// DYNAMIC ATTRIBUTE FILTER

productSchema.index({
  productCategory: 1,
  productStatus: 1,
  "productAttributes.attributeId": 1,
  "productAttributes.value": 1,
});

// FEATURED PRODUCTS

productSchema.index({
  productFeatured: 1,
  productStatus: 1,
  createdAt: -1,
});

// PRODUCT SEARCH

productSchema.index({
  productName: "text",
  productShortDescription: "text",
  productTags: "text",
  productCode: "text",
});

// LEGACY PRODUCT MIGRATION

productSchema.index(
  {
    legacyProductId: 1,
  },
  {
    unique: true,

    partialFilterExpression: {
      legacyProductId: {
        $type: "string",
      },
    },
  },
);

// ==========================================
// EXPORT MODEL
// ==========================================

const Product = mongoose.model("Product", productSchema);

export default Product;
