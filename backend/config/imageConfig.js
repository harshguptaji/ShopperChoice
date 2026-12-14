
export const IMAGE_CONFIG = Object.freeze({
  category: {
    minWidth: 300,
    minHeight: 300,

    maxWidth: 800,
    maxHeight: 800,

    maxInputSize: 5 * 1024 * 1024,
    targetSize: 150 * 1024,

    quality: 85,
    minQuality: 55,

    maxFiles: 1,
  },

  brand: {
    minWidth: 100,
    minHeight: 100,

    maxWidth: 500,
    maxHeight: 500,

    maxInputSize: 3 * 1024 * 1024,
    targetSize: 80 * 1024,

    quality: 90,
    minQuality: 60,

    maxFiles: 1,
  },

  product: {
    minWidth: 500,
    minHeight: 500,

    maxWidth: 1600,
    maxHeight: 1600,

    maxInputSize: 8 * 1024 * 1024,
    targetSize: 300 * 1024,

    quality: 85,
    minQuality: 55,

    maxFiles: 10,
  },

  variant: {
    minWidth: 500,
    minHeight: 500,

    maxWidth: 1600,
    maxHeight: 1600,

    maxInputSize: 8 * 1024 * 1024,
    targetSize: 300 * 1024,

    quality: 85,
    minQuality: 55,

    maxFiles: 10,
  },

  banner: {
    minWidth: 800,
    minHeight: 300,

    maxWidth: 1920,
    maxHeight: 1080,

    maxInputSize: 8 * 1024 * 1024,
    targetSize: 300 * 1024,

    quality: 85,
    minQuality: 55,

    maxFiles: 1,
  },

  profile: {
    minWidth: 150,
    minHeight: 150,

    maxWidth: 500,
    maxHeight: 500,

    maxInputSize: 3 * 1024 * 1024,
    targetSize: 80 * 1024,

    quality: 85,
    minQuality: 55,

    maxFiles: 1,
  },

  review: {
    minWidth: 200,
    minHeight: 200,

    maxWidth: 1000,
    maxHeight: 1000,

    maxInputSize: 5 * 1024 * 1024,
    targetSize: 150 * 1024,

    quality: 80,
    minQuality: 50,

    maxFiles: 5,
  },
});


// ==========================================
// ALLOWED IMAGE FORMATS
// ==========================================

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

export const ALLOWED_IMAGE_FORMATS = [
  "jpeg",
  "png",
  "webp",
  "heif",
  "avif",
];


// ==========================================
// MAXIMUM INPUT PIXELS
// ==========================================

// Protect against excessively large decoded images.

export const MAX_IMAGE_PIXELS = 25_000_000;


// ==========================================
// GET IMAGE CONFIGURATION
// ==========================================

export const getImageConfig = (type) => {
  if (!Object.hasOwn(IMAGE_CONFIG, type)) {
    throw new Error(
      `Invalid image configuration type: ${type}`
    );
  }

  return IMAGE_CONFIG[type];
};
