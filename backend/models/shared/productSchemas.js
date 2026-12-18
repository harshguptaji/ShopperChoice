import mongoose from "mongoose";

// ==========================================
// SHARED PRODUCT CONFIGURATION
// ==========================================

const MAX_PRODUCT_IMAGES = 10;

const MAX_PRODUCT_ATTRIBUTES = 50;

const MAX_MULTISELECT_VALUES = 100;

const MAX_ATTRIBUTE_STRING_LENGTH = 500;

const MAX_OPTION_VALUE_LENGTH = 100;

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
// PRODUCT IMAGE SCHEMA
// ==========================================

export const productImageSchema = new mongoose.Schema(
  {
    // CLOUDINARY PUBLIC ID

    publicId: {
      type: String,
      required: [true, "Image public ID is required"],
      trim: true,
      maxlength: 500,
    },

    // CLOUDINARY SECURE URL

    url: {
      type: String,
      required: [true, "Image URL is required"],
      trim: true,
      maxlength: 2048,

      validate: {
        validator: validateImageURL,
        message: "Invalid HTTPS image URL",
      },
    },

    // IMAGE ALTERNATIVE TEXT

    altText: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },

    // PRIMARY IMAGE

    isPrimary: {
      type: Boolean,
      default: false,
    },

    // IMAGE DISPLAY ORDER

    sortOrder: {
      type: Number,
      default: 0,
      min: 0,

      validate: {
        validator: Number.isSafeInteger,
        message: "Image sort order must be an integer",
      },
    },
  },
  {
    _id: false,
  },
);

// ==========================================
// VALIDATE DYNAMIC ATTRIBUTE VALUE
// ==========================================

const validateAttributeValue = (value) => {
  // ========================================
  // STRING VALUE
  // Select, Color, Text
  // ========================================

  if (typeof value === "string") {
    return (
      value.trim().length > 0 && value.length <= MAX_ATTRIBUTE_STRING_LENGTH
    );
  }

  // ========================================
  // NUMBER VALUE
  // ========================================

  if (typeof value === "number") {
    return Number.isFinite(value);
  }

  // ========================================
  // BOOLEAN VALUE
  // ========================================

  if (typeof value === "boolean") {
    return true;
  }

  // ========================================
  // MULTISELECT VALUE
  // ========================================

  if (Array.isArray(value)) {
    if (value.length === 0 || value.length > MAX_MULTISELECT_VALUES) {
      return false;
    }

    const validOptions = value.every(
      (item) =>
        typeof item === "string" &&
        item.trim().length > 0 &&
        item.length <= MAX_OPTION_VALUE_LENGTH,
    );

    if (!validOptions) {
      return false;
    }

    // PREVENT DUPLICATE OPTIONS

    const normalizedOptions = value.map((item) => item.trim().toLowerCase());

    return new Set(normalizedOptions).size === normalizedOptions.length;
  }

  // REJECT OBJECTS, NULL AND UNSUPPORTED VALUES

  return false;
};

// ==========================================
// DYNAMIC PRODUCT ATTRIBUTE SCHEMA
// ==========================================

export const productAttributeSchema = new mongoose.Schema(
  {
    // ATTRIBUTE REFERENCE

    attributeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Attribute",
      required: [true, "Attribute ID is required"],
    },

    // ATTRIBUTE VALUE

    value: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, "Attribute value is required"],

      validate: {
        validator: validateAttributeValue,
        message: "Invalid product attribute value",
      },
    },
  },
  {
    _id: false,
  },
);

// ==========================================
// VALIDATE PRODUCT IMAGE ARRAY
// ==========================================

export const validateProductImages = (images) => {
  // VALIDATE ARRAY

  if (!Array.isArray(images)) {
    return false;
  }

  // MAXIMUM IMAGE LIMIT

  if (images.length > MAX_PRODUCT_IMAGES) {
    return false;
  }

  // EMPTY IMAGE ARRAY IS ALLOWED

  if (images.length === 0) {
    return true;
  }

  // VALIDATE IMAGE OBJECTS

  const validImages = images.every(
    (image) =>
      image &&
      typeof image === "object" &&
      typeof image.publicId === "string" &&
      image.publicId.trim().length > 0 &&
      image.publicId.length <= 500 &&
      typeof image.url === "string" &&
      image.url.length <= 2048 &&
      validateImageURL(image.url) &&
      typeof image.isPrimary === "boolean",
  );

  if (!validImages) {
    return false;
  }

  // PREVENT DUPLICATE CLOUDINARY PUBLIC IDS

  const publicIds = images.map((image) => image.publicId.trim());

  if (new Set(publicIds).size !== publicIds.length) {
    return false;
  }

  // EXACTLY ONE PRIMARY IMAGE

  const primaryImages = images.filter((image) => image.isPrimary === true);

  return primaryImages.length === 1;
};

// ==========================================
// VALIDATE PRODUCT ATTRIBUTE ARRAY
// ==========================================

export const validateProductAttributes = (attributes) => {
  // VALIDATE ARRAY

  if (!Array.isArray(attributes)) {
    return false;
  }

  // MAXIMUM ATTRIBUTE LIMIT

  if (attributes.length > MAX_PRODUCT_ATTRIBUTES) {
    return false;
  }

  // EMPTY ATTRIBUTE ARRAY IS ALLOWED

  if (attributes.length === 0) {
    return true;
  }

  // VALIDATE ATTRIBUTE OBJECTS

  const validAttributes = attributes.every(
    (attribute) =>
      attribute &&
      typeof attribute === "object" &&
      mongoose.isObjectIdOrHexString(attribute.attributeId) &&
      validateAttributeValue(attribute.value),
  );

  if (!validAttributes) {
    return false;
  }

  // PREVENT DUPLICATE ATTRIBUTE IDS

  const attributeIds = attributes.map((attribute) =>
    String(attribute.attributeId).toLowerCase(),
  );

  return new Set(attributeIds).size === attributeIds.length;
};

// ==========================================
// VALIDATE MONEY IN INTEGER PAISE
// ==========================================

export const validateMoney = (value) => {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
};
