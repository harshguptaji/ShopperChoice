import express from "express";
import { rateLimit } from "express-rate-limit";
import { isAdminAuthenticated } from "../middleware/adminAuth.js";
import { authorizeRoles } from "../middleware/auth.js";
import { csrfProtection } from "../middleware/csrf.js";
import { uploadMultipleImages } from "../middleware/uploadMiddleware.js";
import { REVIEW_ADMIN_ROLES } from "../services/productReviewService.js";
import {
  getAllAdminReviews, getAdminReviewDetails, createAdminReview, createAdminDummyReview, hideAdminReview,
} from "../controllers/adminReviewController.js";

const router = express.Router();
const writeLimiter = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false });
const upload = uploadMultipleImages("review", "reviewImages");
const parseReview = (req, res, next) => {
  if (req.is("multipart/form-data")) return upload(req, res, next);
  if (req.is("application/json")) return next();
  return res.status(415).json({ success: false, message: "Use application/json or multipart/form-data" });
};

router.use(isAdminAuthenticated, authorizeRoles(...REVIEW_ADMIN_ROLES));
router.get("/", getAllAdminReviews);
router.get("/:reviewId", getAdminReviewDetails);
router.post("/", csrfProtection, writeLimiter, parseReview, createAdminReview);
router.post("/dummy", csrfProtection, writeLimiter, parseReview, createAdminDummyReview);
router.patch("/:reviewId/hide", csrfProtection, writeLimiter, hideAdminReview);
export default router;
