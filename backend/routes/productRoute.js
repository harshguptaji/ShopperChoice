import express from "express";

import { createProduct } from "../controllers/productController.js";

import {
  getAllProducts,
  getProductById,
  editProduct,
  updateProductStatus,
} from "../controllers/productManagementController.js";

import {
  addVariant,
  editVariant,
  updateVariantStatus,
  setDefaultVariant,
} from "../controllers/productVariantController.js";

import {
  addProductImages,
  deleteProductImage,
  addProductAttributeImages,
  deleteProductAttributeImage,
  addVariantImages,
  deleteVariantImage,
} from "../controllers/productImageController.js";


import {
  adjustStock,
  getInventoryHistory,
} from "../controllers/inventoryController.js";


import { authorizeRoles } from "../middleware/auth.js";

import { isAdminAuthenticated } from "../middleware/adminAuth.js";

import { csrfProtection as csrf } from "../middleware/csrf.js";

import { uploadProductImages } from "../middleware/productUploadMiddleware.js";

import { uploadMultipleImages } from "../middleware/uploadMiddleware.js";

const router = express.Router();

router.use(
  isAdminAuthenticated,
  authorizeRoles("Admin", "SubAdmin", "ProductManager"),
);

router.get("/", getAllProducts);

router.post("/", csrf, uploadProductImages, createProduct);

router.get("/:productId", getProductById);

router.patch("/:productId", csrf, editProduct);

router.patch("/:productId/status", csrf, updateProductStatus);

router.post("/:productId/variants", csrf, addVariant);

router.patch("/:productId/variants/:variantId", csrf, editVariant);

router.patch(
  "/:productId/variants/:variantId/status",
  csrf,
  updateVariantStatus,
);


router.patch(
  "/:productId/variants/:variantId/default",
  csrf,
  setDefaultVariant,
);


router.post(
  "/:productId/images",
  csrf,
  uploadMultipleImages("product", "images"),
  addProductImages,
);

router.delete("/:productId/images", csrf, deleteProductImage);

router.post(
  "/:productId/attribute-images",
  csrf,
  uploadMultipleImages("product", "images"),
  addProductAttributeImages,
);

router.delete(
  "/:productId/attribute-images",
  csrf,
  deleteProductAttributeImage,
);

router.post(
  "/:productId/variants/:variantId/images",
  csrf,
  uploadMultipleImages("variant", "images"),
  addVariantImages,
);

router.delete(
  "/:productId/variants/:variantId/images",
  csrf,
  deleteVariantImage,
);

router.get("/:productId/inventory", getInventoryHistory);

router.patch("/:productId/inventory/:variantId", csrf, adjustStock);

export default router;
