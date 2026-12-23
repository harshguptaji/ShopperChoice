import ProductReview from "../models/productReviewModel.js";
import {
  reviewId, reviewError, getReviewEligibility, createProductReview,
} from "../services/productReviewService.js";
import {
  handleReview, sendReview, validateFields, reviewContent, optionalId,
  customerReviewDTO, withReviewImages,
} from "./reviewControllerHelpers.js";

export const getCustomerReviewEligibility = handleReview(async (req, res) => {
  validateFields(req.query, ["variantId"], "query");
  const data = await getReviewEligibility({
    userId: req.user._id,
    productId: req.params.productId,
    variantId: optionalId(req.query.variantId, "variant ID"),
  });
  return sendReview(res, data);
});

export const getMyProductReview = handleReview(async (req, res) => {
  validateFields(req.query, [], "query");
  const review = await ProductReview.findOne({
    productId: reviewId(req.params.productId, "product ID"),
    userId: req.user._id,
  }).lean();
  return sendReview(res, { review: customerReviewDTO(review) });
});

export const submitCustomerReview = handleReview(async (req, res) => {
  const body = req.body || {};
  validateFields(body, ["variantId", "reviewRating", "reviewTitle", "reviewComment"]);
  const productId = reviewId(req.params.productId, "product ID");
  const variantId = optionalId(body.variantId, "variant ID");
  const input = reviewContent(body);
  const userId = req.user._id;
  const eligibility = await getReviewEligibility({ userId, productId, variantId });
  if (!eligibility.canReview) {
    reviewError(
      eligibility.message,
      eligibility.reason === "ALREADY_REVIEWED" ? 409 :
        eligibility.reason === "ORDER_MANAGEMENT_NOT_READY" ? 503 : 403,
      eligibility.reason,
    );
  }
  const { review, ratingSummary } = await withReviewImages({
    files: req.files || [], productId, userId,
    work: (uploadedImages) => createProductReview({
      actorId: userId, userId, productId, variantId, input, uploadedImages,
    }),
  });
  return sendReview(res, { review: customerReviewDTO(review), ratingSummary }, 201);
});
