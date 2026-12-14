import mongoose from "mongoose";

const attributeOptionSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    value: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    colorCode: {
      type: String,
      default: null,
      validate: {
        validator: (value) =>
          value === null || /^#[0-9a-fA-F]{6}$/.test(value),
        message: "Invalid color code",
      },
    },

    sortOrder: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

const attributeSchema = new mongoose.Schema(
  {
    attributeName: {
      type: String,
      required: [true, "Attribute name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    attributeCode: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      lowercase: true,
      trim: true,
      maxlength: 60,
      match: /^[a-z][a-z0-9_]*$/,
    },

    attributeType: {
      type: String,
      enum: [
        "Select",
        "MultiSelect",
        "Number",
        "Boolean",
        "Text",
        "Color",
      ],
      required: true,
    },

    attributeOptions: {
      type: [attributeOptionSchema],
      default: [],
      validate: {
        validator: function (options) {
          const values = options.map(
            (option) => option.value.toLowerCase()
          );

          return (
            options.length <= 500 &&
            new Set(values).size === values.length
          );
        },
        message: "Duplicate or excessive attribute options",
      },
    },

    attributeUnit: {
      type: String,
      trim: true,
      maxlength: 30,
      default: "",
    },

    attributeMin: {
      type: Number,
      default: null,
    },

    attributeMax: {
      type: Number,
      default: null,
    },

    isFilterable: {
      type: Boolean,
      default: true,
    },

    isVariantAttribute: {
      type: Boolean,
      default: false,
    },

    attributeStatus: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
    },

    attributeSortOrder: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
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


// VALIDATE ATTRIBUTE CONFIGURATION
attributeSchema.pre("validate", function () {
  const optionTypes = ["Select", "MultiSelect", "Color"];

  if (
    optionTypes.includes(this.attributeType) &&
    !this.attributeOptions.some((option) => option.isActive)
  ) {
    this.invalidate(
      "attributeOptions",
      "At least one active option is required"
    );
  }

  if (
    !optionTypes.includes(this.attributeType) &&
    this.attributeOptions.length > 0
  ) {
    this.invalidate(
      "attributeOptions",
      "This attribute type does not support options"
    );
  }

  if (
    this.isVariantAttribute &&
    !["Select", "Color", "Number", "Boolean"].includes(
      this.attributeType
    )
  ) {
    this.invalidate(
      "isVariantAttribute",
      "Invalid variant attribute type"
    );
  }

  if (
    this.attributeMin !== null &&
    this.attributeMax !== null &&
    this.attributeMin > this.attributeMax
  ) {
    this.invalidate(
      "attributeMax",
      "Maximum value must be greater than or equal to minimum"
    );
  }

  if (
    this.attributeType !== "Number" &&
    (this.attributeMin !== null || this.attributeMax !== null)
  ) {
    this.invalidate(
      "attributeMin",
      "Numeric limits require a Number attribute"
    );
  }
});


// INDEXES
attributeSchema.index({
  attributeStatus: 1,
  attributeSortOrder: 1,
});

const Attribute = mongoose.model("Attribute",attributeSchema);
export default Attribute;
