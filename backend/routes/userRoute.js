import express from "express";

import {registerUser,loginUser, logoutUser, getMe, editUserDetails, changePassword, refreshAccessToken} from "../controllers/userController.js";

import {sendEmailOTP,verifyEmailOTP} from "../controllers/otpController.js";

import { csrfProtection } from "../middleware/csrf.js";
import { isAuthenticated } from "../middleware/auth.js";

const router = express.Router();

// Public Routes
router.post("/register", csrfProtection, registerUser);
router.post("/login", csrfProtection, loginUser);

router.post(
    "/refresh",
    csrfProtection,
    refreshAccessToken
);

// Protected Routes
router.post("/logout", csrfProtection, isAuthenticated, logoutUser);
router.get("/me",csrfProtection, isAuthenticated, getMe);
router.patch("/edit", csrfProtection, isAuthenticated, editUserDetails);
router.put("/password-change", csrfProtection, isAuthenticated, changePassword);


//Email Verification Route
router.post("/email/otp/send",csrfProtection,isAuthenticated,sendEmailOTP);
router.post("/email/otp/verify",csrfProtection,isAuthenticated,verifyEmailOTP);

export default router;