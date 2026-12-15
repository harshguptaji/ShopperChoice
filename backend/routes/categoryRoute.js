
import express from "express";

import {
  createCategory,
  getAllCategories,
  getCategoryTree,
  getCategoryById,
  editCategory,
  updateCategoryStatus,

  getCategoryAttributes,
  addCategoryAttributes,
  updateCategoryAttributes,
  editCategoryAttribute,
  removeCategoryAttribute,
  updateCategoryAttributeOptions,

  uploadCategoryImage,
  updateCategoryImageAltText,
  deleteCategoryImage,
} from "../controllers/categoryController.js";

import {getProductFormAttributes,appendCategoryAttributeOptions} from "../controllers/categoryOptionController.js";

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
    "ProductManager"
  )
);

// ==========================================
// CATEGORY MANAGEMENT
// ==========================================

router.post(
  "/",
  csrfProtection,
  uploadSingleImage("category", "image"),
  createCategory
);

router.get("/", getAllCategories);

router.get("/tree", getCategoryTree);


// Get dynamic attributes for product creation

router.get(
  "/:categoryId/product-form",
  getProductFormAttributes
);



router.get("/:categoryId", getCategoryById);

router.patch(
  "/:categoryId",
  csrfProtection,
  uploadSingleImage("category", "image"),
  editCategory
);

router.patch(
  "/:categoryId/status",
  csrfProtection,
  updateCategoryStatus
);

// ==========================================
// CATEGORY ATTRIBUTE MANAGEMENT
// ==========================================

router.get(
  "/:categoryId/attributes",
  getCategoryAttributes
);

router.post(
  "/:categoryId/attributes",
  csrfProtection,
  addCategoryAttributes
);

router.patch(
  "/:categoryId/attributes",
  csrfProtection,
  updateCategoryAttributes
);

// Append global options without replacing existing options

router.post(
  "/:categoryId/attributes/:attributeId/options",
  csrfProtection,
  appendCategoryAttributeOptions
);


router.patch(
  "/:categoryId/attributes/:attributeId/options",
  csrfProtection,
  updateCategoryAttributeOptions
);

router.patch(
  "/:categoryId/attributes/:attributeId",
  csrfProtection,
  editCategoryAttribute
);

router.delete(
  "/:categoryId/attributes/:attributeId",
  csrfProtection,
  removeCategoryAttribute
);



// ==========================================
// CATEGORY IMAGE MANAGEMENT
// ==========================================

router.put(
  "/:categoryId/image",
  csrfProtection,
  uploadSingleImage("category", "image"),
  uploadCategoryImage
);

router.patch(
  "/:categoryId/image/alt-text",
  csrfProtection,
  updateCategoryImageAltText
);

router.delete(
  "/:categoryId/image",
  csrfProtection,
  deleteCategoryImage
);

export default router;
