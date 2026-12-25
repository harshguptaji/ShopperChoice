import express from "express";
import { csrfProtection } from "../middleware/csrf.js";
import { isAdminAuthenticated } from "../middleware/adminAuth.js";
import { authorizeRoles } from "../middleware/auth.js";
import {
  adminLogin,
  adminMe,
  getAllUsers,
  getUserById,
  editUserById,
} from "../controllers/adminController.js";
import {
  sendEmailChangeOTP,
  editEmailByAdmin,
  sendMobileChangeOTP,
  editMobileByAdmin,
} from "../controllers/adminContactController.js";
import {
  adminContactSendLimiter,
  adminContactVerifyLimiter,
} from "../middleware/adminContactRateLimit.js";
import { refreshAccessToken } from "../controllers/userController.js";
import employeeRoutes from "./employeeRoute.js";

const router = express.Router();
const protectedRoute = [csrfProtection, isAdminAuthenticated];
const customerAccess = authorizeRoles(
  "Admin",
  "SubAdmin",
  "UserManager",
  "SupportManager",
);
const customerEdit = authorizeRoles("Admin", "SubAdmin", "UserManager");

// Admin authentication
router.post("/login", csrfProtection, adminLogin);
router.post("/refresh", csrfProtection, refreshAccessToken);
router.get("/me", ...protectedRoute, adminMe);

// Customers only. Roles are managed exclusively through employee routes.
router.get("/users", ...protectedRoute, customerAccess, getAllUsers);
router.get("/users/:userId", ...protectedRoute, customerAccess, getUserById);
router.patch("/users/:userId", ...protectedRoute, customerEdit, editUserById);

// Customer contact changes require OTP verification.
router.post(
  "/users/:userId/email/otp/send",
  ...protectedRoute,
  customerAccess,
  adminContactSendLimiter,
  sendEmailChangeOTP,
);
router.patch(
  "/users/:userId/email",
  ...protectedRoute,
  customerAccess,
  adminContactVerifyLimiter,
  editEmailByAdmin,
);
router.post(
  "/users/:userId/mobile/otp/send",
  ...protectedRoute,
  customerAccess,
  adminContactSendLimiter,
  sendMobileChangeOTP,
);
router.patch(
  "/users/:userId/mobile",
  ...protectedRoute,
  customerAccess,
  adminContactVerifyLimiter,
  editMobileByAdmin,
);

// The parent router is already mounted at /api/admin.
router.use("/employees", employeeRoutes);

export default router;
