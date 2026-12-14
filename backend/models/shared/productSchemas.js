
import mongoose from "mongoose";


// PRODUCT IMAGE SCHEMA
export const productImageSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      required: true,
      trim: true,
    },

    url: {
      type: String,
      required: true,
      trim: true,
      match: /^https:\/\//,
    },

    altText: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },

    isPrimary: {
      type: Boolean,
      default: false,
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


// DYNAMIC PRODUCT ATTRIBUTE SCHEMA

export const productAttributeSchema =
  new mongoose.Schema(
    {
      attributeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Attribute",
        required: true,
      },

      value: {
        type: mongoose.Schema.Types.Mixed,
        required: true,

        validate: {
          validator: function (value) {
            if (typeof value === "string") {
              return (
                value.trim().length > 0 &&
                value.length <= 500
              );
            }

            if (typeof value === "number") {
              return Number.isFinite(value);
            }

            if (typeof value === "boolean") {
              return true;
            }

            if (Array.isArray(value)) {
              return (
                value.length > 0 &&
                value.length <= 100 &&
                value.every(
                  (item) =>
                    typeof item === "string" &&
                    item.trim().length > 0 &&
                    item.length <= 100
                ) &&
                new Set(value).size === value.length
              );
            }

            return false;
          },

          message: "Invalid product attribute value",
        },
      },
    },
    { _id: false }
  );


// VALIDATE IMAGE ARRAY

export const validateProductImages = (images) => {
  const publicIds = images.map(
    (image) => image.publicId
  );

  const primaryImages = images.filter(
    (image) => image.isPrimary
  );

  return (
    images.length <= 10 &&
    new Set(publicIds).size === publicIds.length &&
    primaryImages.length === (images.length > 0 ? 1 : 0)
  );
};


// VALIDATE ATTRIBUTE ARRAY

export const validateProductAttributes = (attributes) => {
  const attributeIds = attributes.map(
    (attribute) => String(attribute.attributeId)
  );

  return (
    attributes.length <= 50 &&
    new Set(attributeIds).size === attributeIds.length
  );
};


// VALIDATE MONEY IN INTEGER PAISE

export const validateMoney = (value) =>
  Number.isSafeInteger(value) && value >= 0;
