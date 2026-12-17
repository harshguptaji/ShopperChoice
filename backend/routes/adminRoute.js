import express from "express"

import {csrfProtection} from "../middleware/csrf.js";
import {isAdminAuthenticated} from "../middleware/adminAuth.js";
import {authorizeRoles} from "../middleware/auth.js";
import {adminLogin, editUserRoleByAdmin, getAllUsers, getUserById, adminMe, editUserById} from "../controllers/adminController.js";

import {sendEmailChangeOTP,editEmailByAdmin,sendMobileChangeOTP,editMobileByAdmin} from "../controllers/adminContactController.js";

import {adminContactSendLimiter,adminContactVerifyLimiter} from "../middleware/adminContactRateLimit.js";

import {
  refreshAccessToken,
} from "../controllers/userController.js";



import {adminRoleUpdateLimiter} from "../middleware/adminRoleRateLimit.js";

const contactRoles = [
  "Admin",
  "SubAdmin",
  "UserManager",
  "SupportManager",
];

const router = express.Router();


// ADMIN LOGIN
router.post("/login",csrfProtection,adminLogin);

// Refresh token
router.post(
  "/refresh",
  csrfProtection,
  refreshAccessToken,
);


router.get(
  "/me",
  csrfProtection,
  isAdminAuthenticated,
  adminMe
);

// GET ALL USERS
router.get("/users",csrfProtection,isAdminAuthenticated,authorizeRoles("Admin", "SubAdmin", "UserManager", "SupportManager"),getAllUsers);

// GET USER BY ID
router.get("/users/:userId",csrfProtection,isAdminAuthenticated,authorizeRoles("Admin", "SubAdmin", "UserManager", "SupportManager"),getUserById);

// EDIT USER BASIC INFORMATION
router.patch(
  "/users/:userId",
  csrfProtection,
  isAdminAuthenticated,
  authorizeRoles(
    "Admin",
    "SubAdmin",
    "UserManager"
  ),
  editUserById
);

// SEND EMAIL CHANGE OTP
router.post("/users/:userId/email/otp/send",csrfProtection,isAdminAuthenticated,authorizeRoles(...contactRoles),adminContactSendLimiter,sendEmailChangeOTP);


// VERIFY OTP AND UPDATE EMAIL
router.patch(
  "/users/:userId/email",
  csrfProtection,
  isAdminAuthenticated,
  authorizeRoles(...contactRoles),
  adminContactVerifyLimiter,
  editEmailByAdmin
);


// SEND MOBILE CHANGE OTP
router.post(
  "/users/:userId/mobile/otp/send",
  csrfProtection,
  isAdminAuthenticated,
  authorizeRoles(...contactRoles),
  adminContactSendLimiter,
  sendMobileChangeOTP
);


// VERIFY OTP AND UPDATE MOBILE
router.patch(
  "/users/:userId/mobile",
  csrfProtection,
  isAdminAuthenticated,
  authorizeRoles(...contactRoles),
  adminContactVerifyLimiter,
  editMobileByAdmin
);

// ADD, REMOVE AND UPDATE USER ROLES
router.patch(
  "/users/:userId/roles",
  csrfProtection,
  isAdminAuthenticated,
  authorizeRoles("Admin", "SubAdmin"),
  adminRoleUpdateLimiter,
  editUserRoleByAdmin
);



export default router;
