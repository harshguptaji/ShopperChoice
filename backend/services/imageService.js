import sharp from "sharp";
import { randomUUID } from "node:crypto";

import cloudinary from "../config/cloudinary.js";

import {
  getImageConfig,
  ALLOWED_IMAGE_FORMATS,
  MAX_IMAGE_PIXELS,
} from "../config/imageConfig.js";

import { getCloudinaryFolder } from "../utils/cloudinaryFolder.js";

// ==========================================
// IMAGE ERROR HELPER
// ==========================================

const imageError = (message, statusCode = 400) => {
  const error = new Error(message);

  error.statusCode = statusCode;

  return error;
};

// ==========================================
// VALIDATE AND COMPRESS IMAGE
// ==========================================

export const compressImage = async (file, type) => {
  const config = getImageConfig(type);

  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    throw imageError("Image file is required");
  }

  if (file.buffer.length > config.maxInputSize) {
    throw imageError("Image exceeds maximum upload size", 413);
  }

  // ========================================
  // READ ACTUAL IMAGE METADATA
  // ========================================

  let metadata;

  try {
    metadata = await sharp(file.buffer, {
      limitInputPixels: MAX_IMAGE_PIXELS,
      failOn: "error",
    }).metadata();
  } catch {
    throw imageError("Invalid, corrupted or unsupported image");
  }

  // ========================================
  // VALIDATE ACTUAL IMAGE FORMAT
  // ========================================

  if (!ALLOWED_IMAGE_FORMATS.includes(metadata.format)) {
    throw imageError("Unsupported actual image format", 415);
  }

  // Reject animated and multi-page images.

  if ((metadata.pages || 1) > 1) {
    throw imageError("Animated and multi-page images are not allowed");
  }

  // ========================================
  // VALIDATE IMAGE DIMENSIONS
  // ========================================

  let originalWidth = metadata.width;
  let originalHeight = metadata.height;

  // Account for EXIF orientation.

  if ([5, 6, 7, 8].includes(metadata.orientation)) {
    [originalWidth, originalHeight] = [originalHeight, originalWidth];
  }

  if (!originalWidth || !originalHeight) {
    throw imageError("Unable to determine image dimensions");
  }

  if (originalWidth < config.minWidth || originalHeight < config.minHeight) {
    throw imageError(
      `Minimum image dimensions are ${config.minWidth} × ${config.minHeight} pixels`,
    );
  }

  if (originalWidth * originalHeight > MAX_IMAGE_PIXELS) {
    throw imageError("Image resolution is too large");
  }

  // ========================================
  // COMPRESS IMAGE TO WEBP
  // ========================================

  let quality = config.quality;

  let output;

  try {
    while (true) {
      output = await sharp(file.buffer, {
        limitInputPixels: MAX_IMAGE_PIXELS,
        failOn: "error",
      })
        // Automatically correct orientation.
        .rotate()

        // Maintain original aspect ratio.
        .resize({
          width: config.maxWidth,
          height: config.maxHeight,
          fit: "inside",
          withoutEnlargement: true,
        })

        // Convert to optimized WebP.
        .webp({
          quality,
          effort: 4,
          alphaQuality: 85,
        })

        .toBuffer({
          resolveWithObject: true,
        });

      // Stop if target size is achieved.

      if (output.data.length <= config.targetSize) {
        break;
      }

      // Protect image quality.

      if (quality <= config.minQuality) {
        break;
      }

      quality = Math.max(config.minQuality, quality - 10);
    }
  } catch {
    throw imageError("Image could not be processed");
  }

  // ========================================
  // RETURN COMPRESSED IMAGE AND PROPERTIES
  // ========================================

  const originalSize = file.buffer.length;

  const compressedSize = output.data.length;

  return {
    buffer: output.data,

    properties: {
      originalFormat: metadata.format,
      compressedFormat: "webp",

      originalWidth,
      originalHeight,

      width: output.info.width,
      height: output.info.height,

      originalSize,
      compressedSize,

      quality,

      hasAlpha: Boolean(metadata.hasAlpha),

      targetSizeAchieved: compressedSize <= config.targetSize,

      compressionPercentage: Number(
        ((1 - compressedSize / originalSize) * 100).toFixed(2),
      ),
    },
  };
};

// ==========================================
// UPLOAD BUFFER TO CLOUDINARY
// ==========================================

const uploadBufferToCloudinary = (buffer, folder) => {
  return new Promise((resolve, reject) => {
    const imageId = randomUUID();

    const folderMode = process.env.CLOUDINARY_FOLDER_MODE || "dynamic";

    if (!["dynamic", "fixed"].includes(folderMode)) {
      return reject(new Error("Invalid Cloudinary folder mode"));
    }

    const folderOptions =
      folderMode === "dynamic"
        ? {
            asset_folder: folder,
            public_id_prefix: folder,
            public_id: imageId,
          }
        : {
            folder,
            public_id: imageId,
          };

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        ...folderOptions,

        resource_type: "image",

        format: "webp",

        overwrite: false,

        unique_filename: false,

        use_filename: false,

        timeout: 60000,
      },

      (error, result) => {
        if (error) {
          return reject(error);
        }

        if (!result) {
          return reject(new Error("Cloudinary returned no upload result"));
        }

        resolve(result);
      },
    );

    uploadStream.on("error", reject);

    uploadStream.end(buffer);
  });
};

// ==========================================
// UPLOAD SINGLE IMAGE
// ==========================================

export const uploadImage = async ({
  file,
  type,
  folderType = type,
  folderData = {},
  altText = "",
}) => {
  if (typeof altText !== "string" || altText.trim().length > 200) {
    throw imageError("Invalid image alt text");
  }

  const folder = getCloudinaryFolder(folderType, folderData);

  const compressed = await compressImage(file, type);

  let result;

  try {
    result = await uploadBufferToCloudinary(compressed.buffer, folder);
  } catch (error) {
    console.error("Cloudinary upload error:", error.message);

    throw imageError("Unable to upload image", 502);
  }

  return {
    publicId: result.public_id,

    url: result.secure_url,

    altText: altText.trim(),

    properties: {
      ...compressed.properties,

      cloudinarySize: result.bytes,

      cloudinaryWidth: result.width,

      cloudinaryHeight: result.height,

      folder,
    },
  };
};

// ==========================================
// DELETE IMAGE FROM CLOUDINARY
// ==========================================

export const deleteImage = async (publicId) => {
  if (typeof publicId !== "string" || !publicId.trim()) {
    throw imageError("Valid image public ID is required");
  }

  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    invalidate: true,
  });

  if (!["ok", "not found"].includes(result.result)) {
    throw new Error("Cloudinary image deletion failed");
  }

  return result;
};

// ==========================================
// SAFE IMAGE CLEANUP
// ==========================================

export const cleanupImage = async (publicId) => {
  if (!publicId) return true;

  try {
    await deleteImage(publicId);

    return true;
  } catch (error) {
    console.error("Cloudinary cleanup failed:", publicId, error.message);

    return false;
  }
};

// ==========================================
// UPLOAD MULTIPLE IMAGES
// ==========================================

export const uploadMultipleImages = async ({
  files,
  type,
  folderType = type,
  folderData = {},
  altText = "",
}) => {
  const config = getImageConfig(type);

  if (
    !Array.isArray(files) ||
    files.length === 0 ||
    files.length > config.maxFiles
  ) {
    throw imageError(`Upload between 1 and ${config.maxFiles} images`);
  }

  const uploadedImages = [];

  try {
    // Sequential processing limits memory usage.

    for (let index = 0; index < files.length; index++) {
      const image = await uploadImage({
        file: files[index],
        type,
        folderType,
        folderData,
        altText,
      });

      uploadedImages.push({
        ...image,

        isPrimary: index === 0,

        sortOrder: index,
      });
    }

    return uploadedImages;
  } catch (error) {
    // Remove successfully uploaded images
    // if a later upload fails.

    await Promise.allSettled(
      uploadedImages.map((image) => cleanupImage(image.publicId)),
    );

    throw error;
  }
};
