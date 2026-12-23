import ProductReview from "../models/productReviewModel.js";
import ProductReviewModeration from "../models/productReviewModerationModel.js";
import {
  reviewId,
  reviewError,
  requireReviewAdmin,
  getReviewEligibility,
  createProductReview,
  createDummyReview,
  hideProductReview,
} from "../services/productReviewService.js";
import { dummyReviewEnabled } from "../services/reviewMode.js";
import {
  handleReview,
  sendReview,
  validateFields,
  reviewContent,
  optionalId,
  integer,
  pagination,
  pageInfo,
  withReviewImages,
} from "./reviewControllerHelpers.js";

const statusValues = ["Approved", "Hidden", "Pending", "Rejected"];
const sourceValues = ["Customer", "AdminEntered", "Dummy"];

function populateAdminReview(query) {
  return query
    .populate("userId", "userName userEmail userMobile userStatus")
    .populate("submittedBy", "userName userEmail")
    .populate("productId", "productName productCode productSlug productStatus")
    .populate("variantId", "variantSKU variantAttributes")
    .populate("moderatedBy", "userName userEmail");
}

export const getAllAdminReviews = handleReview(async (req, res) => {
  await requireReviewAdmin(req.user._id);
  const q = req.query;
  validateFields(
    q,
    [
      "page",
      "limit",
      "productId",
      "userId",
      "status",
      "source",
      "rating",
      "search",
      "sort",
    ],
    "query",
  );
  const { page, limit } = pagination(q);
  const filter = {};
  if (q.productId !== undefined)
    filter.productId = reviewId(q.productId, "product ID");
  if (q.userId !== undefined) filter.userId = reviewId(q.userId, "customer ID");

  if (q.status !== undefined) {
    if (!statusValues.includes(q.status)) reviewError("Invalid review status");
    filter.reviewStatus = q.status;
  }
  if (q.source !== undefined) {
    if (!sourceValues.includes(q.source)) reviewError("Invalid review source");
    if (q.source === "Customer") {
      filter.$and = [
        {
          $or: [
            { reviewSource: "Customer" },
            { reviewSource: { $exists: false } },
          ],
        },
      ];
    } else filter.reviewSource = q.source;
  }
  if (q.rating !== undefined)
    filter.reviewRating = integer(q.rating, "rating", 1, 5);

  if (q.search !== undefined) {
    if (typeof q.search !== "string" || q.search.length > 100)
      reviewError("Invalid search");
    const term = q.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (term)
      filter.$or = [
        { reviewTitle: { $regex: term, $options: "i" } },
        { reviewComment: { $regex: term, $options: "i" } },
      ];
  }

  const sorts = {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    highest: { reviewRating: -1, createdAt: -1, _id: -1 },
    lowest: { reviewRating: 1, createdAt: -1, _id: -1 },
  };
  const sort = q.sort ?? "newest";
  if (typeof sort !== "string" || !Object.hasOwn(sorts, sort))
    reviewError("Invalid sort");

  const [items, total] = await Promise.all([
    populateAdminReview(ProductReview.find(filter))
      .sort(sorts[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ProductReview.countDocuments(filter),
  ]);

  return sendReview(res, {
    items,
    pagination: pageInfo(page, limit, total),
    dummyEnabled: dummyReviewEnabled(),
  });
});

export const getAdminReviewDetails = handleReview(async (req, res) => {
  await requireReviewAdmin(req.user._id);
  const id = reviewId(req.params.reviewId, "review ID");
  validateFields(req.query, ["page", "limit"], "query");
  const { page, limit } = pagination(req.query);
  const review = await populateAdminReview(ProductReview.findById(id)).lean();
  if (!review) reviewError("Review not found", 404);
  // orderId is retained, but not populated until the Order model exists.
  const historyFilter = {
    reviewId: id,
    $or: [
      { reviewModel: "ProductReview" },
      { reviewModel: { $exists: false } },
    ],
  };
  const [history, total] = await Promise.all([
    ProductReviewModeration.find(historyFilter)
      .populate("performedBy", "userName userEmail")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ProductReviewModeration.countDocuments(historyFilter),
  ]);
  return sendReview(res, {
    review,
    history,
    historyPagination: pageInfo(page, limit, total),
  });
});

const allowedCreateFields = [
  "productId",
  "userId",
  "variantId",
  "reviewRating",
  "reviewTitle",
  "reviewComment",
];

async function createByAdmin(req, res, dummy) {
  const adminId = req.user._id;
  await requireReviewAdmin(adminId);
  if (dummy && !dummyReviewEnabled()) {
    reviewError(
      "Dummy reviews are available only in the isolated review test database",
      403,
    );
  }

  const body = req.body || {};
  validateFields(
    body,
    dummy
      ? allowedCreateFields
      : [...allowedCreateFields, "confirmedCustomerFeedback"],
  );
  const productId = reviewId(body.productId, "product ID");
  const userId = reviewId(body.userId, "customer ID");
  const variantId = optionalId(body.variantId, "variant ID");
  const input = reviewContent(body);
  const confirmedCustomerFeedback =
    body.confirmedCustomerFeedback === true ||
    body.confirmedCustomerFeedback === "true";
  if (!dummy && !confirmedCustomerFeedback) {
    reviewError("Confirm that the feedback came from this real customer");
  }

  if (!dummy) {
    const eligibility = await getReviewEligibility({
      userId,
      productId,
      variantId,
    });
    if (!eligibility.canReview) {
      reviewError(
        eligibility.message,
        eligibility.reason === "ALREADY_REVIEWED"
          ? 409
          : eligibility.reason === "ORDER_MANAGEMENT_NOT_READY"
            ? 503
            : 403,
        eligibility.reason,
      );
    }
  } else if (await ProductReview.exists({ productId, userId })) {
    reviewError(
      "This test customer has already reviewed this product",
      409,
      "ALREADY_REVIEWED",
    );
  }

  const result = await withReviewImages({
    files: req.files || [],
    productId,
    userId,
    work: (uploadedImages) =>
      dummy
        ? createDummyReview({
            adminId,
            userId,
            productId,
            variantId,
            input,
            uploadedImages,
          })
        : createProductReview({
            actorId: adminId,
            userId,
            productId,
            variantId,
            input,
            uploadedImages,
            adminEntered: true,
            confirmedCustomerFeedback,
          }),
  });
  return sendReview(res, result, 201);
}

export const createAdminReview = handleReview((req, res) =>
  createByAdmin(req, res, false),
);
export const createAdminDummyReview = handleReview((req, res) =>
  createByAdmin(req, res, true),
);

export const hideAdminReview = handleReview(async (req, res) => {
  const body = req.body || {};
  validateFields(body, ["reason"]);
  const result = await hideProductReview({
    adminId: req.user._id,
    reviewId: req.params.reviewId,
    reason: body.reason,
  });
  return sendReview(res, result);
});
