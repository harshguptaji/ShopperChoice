import multer from "multer";

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

const MAX_TOTAL_FILES = 40;
const MAX_TOTAL_SIZE = 80 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 8 * 1024 * 1024,
    files: MAX_TOTAL_FILES,
    fields: 1,
    fieldSize: 1024 * 1024,
    parts: MAX_TOTAL_FILES + 1,
  },

  fileFilter: (req, file, cb) => {
    const validField =
      file.fieldname === "commonImages" ||
      /^(attributeImages|variantImages)_[a-zA-Z0-9_-]{1,80}$/.test(
        file.fieldname
      );

    if (!validField) {
      const error = new Error(
        `Invalid image field: ${file.fieldname}`
      );
      error.statusCode = 400;
      return cb(error);
    }

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      const error = new Error("Unsupported image format");
      error.statusCode = 415;
      return cb(error);
    }

    cb(null, true);
  },
}).any();

export const uploadProductImages = (req, res, next) => {
  if (!req.is("multipart/form-data")) {
    return res.status(415).json({
      success: false,
      message: "Content type must be multipart/form-data",
    });
  }

  upload(req, res, (error) => {
    if (error) {
      return res.status(
        error.statusCode ||
        (error.code === "LIMIT_FILE_SIZE" ? 413 : 400)
      ).json({
        success: false,
        message: error.message,
      });
    }

    const files = req.files || [];

    const totalSize = files.reduce(
      (total, file) => total + file.size,
      0
    );

    if (totalSize > MAX_TOTAL_SIZE) {
      return res.status(413).json({
        success: false,
        message: "Combined image size cannot exceed 80 MB",
      });
    }

    const imageGroups = Object.create(null);

    for (const file of files) {
      imageGroups[file.fieldname] ??= [];
      imageGroups[file.fieldname].push(file);

      if (imageGroups[file.fieldname].length > 10) {
        return res.status(400).json({
          success: false,
          message: `Maximum 10 images allowed in ${file.fieldname}`,
        });
      }
    }

    req.productImageGroups = imageGroups;

    next();
  });
};
