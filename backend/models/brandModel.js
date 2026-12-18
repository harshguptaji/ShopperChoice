
import mongoose from "mongoose";

const brandSchema = new mongoose.Schema(
  {
    brandName: {
      type: String,
      required: [true, "Brand name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    brandSlug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 150,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },

    brandDescription: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    brandLogo: {
      publicId: {
        type: String,
        default: "",
      },

      url: {
        type: String,
        default: "",
      },
    },

    brandStatus: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
    },

    brandFeatured: {
      type: Boolean,
      default: false,
    },

    brandSortOrder: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    brandSEO: {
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
    },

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
  }
);


// INDEXES

brandSchema.index(
  { brandName: 1 },
  {
    unique: true,
    collation: {
      locale: "en",
      strength: 2,
    },
  }
);

brandSchema.index({
  brandStatus: 1,
  brandSortOrder: 1,
});

brandSchema.index({
  brandFeatured: 1,
  brandStatus: 1,
});

const Brand = mongoose.model("Brand", brandSchema);

export default Brand;
