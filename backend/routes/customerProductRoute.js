// backend/routes/customerProductRoute.js

import express from "express";
import { rateLimit } from "express-rate-limit";

import { getCustomerProducts } from "../controllers/customerProductController.js";

import { getCustomerProductFilters } from "../controllers/customerProductFilterController.js";

import {
  getCustomerProductDetails,
  getCustomerProductReviews,
} from "../controllers/customerProductDetailsController.js";

import { getCustomerRelatedProducts } from "../controllers/customerRelatedProductController.js";

const router = express.Router();

// ==========================================
// PUBLIC CATALOG RATE LIMITING
// ==========================================

// These are read-only public routes. No login, CSRF token, or admin
// middleware is required.
//
// The limits use the installed express-rate-limit package. Its
// default memory store is local to this server process. For a
// multi-instance deployment, use a shared store and configure
// Express trust proxy for the actual hosting topology.

const catalogLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 180,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  identifier: "public-catalog",
  message: {
    success: false,
    message: "Too many product requests. Please try again shortly.",
  },
});

// Dynamic facets are more database-intensive than ordinary reads.
const filterLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  identifier: "public-catalog-filters",
  message: {
    success: false,
    message: "Too many filter requests. Please try again shortly.",
  },
});

router.use((req, res, next) => {
  // Catalogue data includes changing stock and prices.
  res.set("Cache-Control", "no-store");
  next();
});

router.use(catalogLimiter);

// ==========================================
// PUBLIC PRODUCT LISTING
// GET /api/products
// ==========================================

router.get("/", getCustomerProducts);

// ==========================================
// DYNAMIC PRODUCT FILTERS
// GET /api/products/filters
// ==========================================

// Register fixed routes before the dynamic /:slug route.
router.get("/filters", filterLimiter, getCustomerProductFilters);

// ==========================================
// PRODUCT DETAILS — UNAMBIGUOUS SLUG ALIAS
// GET /api/products/by-slug/:slug
// ==========================================

// The alias also works if a real product happens to have a reserved
// slug such as "filters", without modifying admin product creation.
router.get("/by-slug/:slug", getCustomerProductDetails);

// ==========================================
// RELATED PRODUCTS
// GET /api/products/:slug/related
// ==========================================

router.get("/:slug/related", getCustomerRelatedProducts);

// ==========================================
// APPROVED PRODUCT REVIEWS
// GET /api/products/:slug/reviews
// ==========================================

router.get("/:slug/reviews", getCustomerProductReviews);

// ==========================================
// PRODUCT DETAILS
// GET /api/products/:slug?variantId=<variantId>
// ==========================================

router.get("/:slug", getCustomerProductDetails);

// ==========================================
// UNKNOWN PUBLIC PRODUCT ENDPOINT
// ==========================================

router.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "Product endpoint not found",
  });
});

export default router;
