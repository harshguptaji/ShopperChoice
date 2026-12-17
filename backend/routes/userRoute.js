import express from "express";

import {registerUser,loginUser, logoutUser, getMe, editUserDetails, changePassword, refreshAccessToken} from "../controllers/userController.js";

import {sendEmailOTP,verifyEmailOTP, sendMobileOTP, verifyMobileOTP} from "../controllers/otpController.js";

import {forgotPassword,verifyForgotPasswordOTP,resetPassword} from "../controllers/passwordController.js";

import {
  sendEmailChangeOTP,
  verifyEmailChangeOTP,
  sendMobileChangeOTP,
  verifyMobileChangeOTP,
} from "../controllers/contactChangeController.js";

import {contactChangeSendLimiter,contactChangeVerifyLimiter} from "../middleware/contactChangeRateLimit.js";

import { csrfProtection } from "../middleware/csrf.js";
import { isAuthenticated } from "../middleware/auth.js";

import {forgotPasswordLimiter,verifyPasswordLimiter} from "../middleware/passwordRateLimit.js";

import {mobileOTPSendLimiter,mobileOTPHourlyLimiter,mobileOTPVerifyLimiter} from "../middleware/mobileRateLimit.js";

const router = express.Router();

// Public Routes
router.post("/register", csrfProtection, registerUser);
router.post("/login", csrfProtection, loginUser);

router.post("/refresh",csrfProtection,refreshAccessToken);


// Forgot Password Routes
router.post("/forgot/password",csrfProtection,forgotPasswordLimiter,forgotPassword);

router.post("/forgot/password/verify",csrfProtection,verifyPasswordLimiter,verifyForgotPasswordOTP);

router.post("/reset/password",csrfProtection,verifyPasswordLimiter,resetPassword);


// Protected Routes
router.post("/logout", csrfProtection, isAuthenticated, logoutUser);
router.get("/me",csrfProtection, isAuthenticated, getMe);
router.patch("/edit", csrfProtection, isAuthenticated, editUserDetails);
router.put("/password-change", csrfProtection, isAuthenticated, changePassword);


//Email Verification Route
router.post("/email/otp/send",csrfProtection,isAuthenticated,sendEmailOTP);
router.post("/email/otp/verify",csrfProtection,isAuthenticated,verifyEmailOTP);



// MOBILE VERIFICATION
router.post("/mobile/otp/send",csrfProtection,isAuthenticated,mobileOTPSendLimiter,mobileOTPHourlyLimiter,sendMobileOTP);

router.post("/mobile/otp/verify",csrfProtection,isAuthenticated,mobileOTPVerifyLimiter,verifyMobileOTP);

// =============================================
// CHANGE EMAIL ADDRESS
// =============================================

router.post(
  "/email/change/send-otp",
  csrfProtection,
  isAuthenticated,
  contactChangeSendLimiter,
  sendEmailChangeOTP,
);

router.patch(
  "/email/change",
  csrfProtection,
  isAuthenticated,
  contactChangeVerifyLimiter,
  verifyEmailChangeOTP,
);

// =============================================
// CHANGE MOBILE NUMBER
// =============================================

router.post(
  "/mobile/change/send-otp",
  csrfProtection,
  isAuthenticated,
  contactChangeSendLimiter,
  sendMobileChangeOTP,
);

router.patch(
  "/mobile/change",
  csrfProtection,
  isAuthenticated,
  contactChangeVerifyLimiter,
  verifyMobileChangeOTP,
);


export default router;