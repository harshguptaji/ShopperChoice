import mongoose from "mongoose";

const categoryAttributeSchema = new mongoose.Schema(
  {
    attributeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Attribute",
      required: true,
    },

    isRequired: {
      type: Boolean,
      default: false,
    },

    isFilterable: {
      type: Boolean,
      default: true,
    },

    isVariantAttribute: {
      type: Boolean,
      default: false,
    },

    allowedOptions: {
      type: [String],
      default: [],
    },

    sortOrder: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },
  },
  { _id: false }
);

const categorySchema = new mongoose.Schema(
  {
    categoryName: {
      type: String,
      required: [true, "Category name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    categorySlug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 150,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },

    categoryDescription: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    categoryImage: {
      publicId: {
        type: String,
        default: "",
      },

      url: {
        type: String,
        default: "",
      },

      altText: {
        type: String,
        maxlength: 200,
        default: "",
      },
    },

    parentCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },

    categoryAncestors: {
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
        message: "Invalid category hierarchy",
      },
    },

    categoryAttributes: {
      type: [categoryAttributeSchema],
      default: [],
      validate: {
        validator: function (attributes) {
          const ids = attributes.map(
            (item) => String(item.attributeId)
          );

          return (
            attributes.length <= 50 &&
            new Set(ids).size === ids.length
          );
        },
        message: "Duplicate or excessive category attributes",
      },
    },

    categoryStatus: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
    },

    categorySortOrder: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    categoryFeatured: {
      type: Boolean,
      default: false,
    },

    categorySEO: {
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
        type: [String],
        default: [],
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


// VALIDATE CATEGORY HIERARCHY

categorySchema.pre("validate", function () {
  const categoryId = String(this._id);

  const ancestors = this.categoryAncestors.map(String);

  if (
    String(this.parentCategory) === categoryId ||
    ancestors.includes(categoryId)
  ) {
    this.invalidate(
      "parentCategory",
      "Category cannot be its own ancestor"
    );
  }

  if (!this.parentCategory && ancestors.length > 0) {
    this.invalidate(
      "categoryAncestors",
      "Root category cannot have ancestors"
    );
  }

  if (
    this.parentCategory &&
    ancestors[ancestors.length - 1] !==
      String(this.parentCategory)
  ) {
    this.invalidate(
      "categoryAncestors",
      "Parent category must be the last ancestor"
    );
  }
});


// INDEXES

categorySchema.index({
  parentCategory: 1,
  categoryStatus: 1,
  categorySortOrder: 1,
});

categorySchema.index({
  categoryAncestors: 1,
  categoryStatus: 1,
});

categorySchema.index({
  categoryFeatured: 1,
  categoryStatus: 1,
});

categorySchema.index(
  {
    parentCategory: 1,
    categoryName: 1,
  },
  {
    unique: true,
    collation: {
      locale: "en",
      strength: 2,
    },
  }
);

const Category = mongoose.model(
  "Category",
  categorySchema
);

export default Category;
