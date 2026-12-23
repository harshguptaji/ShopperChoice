import express from "express";
import { rateLimit } from "express-rate-limit";
import { isAuthenticated } from "../middleware/auth.js";
import { csrfProtection } from "../middleware/csrf.js";
import { uploadMultipleImages } from "../middleware/uploadMiddleware.js";
import {
  getCustomerReviewEligibility, getMyProductReview, submitCustomerReview,
} from "../controllers/customerReviewController.js";

const router = express.Router();
const writeLimiter = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false });
const upload = uploadMultipleImages("review", "reviewImages");
const parseReview = (req, res, next) => {
  if (req.is("multipart/form-data")) return upload(req, res, next);
  if (req.is("application/json")) return next();
  return res.status(415).json({ success: false, message: "Use application/json or multipart/form-data" });
};

router.use(isAuthenticated);
router.get("/products/:productId/eligibility", getCustomerReviewEligibility);
router.get("/products/:productId/me", getMyProductReview);
router.post("/products/:productId", csrfProtection, writeLimiter, parseReview, submitCustomerReview);
export default router;
