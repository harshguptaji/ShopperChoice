import mongoose from "mongoose";
import { dummyReviewEnabled } from "../services/reviewMode.js";

const { Schema } = mongoose;

const REVIEW_STATUSES = ["Pending", "Approved", "Rejected", "Hidden"];


const validateImageURL = (value) => {
  if (typeof value !== "string") return false;

  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
};

export const reviewImageSchema = new Schema(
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
  { _id: false },
);

const productReviewSchema = new Schema(
  {
    // The real customer providing feedback, not the admin who records it.
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      immutable: true,
    },
    variantId: {
      type: Schema.Types.ObjectId,
      ref: "ProductVariant",
      default: null,
      immutable: true,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      default: null,
      immutable: true,
    },

    // Record who actually submitted the review.
    // Legacy documents may not have submittedBy.
    reviewSource: {
      type: String,
      enum: ["Customer", "AdminEntered", "Dummy"],
      default: "Customer",
      immutable: true,
    },
    submittedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      immutable: true,
      required: function () {
        return this.isNew || ["AdminEntered", "Dummy"].includes(this.reviewSource);
      },
    },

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
    reviewImages: {
      type: [reviewImageSchema],
      default: [],
      validate: {
        validator: (images) =>
          Array.isArray(images) &&
          images.length <= 5 &&
          images.every(
            (image) =>
              image &&
              typeof image.publicId === "string" &&
              image.publicId.trim().length > 0 &&
              image.publicId.length <= 500 &&
              typeof image.url === "string" &&
              image.url.length <= 2048 &&
              validateImageURL(image.url),
          ) &&
          new Set(images.map((image) => image.publicId.trim())).size === images.length,
        message: "Invalid or duplicate review images",
      },
    },

    // Only the server can set this, after checking the actual delivered order.
    // This schema does not establish whether an order really exists.
    isVerifiedPurchase: {
      type: Boolean,
      required: true,
      default: false,
      immutable: true,
    },

    reviewStatus: {
      type: String,
      required: true,
      enum: REVIEW_STATUSES,
      default: "Approved",
    },
    moderatedBy: {
      type: Schema.Types.ObjectId,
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
  {
    timestamps: true,
    optimisticConcurrency: true,
  },
);

productReviewSchema.pre("validate", function () {
  if (this.reviewSource === "Dummy") {
    if (this.isNew && !dummyReviewEnabled()) {
      this.invalidate("reviewSource", "Dummy reviews require an isolated test database");
    }
    if (this.isVerifiedPurchase || this.orderId) {
      this.invalidate("isVerifiedPurchase", "Dummy reviews cannot claim a verified purchase");
    }
  }
  // Only a verified order may set the verified-purchase badge.
  // Until the Order module is integrated, new genuine feedback is unverified.
  if (this.isVerifiedPurchase && !this.orderId) {
    this.invalidate("orderId", "Verified reviews require an order reference");
  }

  if (this.isNew && !this.isVerifiedPurchase && this.orderId) {
    this.invalidate("orderId", "Unverified reviews cannot claim an order reference");
  }

  if (
    this.reviewSource === "Customer" &&
    this.submittedBy &&
    String(this.submittedBy) !== String(this.userId)
  ) {
    this.invalidate("submittedBy", "Customer reviews must be submitted by their author");
  }

  // New reviews are visible by default; no administrator approval is required.
  // Existing Pending and Rejected documents remain readable for migration.
  if (this.isNew && this.reviewStatus !== "Approved") {
    this.invalidate("reviewStatus", "New genuine reviews must be approved automatically");
  }

  if (["Hidden", "Rejected"].includes(this.reviewStatus)) {
    if (!this.moderatedBy) this.invalidate("moderatedBy", "Moderator is required");
    if (!this.moderatedAt) this.invalidate("moderatedAt", "Moderation date is required");
    if (!this.moderationReason?.trim()) {
      this.invalidate("moderationReason", "Moderation reason is required");
    }
  }

  if (
    this.isNew &&
    (this.moderatedBy || this.moderatedAt || this.moderationReason?.trim())
  ) {
    this.invalidate("moderatedBy", "New reviews cannot contain moderation details");
  }
});

// One review per actual buyer and product, regardless of variant/order/status.
// Verify this unique index exists in the database before enabling submissions.
productReviewSchema.index(
  { userId: 1, productId: 1 },
  { unique: true },
);

productReviewSchema.index({
  productId: 1,
  reviewStatus: 1,
  createdAt: -1,
  _id: -1,
});

productReviewSchema.index({
  productId: 1,
  reviewStatus: 1,
  reviewRating: 1,
});

productReviewSchema.index({
  reviewStatus: 1,
  createdAt: -1,
  _id: -1,
});

productReviewSchema.index({
  userId: 1,
  createdAt: -1,
  _id: -1,
});

export default mongoose.model("ProductReview", productReviewSchema);