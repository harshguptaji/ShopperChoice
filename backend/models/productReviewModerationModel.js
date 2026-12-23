import mongoose from "mongoose";

const { Schema } = mongoose;

const REVIEW_STATUSES = ["Pending", "Approved", "Rejected", "Hidden"];

const productReviewModerationSchema = new Schema(
  {
    reviewId: {
      type: Schema.Types.ObjectId,
      refPath: "reviewModel",
      required: true,
      immutable: true,
    },
    reviewModel: {
      type: String,
      enum: ["ProductReview", "ProductReviewSample"],
      default: "ProductReview",
      required: true,
      immutable: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      immutable: true,
    },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    action: {
      type: String,
      enum: ["Created", "StatusChanged"],
      required: true,
      immutable: true,
    },
    previousStatus: {
      type: String,
      enum: [...REVIEW_STATUSES, null],
      default: null,
      immutable: true,
    },
    newStatus: {
      type: String,
      enum: REVIEW_STATUSES,
      required: true,
      immutable: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
      immutable: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

productReviewModerationSchema.pre("validate", function () {
  if (this.action === "Created" && this.previousStatus !== null) {
    this.invalidate("previousStatus", "New reviews have no previous status");
  }

  if (
    this.action === "StatusChanged" &&
    (!this.previousStatus || this.previousStatus === this.newStatus)
  ) {
    this.invalidate("previousStatus", "A different previous status is required");
  }

  if (
    ["Hidden", "Rejected"].includes(this.newStatus) &&
    !this.reason?.trim()
  ) {
    this.invalidate("reason", "Moderation reason is required");
  }
});

productReviewModerationSchema.index({
  reviewId: 1,
  createdAt: -1,
  _id: -1,
});

productReviewModerationSchema.index({
  performedBy: 1,
  createdAt: -1,
});

export default mongoose.model(
  "ProductReviewModeration",
  productReviewModerationSchema,
);