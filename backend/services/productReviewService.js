// backend/services/productReviewService.js

import mongoose from "mongoose";
import Product from "../models/productModel.js";
import ProductVariant from "../models/productVariantModel.js";
import { dummyReviewEnabled } from "./reviewMode.js";
import ProductReview from "../models/productReviewModel.js";
import ProductReviewModeration from "../models/productReviewModerationModel.js";
import User from "../models/userModel.js";

export const REVIEW_ADMIN_ROLES = ["Admin", "SubAdmin"];
// Temporary development configuration. Defaults to requiring verification.
export const requiresVerifiedPurchase = () => false;

// ==========================================
// VALIDATION
// ==========================================

export function reviewError(message, statusCode = 400, code = "REVIEW_ERROR") {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  throw error;
}

export function reviewId(value, name = "ID") {
  if (!mongoose.isObjectIdOrHexString(value)) {
    reviewError(`Invalid ${name}`);
  }
  return new mongoose.Types.ObjectId(String(value));
}

function cleanText(value, name, maximum) {
  if (value === undefined) return "";
  if (typeof value !== "string") reviewError(`Invalid ${name}`);
  const text = value.trim();
  if (text.length > maximum) {
    reviewError(`${name} cannot exceed ${maximum} characters`);
  }
  return text;
}

export function validateReviewContent(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    reviewError("Invalid review data");
  }

  const allowed = ["reviewRating", "reviewTitle", "reviewComment"];

  for (const field of Object.keys(input)) {
    if (!allowed.includes(field))
      reviewError(`Unsupported review field: ${field}`);
  }

  // FormData sends numbers as strings. Accept only exact ratings 1 to 5.
  const rawRating = input.reviewRating;
  const rating =
    typeof rawRating === "string" && /^[1-5]$/.test(rawRating)
      ? Number(rawRating)
      : rawRating;

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    reviewError("Rating must be an integer between 1 and 5");
  }

  return {
    reviewRating: rating,
    reviewTitle: cleanText(input.reviewTitle, "Review title", 150),
    reviewComment: cleanText(input.reviewComment, "Review comment", 2000),
  };
}

// Pass only actual server-uploaded Cloudinary results. Do not pass
// req.body.reviewImages, client-supplied public IDs or arbitrary URLs.
function validateUploadedImages(images) {
  if (!Array.isArray(images) || images.length > 5) {
    reviewError("A maximum of five review images is allowed");
  }

  const ids = new Set();

  return images.map((image) => {
    if (
      !image ||
      typeof image.publicId !== "string" ||
      typeof image.url !== "string"
    ) {
      reviewError("Invalid uploaded review image");
    }

    const publicId = image.publicId.trim();
    const url = image.url.trim();

    if (!publicId || publicId.length > 500 || !url || url.length > 2048) {
      reviewError("Invalid uploaded review image");
    }

    try {
      const parsed = new URL(url);
      if (
        parsed.protocol !== "https:" ||
        !parsed.hostname ||
        parsed.username ||
        parsed.password
      ) {
        reviewError("Invalid HTTPS review image URL");
      }
    } catch {
      reviewError("Invalid HTTPS review image URL");
    }

    if (ids.has(publicId)) reviewError("Duplicate review image");
    ids.add(publicId);

    return { publicId, url };
  });
}

// ==========================================
// TRANSACTIONS
// ==========================================

async function transaction(work) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session), {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
    });
  } finally {
    await session.endSession();
  }
}

function requireTransaction(session) {
  if (!session?.inTransaction()) {
    reviewError("A review transaction is required", 500);
  }
}

// ==========================================
// AUTHORIZATION
// ==========================================

async function getActiveUser(userId, session = null) {
  const user = await User.findOne({
    _id: reviewId(userId, "user ID"),
    userStatus: "Active",
  })
    .select("_id userRole")
    .session(session)
    .lean();

  if (!user) reviewError("Active user not found", 403);
  return user;
}

export async function requireReviewAdmin(adminId, session = null) {
  const user = await getActiveUser(adminId, session);

  if (!user.userRole?.some((role) => REVIEW_ADMIN_ROLES.includes(role))) {
    reviewError("You are not authorized to manage reviews", 403);
  }

  return user;
}

async function getProduct(productId, session = null, activeOnly = false) {
  const filter = { _id: reviewId(productId, "product ID") };
  if (activeOnly) filter.productStatus = "Active";

  const product = await Product.findOne(filter)
    .select("_id productStatus")
    .session(session)
    .lean();

  if (!product) reviewError("Product not found", 404);
  return product;
}

// ==========================================
// PURCHASE VERIFICATION
// ==========================================

// Intentionally fail closed because order management does not exist.
// Replace ONLY this function after the real Order model is created.
//
// Future implementation, using MongoDB records and the supplied session:
// 1. Find an order owned by userId, not merely an order ID from the client.
// 2. Check that the specific order item contains productId and that item
//    is delivered, with a valid completed purchase (not cancelled/refunded).
// 3. If a requested variant is supplied, match it on the SAME order item.
// 4. Return the verified order and variant IDs from that item:
//       { orderId: order._id, variantId: item.variantId ?? null }
// 5. Return null if no qualifying delivery exists.
// Never trust an isVerifiedPurchase value or order status from req.body.

async function findDeliveredPurchase({
  userId,
  productId,
  variantId,
  session,
}) {
  reviewError(
    "Purchase verification will be available after order management is implemented",
    503,
    "ORDER_MANAGEMENT_NOT_READY",
  );
}

// ==========================================
// REVIEW ELIGIBILITY
// ==========================================

async function checkDuplicateOnly({ userId, productId, session = null }) {
  const existing = await ProductReview.findOne({ userId, productId })
    .select("_id reviewStatus")
    .session(session)
    .lean();

  // Includes pending, rejected and hidden reviews, enforcing a single
  // review for the product across all variants and orders.
  if (existing) {
    return {
      canReview: false,
      reason: "ALREADY_REVIEWED",
      message: "You have already reviewed this product",
      reviewId: existing._id,
      reviewStatus: existing.reviewStatus,
    };
  }

  return { canReview: true, purchase: null };
}

async function checkEligibility({
  userId,
  productId,
  variantId = null,
  session = null,
}) {
  const duplicate = await checkDuplicateOnly({ userId, productId, session });
  if (!duplicate.canReview) return duplicate;

  if (!requiresVerifiedPurchase()) {
    return {
      canReview: true,
      reason: null,
      message:
        "You can submit genuine feedback; purchase verification is not yet enabled",
      purchase: null,
    };
  }

  try {
    const purchase = await findDeliveredPurchase({
      userId,
      productId,
      variantId,
      session,
    });

    if (!purchase) {
      return {
        canReview: false,
        reason: "PURCHASE_REQUIRED",
        message: "Only customers who have received this product can review it",
      };
    }

    return {
      canReview: true,
      reason: null,
      message: "You can review this product",
      purchase,
    };
  } catch (error) {
    if (error.code !== "ORDER_MANAGEMENT_NOT_READY") throw error;

    return {
      canReview: false,
      reason: error.code,
      message: error.message,
    };
  }
}

export async function getReviewEligibility({
  userId,
  productId,
  variantId = null,
}) {
  const user = await getActiveUser(userId);
  const product = await getProduct(productId, null, true);
  const result = await checkEligibility({
    userId: user._id,
    productId: product._id,
    variantId: await getReviewVariant(product._id, variantId),
  });

  // Do not disclose order details in the eligibility response.
  const { purchase, ...publicResult } = result;
  return publicResult;
}

// ==========================================
// RATING SUMMARY
// ==========================================

// Use this same match in public product details and review listing,
// Dummy reviews count only in the isolated test database.
// Unverified genuine reviews are included during the temporary order-free phase.
export function approvedReviewMatch(productId) {
  return {
    productId: reviewId(productId, "product ID"),
    reviewStatus: "Approved",
    ...(dummyReviewEnabled() ? {} : { reviewSource: { $ne: "Dummy" } }),
    reviewRating: { $in: [1, 2, 3, 4, 5] },
  };
}

export function calculateReviewSummary(groups) {
  const counts = new Map(groups.map(({ _id, count }) => [_id, count]));

  const distribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: counts.get(rating) || 0,
  }));

  const totalReviews = distribution.reduce((sum, row) => sum + row.count, 0);
  const sumRating = distribution.reduce(
    (sum, row) => sum + row.rating * row.count,
    0,
  );

  return {
    averageRating: totalReviews
      ? Number((sumRating / totalReviews).toFixed(2))
      : 0,
    totalReviews,
    distribution,
  };
}

export async function refreshProductReviewSummary(productId, session) {
  requireTransaction(session);
  const match = approvedReviewMatch(productId);

  const groups = await ProductReview.aggregate([
    { $match: match },
    { $group: { _id: "$reviewRating", count: { $sum: 1 } } },
  ]).session(session);

  const summary = calculateReviewSummary(groups);

  // A product write inside the transaction forces concurrent moderation
  // of the same product to conflict and retry against a fresh snapshot.
  // Increment __v for compatibility with Product optimisticConcurrency.
  // Do not overwrite unrelated stock/price/status fields.
  const result = await Product.updateOne(
    { _id: match.productId },
    {
      $set: {
        productAvgRating: summary.averageRating,
        productTotalReviews: summary.totalReviews,
      },
      $inc: { __v: 1 },
    },
    { session, runValidators: true, timestamps: false },
  );

  if (result.matchedCount !== 1) reviewError("Product not found", 404);
  return summary;
}

// Maintenance action for the admin controller: rebuild one product's
// stored rating from approved review records.
export async function rebuildProductReviewSummary({ adminId, productId }) {
  return transaction(async (session) => {
    await requireReviewAdmin(adminId, session);
    return refreshProductReviewSummary(productId, session);
  });
}

// ==========================================
// AUDIT HISTORY
// ==========================================

async function recordModeration({
  review,
  actorId,
  action,
  previousStatus = null,
  reason = "",
  session,
  reviewModel = "ProductReview",
}) {
  requireTransaction(session);

  await ProductReviewModeration.create(
    [
      {
        reviewId: review._id,
        reviewModel,
        productId: review.productId,
        performedBy: actorId,
        action,
        previousStatus,
        newStatus: review.reviewStatus,
        reason,
      },
    ],
    { session },
  );
}

// ==========================================
// CREATE GENUINE REVIEW (CUSTOMER OR ADMIN-ENTERED)
// ==========================================

// actorId must be taken from the authenticated request. The admin-entered
// flag is chosen by the controller, never accepted from a customer body.
// Admin-entered feedback must be a real customer's feedback, not fabricated.

async function getReviewVariant(productId, variantId, session = null) {
  if (variantId == null || variantId === "") return null;
  const variant = await ProductVariant.findOne({
    _id: reviewId(variantId, "variant ID"),
    productId,
  })
    .select("_id")
    .session(session)
    .lean();
  if (!variant) reviewError("Variant does not belong to this product", 400);
  return variant._id;
}

export async function createProductReview({
  actorId,
  userId,
  productId,
  variantId = null,
  input,
  uploadedImages = [],
  adminEntered = false,
  confirmedCustomerFeedback = false,
  dummy = false,
}) {
  const content = validateReviewContent(input);
  const images = validateUploadedImages(uploadedImages);

  if (dummy && (!adminEntered || !dummyReviewEnabled())) {
    reviewError(
      "Dummy reviews are available only in the isolated review test database",
      403,
    );
  }

  if (adminEntered && !dummy && confirmedCustomerFeedback !== true) {
    reviewError(
      "Confirm that this is genuine feedback provided by the customer",
    );
  }

  try {
    return await transaction(async (session) => {
      const actor = adminEntered
        ? await requireReviewAdmin(actorId, session)
        : await getActiveUser(actorId, session);
      const buyerId = reviewId(userId, "customer ID");

      if (!adminEntered && String(actor._id) !== String(buyerId)) {
        reviewError("You cannot submit another customer's review", 403);
      }
      if (adminEntered) await getActiveUser(buyerId, session);

      const product = await getProduct(productId, session, true);
      const selectedVariantId = await getReviewVariant(
        product._id,
        variantId,
        session,
      );
      const eligibility = dummy
        ? await checkDuplicateOnly({
            userId: buyerId,
            productId: product._id,
            session,
          })
        : await checkEligibility({
            userId: buyerId,
            productId: product._id,
            variantId: selectedVariantId,
            session,
          });

      if (!eligibility.canReview) {
        const status =
          eligibility.reason === "ALREADY_REVIEWED"
            ? 409
            : eligibility.reason === "ORDER_MANAGEMENT_NOT_READY"
              ? 503
              : 403;
        reviewError(eligibility.message, status, eligibility.reason);
      }

      const purchase = eligibility.purchase;
      const [review] = await ProductReview.create(
        [
          {
            userId: buyerId,
            productId: product._id,
            variantId: purchase
              ? purchase.variantId == null
                ? null
                : reviewId(purchase.variantId, "verified variant ID")
              : selectedVariantId,
            orderId: purchase
              ? reviewId(purchase.orderId, "verified order ID")
              : null,
            submittedBy: actor._id,
            reviewSource: dummy
              ? "Dummy"
              : adminEntered
                ? "AdminEntered"
                : "Customer",
            isVerifiedPurchase: Boolean(purchase),
            reviewStatus: "Approved",
            ...content,
            reviewImages: images,
          },
        ],
        { session },
      );

      await recordModeration({
        review,
        actorId: actor._id,
        action: "Created",
        session,
      });

      const ratingSummary = await refreshProductReviewSummary(
        product._id,
        session,
      );
      return { review, ratingSummary };
    });
  } catch (error) {
    if (
      error.code === 11000 &&
      error.keyPattern?.userId &&
      error.keyPattern?.productId
    ) {
      reviewError(
        "You have already reviewed this product",
        409,
        "ALREADY_REVIEWED",
      );
    }
    throw error;
  }
}

// ==========================================
// ADMIN: CREATE DUMMY REVIEW IN THE SAME COLLECTION
// ==========================================

export async function createDummyReview({
  adminId,
  userId,
  productId,
  variantId = null,
  input,
  uploadedImages = [],
}) {
  return createProductReview({
    actorId: adminId,
    userId,
    productId,
    variantId,
    input,
    uploadedImages,
    adminEntered: true,
    dummy: true,
  });
}

// ==========================================
// ADMIN: HIDE REVIEW
// ==========================================

export async function hideProductReview({
  adminId,
  reviewId: targetId,
  reason,
}) {
  const cleanReason = cleanText(reason, "Moderation reason", 500);
  if (!cleanReason) reviewError("A moderation reason is required");

  return transaction(async (session) => {
    const admin = await requireReviewAdmin(adminId, session);
    const review = await ProductReview.findById(
      reviewId(targetId, "review ID"),
    ).session(session);
    if (!review) reviewError("Review not found", 404);

    if (review.reviewStatus !== "Hidden") {
      const previousStatus = review.reviewStatus;
      review.reviewStatus = "Hidden";
      review.moderatedBy = admin._id;
      review.moderatedAt = new Date();
      review.moderationReason = cleanReason;
      await review.save({ session });

      await recordModeration({
        review,
        actorId: admin._id,
        action: "StatusChanged",
        previousStatus,
        reason: cleanReason,
        session,
      });
    }

    return {
      review,
      ratingSummary: await refreshProductReviewSummary(
        review.productId,
        session,
      ),
    };
  });
}

// Run once after database connection, before starting the HTTP server.
export async function assertReviewDatabaseMode() {
  if (mongoose.connection.readyState !== 1)
    throw new Error("MongoDB must be connected before initializing reviews");
  const isTestDatabase = /_review_test$/i.test(mongoose.connection.name || "");
  if (
    (process.env.REVIEW_TEST_MODE === "true" || isTestDatabase) &&
    !dummyReviewEnabled()
  ) {
    throw new Error(
      "Review test mode requires NODE_ENV=development/test, REVIEW_TEST_MODE=true and a database ending in _review_test",
    );
  }
  if (
    !dummyReviewEnabled() &&
    (await ProductReview.exists({ reviewSource: "Dummy" }))
  ) {
    throw new Error(
      "Dummy review data detected outside the test database. Do not deploy this database.",
    );
  }
  // Ensure the unique customer/product index exists before enabling writes.
  await ProductReview.init();
  await ProductReview.createIndexes();
}
