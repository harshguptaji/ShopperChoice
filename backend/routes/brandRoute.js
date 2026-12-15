
import express from "express";

import {
  createBrand,
  getAllBrands,
  getBrandById,
  editBrand,
  updateBrandStatus,
  uploadBrandLogo,
  deleteBrandLogo,
} from "../controllers/brandController.js";

import {authorizeRoles} from "../middleware/auth.js";

import {isAdminAuthenticated} from "../middleware/adminAuth.js";

import {csrfProtection} from "../middleware/csrf.js";

import {uploadSingleImage} from "../middleware/uploadMiddleware.js";

const router = express.Router();

// ==========================================
// AUTHORIZATION
// ==========================================

router.use(
  isAdminAuthenticated,
  authorizeRoles(
    "Admin",
    "SubAdmin",
    "ProductManager",
  ),
);

// ==========================================
// BRAND MANAGEMENT
// ==========================================

// Create brand.

router.post(
  "/",
  csrfProtection,
  uploadSingleImage("brand", "logo"),
  createBrand,
);

// Get all brands.

router.get("/",getAllBrands);

// Get brand by ID.

router.get("/:brandId",getBrandById);

// Edit brand with optional logo.

router.patch(
  "/:brandId",
  csrfProtection,
  uploadSingleImage("brand", "logo"),
  editBrand,
);

// Update brand status.

router.patch(
  "/:brandId/status",
  csrfProtection,
  updateBrandStatus,
);

// ==========================================
// BRAND LOGO MANAGEMENT
// ==========================================

// Upload or replace logo.

router.put(
  "/:brandId/logo",
  csrfProtection,
  uploadSingleImage("brand", "logo"),
  uploadBrandLogo,
);

// Delete brand logo.

router.delete(
  "/:brandId/logo",
  csrfProtection,
  deleteBrandLogo,
);

export default router;
