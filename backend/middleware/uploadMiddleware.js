import multer from "multer";

import {getImageConfig,ALLOWED_IMAGE_MIME_TYPES,} from "../config/imageConfig.js";


// ==========================================
// CREATE MULTER INSTANCE
// ==========================================

const createUploader = (type) => {
  const config = getImageConfig(type);

  return multer({
    storage: multer.memoryStorage(),

    limits: {
      fileSize: config.maxInputSize,
      files: config.maxFiles,
      fields: 30,
      fieldSize: 512 * 1024,
      parts: config.maxFiles + 30,
    },

    fileFilter: (req, file, callback) => {
      if (
        !ALLOWED_IMAGE_MIME_TYPES.includes(
          file.mimetype
        )
      ) {
        const error = new Error(
          "Only JPEG, PNG, WebP and AVIF images are allowed"
        );

        error.statusCode = 415;

        return callback(error);
      }

      callback(null, true);
    },
  });
};


// ==========================================
// HANDLE MULTER ERRORS
// ==========================================
const handleUpload = (middleware) => {
  return (req, res, next) => {
    middleware(req, res, (error) => {
      if (!error) {
        return next();
      }

      if (error instanceof multer.MulterError) {
        const messages = {
          LIMIT_FILE_SIZE:
            "Image exceeds maximum upload size",

          LIMIT_FILE_COUNT:
            "Too many images uploaded",

          LIMIT_UNEXPECTED_FILE:
            "Unexpected image field or too many images",

          LIMIT_FIELD_VALUE:
            "Request field is too large",

          LIMIT_FIELD_COUNT:
            "Too many request fields",

          LIMIT_PART_COUNT:
            "Too many multipart request parts",
        };

        return res.status(
          error.code === "LIMIT_FILE_SIZE"
            ? 413
            : 400
        ).json({
          success: false,

          message:
            messages[error.code] ||
            "Image upload failed",
        });
      }

      return res.status(
        error.statusCode || 400
      ).json({
        success: false,

        message:
          error.message ||
          "Invalid image upload",
      });
    });
  };
};


// ==========================================
// SINGLE IMAGE UPLOAD
// ==========================================

export const uploadSingleImage = (type,fieldName = "image") => {
  return handleUpload(
    createUploader(type).single(fieldName)
  );
};


// ==========================================
// MULTIPLE IMAGE UPLOAD
// ==========================================

export const uploadMultipleImages = (type,fieldName = "images") => {
  const config = getImageConfig(type);

  return handleUpload(
    createUploader(type).array(
      fieldName,
      config.maxFiles
    )
  );
};
