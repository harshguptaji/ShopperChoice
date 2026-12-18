import mongoose from "mongoose";

// ==========================================
// VALIDATE HTTPS IMAGE URL
// ==========================================

const validateImageURL = (value) => {
  if (typeof value !== "string") {
    return false;
  }

  try {
    const parsedURL = new URL(value);

    return (
      parsedURL.protocol === "https:" &&
      Boolean(parsedURL.hostname) &&
      !parsedURL.username &&
      !parsedURL.password
    );
  } catch {
    return false;
  }
};

// ==========================================
// REVIEW IMAGE SCHEMA
// ==========================================

const reviewImageSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,

      validate: {
        validator: validateImageURL,
        message: "Invalid HTTPS review image URL",
      },
    },
  },
  {
    _id: false,
  },
);

// ==========================================
// PRODUCT REVIEW SCHEMA
// ==========================================

const productReviewSchema = new mongoose.Schema(
  {
    // ======================================
    // CUSTOMER REFERENCE
    // ======================================

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    // ======================================
    // PRODUCT REFERENCE
    // ======================================

    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      immutable: true,
    },

    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProductVariant",
      default: null,
    },

    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },

    // ======================================
    // REVIEW INFORMATION
    // ======================================

    reviewRating: {
      type: Number,
      required: [true, "Rating is required"],
      min: 1,
      max: 5,

      validate: {
        validator: Number.isInteger,
        message: "Rating must be an integer between 1 and 5",
      },
    },

    reviewTitle: {
      type: String,
      trim: true,
      maxlength: 150,
      default: "",
    },

    reviewComment: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    // ======================================
    // REVIEW IMAGES
    // ======================================

    reviewImages: {
      type: [reviewImageSchema],
      default: [],

      validate: {
        validator: (images) => {
          if (!Array.isArray(images) || images.length > 5) {
            return false;
          }

          const validImages = images.every(
            (image) =>
              image &&
              typeof image.publicId === "string" &&
              image.publicId.trim().length > 0 &&
              image.publicId.length <= 500 &&
              typeof image.url === "string" &&
              image.url.length <= 2048 &&
              validateImageURL(image.url),
          );

          if (!validImages) {
            return false;
          }

          const publicIds = images.map((image) => image.publicId.trim());

          return new Set(publicIds).size === publicIds.length;
        },

        message: "Invalid or duplicate review images",
      },
    },

    // ======================================
    // VERIFIED PURCHASE
    // ======================================

    isVerifiedPurchase: {
      type: Boolean,
      required: true,
      default: false,
    },

    // ======================================
    // REVIEW STATUS
    // ======================================

    reviewStatus: {
      type: String,
      required: true,
      enum: ["Pending", "Approved", "Rejected", "Hidden"],
      default: "Pending",
    },

    // ======================================
    // REVIEW MODERATION
    // ======================================

    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    moderatedAt: {
      type: Date,
      default: null,
    },

    moderationReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
  },

  // ========================================
  // SCHEMA CONFIGURATION
  // ========================================

  {
    timestamps: true,

    optimisticConcurrency: true,
  },
);

// ==========================================
// REVIEW VALIDATION
// ==========================================

productReviewSchema.pre("validate", function () {
  // ========================================
  // VERIFIED PURCHASE VALIDATION
  // ========================================

  if (this.isVerifiedPurchase && !this.orderId) {
    this.invalidate(
      "orderId",
      "Verified purchase reviews require an order reference",
    );
  }

  // ========================================
  // MODERATION INFORMATION VALIDATION
  // ========================================

  const moderatedStatuses = ["Approved", "Rejected", "Hidden"];

  if (moderatedStatuses.includes(this.reviewStatus)) {
    if (!this.moderatedBy) {
      this.invalidate("moderatedBy", "Moderator reference is required");
    }

    if (!this.moderatedAt) {
      this.invalidate("moderatedAt", "Moderation date is required");
    }
  }

  // ========================================
  // MODERATION REASON VALIDATION
  // ========================================

  if (
    ["Rejected", "Hidden"].includes(this.reviewStatus) &&
    !this.moderationReason?.trim()
  ) {
    this.invalidate("moderationReason", "Moderation reason is required");
  }

  // ========================================
  // PENDING REVIEW VALIDATION
  // ========================================

  if (
    this.reviewStatus === "Pending" &&
    (this.moderatedBy || this.moderatedAt || this.moderationReason?.trim())
  ) {
    this.invalidate(
      "reviewStatus",
      "Pending reviews cannot contain current moderation information",
    );
  }
});

// ==========================================
// DATABASE INDEXES
// ==========================================

// ONE REVIEW PER USER PER PRODUCT

productReviewSchema.index(
  {
    userId: 1,
    productId: 1,
  },
  {
    unique: true,
  },
);

// PRODUCT REVIEW HISTORY

productReviewSchema.index({
  productId: 1,
  reviewStatus: 1,
  createdAt: -1,
  _id: -1,
});

// PRODUCT RATING FILTER

productReviewSchema.index({
  productId: 1,
  reviewStatus: 1,
  reviewRating: 1,
});

// ADMIN REVIEW MODERATION

productReviewSchema.index({
  reviewStatus: 1,
  createdAt: -1,
  _id: -1,
});

// CUSTOMER REVIEW HISTORY

productReviewSchema.index({
  userId: 1,
  createdAt: -1,
  _id: -1,
});

// ==========================================
// EXPORT MODEL
// ==========================================

const ProductReview = mongoose.model("ProductReview", productReviewSchema);

export default ProductReview;
