
import mongoose from "mongoose";

const productReviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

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

    reviewRating: {
      type: Number,
      required: [true, "Rating is required"],
      min: 1,
      max: 5,
      validate: Number.isInteger,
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
      type: [
        {
          _id: false,

          publicId: {
            type: String,
            required: true,
          },

          url: {
            type: String,
            required: true,
            match: /^https:\/\//,
          },
        },
      ],
      default: [],
      validate: {
        validator: (images) =>
          images.length <= 5 &&
          new Set(images.map((image) => image.publicId))
            .size === images.length,
        message: "Invalid review images",
      },
    },

    isVerifiedPurchase: {
      type: Boolean,
      default: false,
    },

    reviewStatus: {
      type: String,
      enum: [
        "Pending",
        "Approved",
        "Rejected",
        "Hidden",
      ],
      default: "Pending",
    },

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
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);


// ONE REVIEW PER USER PER PRODUCT

productReviewSchema.index(
  {
    userId: 1,
    productId: 1,
  },
  { unique: true }
);

productReviewSchema.index({
  productId: 1,
  reviewStatus: 1,
  createdAt: -1,
});

productReviewSchema.index({
  productId: 1,
  reviewStatus: 1,
  reviewRating: 1,
});

productReviewSchema.index({
  reviewStatus: 1,
  createdAt: -1,
});

const ProductReview = mongoose.model(
  "ProductReview",
  productReviewSchema
);

export default ProductReview;
