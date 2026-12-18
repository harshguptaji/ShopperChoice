import multer from "multer";

// ==========================================
// PRODUCT UPLOAD CONFIGURATION
// ==========================================

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const MAX_FILE_SIZE = 8 * 1024 * 1024;
const MAX_TOTAL_FILES = 40;
const MAX_TOTAL_SIZE = 80 * 1024 * 1024;
const MAX_IMAGES_PER_GROUP = 10;
const MAX_PRODUCT_DATA_SIZE = 1024 * 1024;

const UPLOAD_STATE = Symbol("productUploadState");

// ==========================================
// CREATE UPLOAD ERROR
// ==========================================

const createUploadError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// ==========================================
// VALIDATE IMAGE FIELD NAME
// ==========================================

const isValidImageField = (fieldName) => {
  return (
    fieldName === "commonImages" ||
    /^(attributeImages|variantImages)_[a-zA-Z0-9_-]{1,80}$/.test(fieldName)
  );
};

// ==========================================
// LIMITED MEMORY STORAGE ENGINE
// ==========================================

const limitedMemoryStorage = {
  _handleFile(req, file, callback) {
    const state = req[UPLOAD_STATE];

    let chunks = [];
    let fileSize = 0;
    let completed = false;
    let fileLimitExceeded = false;

    const finish = (error, result) => {
      if (completed) return;

      completed = true;
      chunks = [];

      callback(error, result);
    };

    // ======================================
    // READ FILE CHUNKS
    // ======================================

    file.stream.on("data", (chunk) => {
      if (completed || fileLimitExceeded || state.limitExceeded) {
        return;
      }

      const nextTotalSize = state.totalSize + chunk.length;

      if (nextTotalSize > MAX_TOTAL_SIZE) {
        state.limitExceeded = true;

        // Stop retaining image data.
        chunks = [];

        return;
      }

      state.totalSize = nextTotalSize;
      fileSize += chunk.length;

      chunks.push(chunk);
    });

    // ======================================
    // FILE SIZE LIMIT
    // ======================================

    file.stream.on("limit", () => {
      fileLimitExceeded = true;

      // Multer handles LIMIT_FILE_SIZE.
      // Do not independently complete the upload here.

      chunks = [];
    });

    // ======================================
    // STREAM ERROR
    // ======================================

    file.stream.on("error", () => {
      // Multer manages file stream errors.
      // Release locally retained buffers.

      completed = true;
      chunks = [];
    });

    // ======================================
    // COMPLETE FILE
    // ======================================

    file.stream.on("end", () => {
      if (completed) return;

      // Allow Multer to complete its own
      // file-size error and cleanup lifecycle.

      if (fileLimitExceeded) {
        return finish(null, {
          buffer: Buffer.alloc(0),
          size: 0,
        });
      }

      if (state.limitExceeded) {
        return finish(
          createUploadError("Combined image size cannot exceed 80 MB", 413),
        );
      }

      if (fileSize === 0) {
        return finish(createUploadError("Empty image files are not allowed"));
      }

      let buffer;

      try {
        buffer = Buffer.concat(chunks, fileSize);
      } catch (error) {
        return finish(error);
      }

      return finish(null, {
        buffer,
        size: fileSize,
      });
    });
  },

  // ========================================
  // REMOVE FILE BUFFER
  // ========================================

  _removeFile(req, file, callback) {
    delete file.buffer;
    callback(null);
  },
};

// ==========================================
// MULTER CONFIGURATION
// ==========================================

const upload = multer({
  storage: limitedMemoryStorage,

  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_TOTAL_FILES,
    fields: 1,
    fieldSize: MAX_PRODUCT_DATA_SIZE,
    fieldNameSize: 100,
    parts: MAX_TOTAL_FILES + 2,
  },

  fileFilter: (req, file, callback) => {
    const state = req[UPLOAD_STATE];

    // Validate image field name.

    if (!isValidImageField(file.fieldname)) {
      return callback(
        createUploadError(`Invalid image field: ${file.fieldname}`),
      );
    }

    // Validate MIME type.

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return callback(
        createUploadError(
          "Unsupported image format. Allowed formats: JPEG, PNG, WebP and AVIF",
          415,
        ),
      );
    }

    // Check combined upload limit.

    if (state.limitExceeded) {
      return callback(
        createUploadError("Combined image size cannot exceed 80 MB", 413),
      );
    }

    // Validate group image count.

    const currentCount = state.groupCounts.get(file.fieldname) || 0;

    if (currentCount >= MAX_IMAGES_PER_GROUP) {
      return callback(
        createUploadError(`Maximum 10 images allowed in ${file.fieldname}`),
      );
    }

    state.groupCounts.set(file.fieldname, currentCount + 1);

    return callback(null, true);
  },
}).any();

// ==========================================
// MULTER ERROR HANDLER
// ==========================================

const handleUploadError = (error, res) => {
  if (res.headersSent || res.destroyed) return;

  if (error instanceof multer.MulterError) {
    const errors = {
      LIMIT_FILE_SIZE: {
        statusCode: 413,
        message: "Individual image size cannot exceed 8 MB",
      },

      LIMIT_FILE_COUNT: {
        statusCode: 413,
        message: "Maximum 40 images allowed per request",
      },

      LIMIT_FIELD_VALUE: {
        statusCode: 413,
        message: "Product data cannot exceed 1 MB",
      },

      LIMIT_FIELD_COUNT: {
        statusCode: 400,
        message: "Only one productData field is allowed",
      },

      LIMIT_FIELD_KEY: {
        statusCode: 400,
        message: "Invalid upload field name",
      },

      LIMIT_PART_COUNT: {
        statusCode: 413,
        message: "Too many multipart request fields",
      },

      LIMIT_UNEXPECTED_FILE: {
        statusCode: 400,
        message: "Unexpected image field",
      },
    };

    const details = Object.hasOwn(errors, error.code)
      ? errors[error.code]
      : {
          statusCode: 400,
          message: "Invalid image upload request",
        };

    return res.status(details.statusCode).json({
      success: false,
      message: details.message,
    });
  }

  if (
    Number.isInteger(error.statusCode) &&
    error.statusCode >= 400 &&
    error.statusCode <= 599
  ) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (
    /boundary not found|unexpected end of form|malformed part header|unexpected end of file/i.test(
      error.message || "",
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid multipart form data",
    });
  }

  console.error("Product upload error:", error.name, error.message);

  return res.status(500).json({
    success: false,
    message: "Unable to process product images",
  });
};

// ==========================================
// RELEASE UPLOADED FILE BUFFERS
// ==========================================

const releaseFileBuffers = (files = []) => {
  for (const file of files) {
    delete file.buffer;
  }
};

// ==========================================
// PRODUCT IMAGE UPLOAD MIDDLEWARE
// ==========================================

export const uploadProductImages = (req, res, next) => {
  // Validate content type.

  if (!req.is("multipart/form-data")) {
    return res.status(415).json({
      success: false,
      message: "Content type must be multipart/form-data",
    });
  }

  // Initialize request-specific upload state.

  req[UPLOAD_STATE] = {
    totalSize: 0,
    limitExceeded: false,
    groupCounts: new Map(),
  };

  // Process multipart request.

  upload(req, res, (error) => {
    const state = req[UPLOAD_STATE];

    delete req[UPLOAD_STATE];

    const files = req.files || [];

    const rejectUpload = (statusCode, message) => {
      releaseFileBuffers(files);

      if (res.headersSent || res.destroyed) return;

      return res.status(statusCode).json({
        success: false,
        message,
      });
    };

    // Handle Multer errors.

    if (error) {
      releaseFileBuffers(files);

      return handleUploadError(error, res);
    }

    // Handle disconnected requests.

    if (req.aborted || res.destroyed) {
      releaseFileBuffers(files);
      return;
    }

    // Check combined upload limit.

    if (state?.limitExceeded) {
      return rejectUpload(413, "Combined image size cannot exceed 80 MB");
    }

    // ======================================
    // VALIDATE PRODUCT DATA FIELD
    // ======================================

    const body = req.body || {};
    const fields = Object.keys(body);

    if (fields.length !== 1 || fields[0] !== "productData") {
      return rejectUpload(400, "Exactly one productData field is required");
    }

    if (typeof body.productData !== "string" || !body.productData.trim()) {
      return rejectUpload(400, "Valid productData is required");
    }

    // ======================================
    // PARSE PRODUCT JSON
    // ======================================

    let productData;

    try {
      productData = JSON.parse(body.productData);
    } catch {
      return rejectUpload(400, "productData must contain valid JSON");
    }

    if (
      productData === null ||
      typeof productData !== "object" ||
      Array.isArray(productData)
    ) {
      return rejectUpload(400, "productData must be a JSON object");
    }

    // ======================================
    // VERIFY UPLOADED FILES
    // ======================================

    if (files.length > MAX_TOTAL_FILES) {
      return rejectUpload(413, "Maximum 40 images allowed per request");
    }

    let totalSize = 0;

    const imageGroups = Object.create(null);

    for (const file of files) {
      if (
        !Buffer.isBuffer(file.buffer) ||
        file.buffer.length === 0 ||
        file.size !== file.buffer.length
      ) {
        return rejectUpload(400, "Invalid or empty uploaded image");
      }

      if (file.size > MAX_FILE_SIZE) {
        return rejectUpload(413, "Individual image size cannot exceed 8 MB");
      }

      if (!isValidImageField(file.fieldname)) {
        return rejectUpload(400, "Invalid image field");
      }

      totalSize += file.size;

      if (totalSize > MAX_TOTAL_SIZE) {
        return rejectUpload(413, "Combined image size cannot exceed 80 MB");
      }

      imageGroups[file.fieldname] ??= [];

      imageGroups[file.fieldname].push(file);

      if (imageGroups[file.fieldname].length > MAX_IMAGES_PER_GROUP) {
        return rejectUpload(
          400,
          `Maximum 10 images allowed in ${file.fieldname}`,
        );
      }
    }

    // ======================================
    // ATTACH DATA TO REQUEST
    // ======================================

    req.productImageGroups = imageGroups;

    req.productData = productData;

    req.productUploadStats = {
      totalFiles: files.length,
      totalSize,
      totalGroups: Object.keys(imageGroups).length,
    };

    // ======================================
    // RELEASE BUFFERS AFTER RESPONSE
    // ======================================

    const releaseBuffers = () => {
      releaseFileBuffers(files);
    };

    res.once("finish", releaseBuffers);
    res.once("close", releaseBuffers);

    // Continue to product controller.

    return next();
  });
};
