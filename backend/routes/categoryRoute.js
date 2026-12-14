import express from "express";

import {
  createCategory,
  getAllCategories,
  getCategoryTree,
  getCategoryById,
  editCategory,
  updateCategoryStatus,
  updateCategoryAttributes,
  getCategoryAttributes,
  uploadCategoryImage,
  updateCategoryImageAltText,
  deleteCategoryImage,
} from "../controllers/categoryController.js";

import { authorizeRoles } from "../middleware/auth.js";

import { isAdminAuthenticated } from "../middleware/adminAuth.js";

import { csrfProtection } from "../middleware/csrf.js";

import { uploadSingleImage } from "../middleware/uploadMiddleware.js";

const router = express.Router();

// ==========================================
// AUTHORIZED ROLES
// ==========================================
const categoryRoles = ["Admin", "SubAdmin", "ProductManager"];

// ==========================================
// COMMON AUTHENTICATION
// ==========================================
router.use(isAdminAuthenticated, authorizeRoles(...categoryRoles));

// ==========================================
// CATEGORY MANAGEMENT
// ==========================================

// Create category with optional image.

router.post(
  "/",
  csrfProtection,
  uploadSingleImage("category", "image"),
  createCategory,
);

// Get all categories.

router.get("/", getAllCategories);

// Get category tree.
// Must be before /:categoryId.

router.get("/tree", getCategoryTree);

// Get category by ID.

router.get("/:categoryId", getCategoryById);

// Edit category with optional image.
router.patch(
  "/:categoryId",
  csrfProtection,
  uploadSingleImage("category", "image"),
  editCategory,
);

// Update category status.
router.patch("/:categoryId/status", csrfProtection, updateCategoryStatus);

// ==========================================
// CATEGORY ATTRIBUTE MANAGEMENT
// ==========================================

router.patch(
  "/:categoryId/attributes",
  csrfProtection,
  updateCategoryAttributes,
);

router.get("/:categoryId/attributes", getCategoryAttributes);

// ==========================================
// CATEGORY IMAGE MANAGEMENT
// ==========================================

// Upload or replace image.
router.put(
  "/:categoryId/image",
  csrfProtection,
  uploadSingleImage("category", "image"),
  uploadCategoryImage,
);

// Update image alt text.
router.patch(
  "/:categoryId/image/alt-text",
  csrfProtection,
  updateCategoryImageAltText,
);

// Delete category image.
router.delete("/:categoryId/image", csrfProtection, deleteCategoryImage);

export default router;
