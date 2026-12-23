import ProductReview from "../models/productReviewModel.js";
import { reviewError, reviewId, validateReviewContent } from "../services/productReviewService.js";
import { uploadMultipleImages, cleanupImage } from "../services/imageService.js";

export const handleReview = (handler) => async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    await handler(req, res);
  } catch (error) {
    const status = Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 600
      ? error.statusCode
      : error.code === 11000 || error.name === "VersionError"
        ? 409
        : ["ValidationError", "CastError"].includes(error.name) ? 400 : 500;
    if (status >= 500) console.error("Review operation failed:", error.message);
    return res.status(status).json({
      success: false,
      ...(typeof error.code === "string" && status < 500 ? { code: error.code } : {}),
      message: status === 500 ? "Unable to complete review operation" : error.message,
    });
  }
};

export const sendReview = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

export function validateFields(value, allowed, label = "request") {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    reviewError(`Invalid ${label}`);
  }
  for (const field of Object.keys(value)) {
    if (!allowed.includes(field)) reviewError(`Unsupported field: ${field}`);
  }
}

export function reviewContent(body) {
  return validateReviewContent({
    reviewRating: body.reviewRating,
    reviewTitle: body.reviewTitle,
    reviewComment: body.reviewComment,
  });
}

export const optionalId = (value, name) =>
  value == null || value === "" ? null : reviewId(value, name);

export function integer(value, name, defaultValue, max) {
  if (value === undefined) return defaultValue;
  if (typeof value !== "string" || !/^\d+$/.test(value)) reviewError(`Invalid ${name}`);
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1 || n > max) reviewError(`Invalid ${name}`);
  return n;
}

export function pagination(query) {
  return {
    page: integer(query.page, "page", 1, 10000),
    limit: integer(query.limit, "limit", 20, 100),
  };
}

export function pageInfo(page, limit, total) {
  const totalPages = Math.ceil(total / limit);
  return { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 };
}

export function customerReviewDTO(review) {
  if (!review) return null;
  return {
    _id: review._id,
    productId: review.productId,
    variantId: review.variantId,
    reviewRating: review.reviewRating,
    reviewTitle: review.reviewTitle,
    reviewComment: review.reviewComment,
    reviewImages: (review.reviewImages || []).map(({ url }) => ({ url })),
    reviewSource: review.reviewSource || "Customer",
    reviewStatus: review.reviewStatus,
    isVerifiedPurchase: Boolean(review.isVerifiedPurchase && review.orderId),
    createdAt: review.createdAt,
  };
}

// Cloudinary uploads happen outside the database transaction. If the database
// rejects the review before commit, remove the uploaded assets. On ambiguous
// commit failures, keep assets for later cleanup instead of breaking a saved review.
export async function withReviewImages({ files = [], productId, userId, work }) {
  let images = [];
  try {
    if (files.length) {
      images = await uploadMultipleImages({
        files,
        type: "review",
        folderData: { productId: String(productId), userId: String(userId) },
      });
    }

    return await work(images.map(({ publicId, url }) => ({ publicId, url })));
  } catch (error) {
    if (images.length) {
      const knownRejection =
        (Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 500) ||
        error.code === "ORDER_MANAGEMENT_NOT_READY" ||
        ["ValidationError", "CastError", "VersionError"].includes(error.name);
      if (knownRejection && !error.hasErrorLabel?.("UnknownTransactionCommitResult")) {
        try {
          const used = await ProductReview.exists({
            "reviewImages.publicId": { $in: images.map((image) => image.publicId) },
          });
          if (!used) await Promise.allSettled(images.map((image) => cleanupImage(image.publicId)));
        } catch (cleanupError) {
          console.error("Review image cleanup deferred:", cleanupError.message);
        }
      } else {
        console.error("Review image cleanup deferred after uncertain database operation");
      }
    }
    throw error;
  }
}
