import express from "express";

import {
  getAllInventory,
  getInventoryStats,
  getGlobalInventoryHistory,
  bulkAdjustStock,
} from "../controllers/adminInventoryController.js";

import {
  adjustStock,
} from "../controllers/inventoryController.js";

import { authorizeRoles } from "../middleware/auth.js";
import { isAdminAuthenticated } from "../middleware/adminAuth.js";
import { csrfProtection as csrf } from "../middleware/csrf.js";

const router = express.Router();

router.use(
  isAdminAuthenticated,
  authorizeRoles("Admin", "SubAdmin", "ProductManager"),
);

// INVENTORY LIST
router.get("/", getAllInventory);

// INVENTORY STATISTICS
router.get("/stats", getInventoryStats);

// GLOBAL TRANSACTION HISTORY
router.get("/history", getGlobalInventoryHistory);

// BULK STOCK ADJUSTMENT
router.post("/bulk-adjust", csrf, bulkAdjustStock);

// INDIVIDUAL STOCK ADJUSTMENT
router.patch("/:productId/:variantId", csrf, adjustStock);

export default router;