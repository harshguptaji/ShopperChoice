import express from "express";

import {
  createAttribute,
  getAllAttributes,
  getAttributeById,
  editAttribute,
  updateAttributeStatus,
  addAttributeOptions,
  editAttributeOption,
} from "../controllers/attributeController.js";

import {authorizeRoles} from "../middleware/auth.js";

import { isAdminAuthenticated } from "../middleware/adminAuth.js";

import { csrfProtection } from "../middleware/csrf.js";

const router = express.Router();


// ==========================================
// AUTHORIZED ROLES
// ==========================================

const attributeRoles = ["Admin","SubAdmin","ProductManager"];


// ==========================================
// COMMON AUTHENTICATION AND AUTHORIZATION
// ==========================================
router.use(isAdminAuthenticated,authorizeRoles(...attributeRoles));


// ==========================================
// ATTRIBUTE MANAGEMENT
// ==========================================

// Create attribute
router.post("/",csrfProtection,createAttribute);


// Get all attributes
router.get("/",getAllAttributes);


// Get attribute by ID
router.get("/:attributeId",getAttributeById);


// Edit attribute
router.patch("/:attributeId",csrfProtection,editAttribute);


// Update attribute status
router.patch("/:attributeId/status",csrfProtection,updateAttributeStatus);


// ==========================================
// ATTRIBUTE OPTION MANAGEMENT
// ==========================================

// Add new attribute options
router.post("/:attributeId/options",csrfProtection,addAttributeOptions);


// Edit, activate or deactivate attribute option
router.patch("/:attributeId/options/:optionValue",csrfProtection,editAttributeOption);


export default router;