import User from "../models/userModel.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { normalizeMobile } from "../utils/normalizeMobile.js";

import {
  adminAccessCookieOptions,
  adminRefreshCookieOptions,
  ADMIN_ACCESS_COOKIE_MAX_AGE,
} from "../config/adminCookieConfig.js";

import { ADMIN_PANEL_ROLES } from "../constants/roles.js";

// Register User
export const registerUser = async (req, res) => {
  try {
    const { userName, userEmail, userMobile, userPassword } = req.body;

    if (!userName || !userEmail || !userMobile || !userPassword) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields",
      });
    }

    let mobile;

    try {
      mobile = normalizeMobile(userMobile);
    } catch {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid mobile number",
      });
    }

    const existingUser = await User.exists({
      $or: [{ userEmail }, { userMobile: mobile }],
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User with this email or mobile number already exists",
      });
    }

    const newUser = new User({
      userName,
      userEmail,
      userMobile: mobile,
      userPassword,
    });

    await newUser.save();

    res.status(201).json({
      success: true,
      message: "User registered successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Common Cookie Options
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

// Login User
export const loginUser = async (req, res) => {
  try {
    const { userEmail, userPassword } = req.body;

    if (
      typeof userEmail !== "string" ||
      typeof userPassword !== "string" ||
      !userEmail.trim() ||
      !userPassword
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide both email and password",
      });
    }

    const user = await User.findOne({
      userEmail: userEmail.trim().toLowerCase(),
    }).select("userStatus +userPassword +tokenVersion");

    if (!user || !(await user.comparePassword(userPassword))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (user.userStatus !== "Active") {
      return res.status(403).json({
        success: false,
        message: "Your account is not active",
      });
    }

    // Generate Tokens
    const token = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    // Access Token Cookie
    res.cookie("token", token, {
      ...cookieOptions,
      maxAge: 15 * 60 * 1000,
    });

    // Refresh Token Cookie
    res.cookie("refreshToken", refreshToken, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.set("Cache-Control", "no-store");

    return res.status(200).json({
      success: true,
      message: "Login successful",
    });
  } catch (error) {
    console.error("Login error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Refresh Access Token
export const refreshAccessToken = async (req, res) => {
  // IDENTIFY AUTHENTICATION WORKSPACE

  const isAdmin = req.baseUrl === "/api/admin";

  const accessCookieName = isAdmin ? "adminToken" : "token";

  const refreshCookieName = isAdmin ? "adminRefreshToken" : "refreshToken";

  const refreshSecret = isAdmin
    ? process.env.JWT_ADMIN_REFRESH_SECRET
    : process.env.JWT_REFRESH_SECRET;

  const accessCookieOptions = isAdmin
    ? adminAccessCookieOptions
    : cookieOptions;

  const refreshCookieOptions = isAdmin
    ? adminRefreshCookieOptions
    : cookieOptions;

  const accessCookieMaxAge = isAdmin
    ? ADMIN_ACCESS_COOKIE_MAX_AGE
    : 15 * 60 * 1000;

  // CLEAR CURRENT WORKSPACE COOKIES

  const clearAuthCookies = () => {
    res.clearCookie(accessCookieName, accessCookieOptions);

    res.clearCookie(refreshCookieName, refreshCookieOptions);
  };

  try {
    res.set("Cache-Control", "no-store");

    // VALIDATE SERVER CONFIGURATION

    if (!refreshSecret) {
      throw new Error("Refresh token secret is missing");
    }

    // GET REFRESH TOKEN

    const refreshToken = req.cookies?.[refreshCookieName];

    if (!refreshToken) {
      clearAuthCookies();

      return res.status(401).json({
        success: false,
        code: "REFRESH_TOKEN_MISSING",
        message: "Please login again",
      });
    }

    // VERIFY REFRESH TOKEN

    const decoded = jwt.verify(refreshToken, refreshSecret, {
      algorithms: ["HS256"],
    });

    // VALIDATE TOKEN PAYLOAD

    if (
      !decoded ||
      typeof decoded !== "object" ||
      decoded.type !== "refresh" ||
      !mongoose.isObjectIdOrHexString(decoded.id) ||
      !Number.isSafeInteger(decoded.version) ||
      decoded.version < 0
    ) {
      clearAuthCookies();

      return res.status(401).json({
        success: false,
        code: "INVALID_REFRESH_TOKEN",
        message: "Invalid refresh token",
      });
    }

    // VALIDATE WORKSPACE

    if (
      (isAdmin && decoded.workspace !== "admin") ||
      (!isAdmin && decoded.workspace === "admin")
    ) {
      clearAuthCookies();

      return res.status(401).json({
        success: false,
        code: "INVALID_REFRESH_TOKEN",
        message: "Invalid authentication workspace",
      });
    }

    // FIND USER

    const user = await User.findById(decoded.id).select(
      "userStatus userRole +tokenVersion",
    );

    if (!user) {
      clearAuthCookies();

      return res.status(401).json({
        success: false,
        code: "USER_NOT_FOUND",
        message: "User does not exist anymore",
      });
    }

    // VALIDATE ACCOUNT STATUS

    if (user.userStatus !== "Active") {
      clearAuthCookies();

      return res.status(403).json({
        success: false,
        code: "ACCOUNT_INACTIVE",
        message: "User account is not active",
      });
    }

    // VALIDATE TOKEN VERSION

    if (decoded.version !== user.tokenVersion) {
      clearAuthCookies();

      return res.status(401).json({
        success: false,
        code: "SESSION_INVALIDATED",
        message: "Session expired. Please login again",
      });
    }

    // VALIDATE ADMIN DASHBOARD PERMISSION

    if (isAdmin) {
      const hasDashboardAccess =
        Array.isArray(user.userRole) &&
        user.userRole.some((role) => ADMIN_PANEL_ROLES.includes(role));

      if (!hasDashboardAccess) {
        clearAuthCookies();

        return res.status(403).json({
          success: false,
          code: "DASHBOARD_ACCESS_DENIED",
          message: "You no longer have dashboard access",
        });
      }
    }

    // GENERATE NEW ACCESS TOKEN

    const newAccessToken = isAdmin
      ? user.generateAdminAccessToken()
      : user.generateAccessToken();

    // SET ACCESS TOKEN COOKIE

    res.cookie(accessCookieName, newAccessToken, {
      ...accessCookieOptions,
      maxAge: accessCookieMaxAge,
    });

    // SUCCESS RESPONSE

    return res.status(200).json({
      success: true,
      message: "Access token refreshed successfully",
    });
  } catch (error) {
    // EXPIRED REFRESH TOKEN

    if (error.name === "TokenExpiredError") {
      clearAuthCookies();

      return res.status(401).json({
        success: false,
        code: "REFRESH_TOKEN_EXPIRED",
        message: "Session expired. Please login again",
      });
    }

    // INVALID REFRESH TOKEN

    if (error.name === "JsonWebTokenError" || error.name === "NotBeforeError") {
      clearAuthCookies();

      return res.status(401).json({
        success: false,
        code: "INVALID_REFRESH_TOKEN",
        message: "Invalid refresh token",
      });
    }

    console.error("RefreshAccessToken error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

//Logout User
export const logoutUser = (req, res) => {
  try {
    res.clearCookie("token", cookieOptions);
    res.clearCookie("refreshToken", cookieOptions);

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    console.error("Logout error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Me
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select(
      "-userPassword -tokenVersion",
    );
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    return res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("GetMe error:", error.name);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// LogedIn Edit User Details
export const editUserDetails = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const { userName, userEmail, userMobile } = req.body;

    // Prevent direct contact changes
    if (userEmail !== undefined || userMobile !== undefined) {
      return res.status(400).json({
        success: false,
        message: "Email and mobile changes require OTP verification",
      });
    }

    // Validate required fields
    if (userName === undefined) {
      return res.status(400).json({
        success: false,
        message: "Please provide details to update",
      });
    }

    // Validate user name
    if (typeof userName !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid username",
      });
    }

    const name = userName.trim();

    if (name.length < 2 || name.length > 30) {
      return res.status(400).json({
        success: false,
        message: "Name must be between 2 and 30 characters",
      });
    }

    // Find authenticated user
    const user = await User.findById(req.user._id).select("+tokenVersion");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User does not exist anymore",
      });
    }

    // Check account status
    if (user.userStatus !== "Active") {
      return res.status(403).json({
        success: false,
        message: "Your account is not active",
      });
    }

    // Check session validity
    if (user.tokenVersion !== req.user.tokenVersion) {
      return res.status(401).json({
        success: false,
        code: "SESSION_INVALIDATED",
        message: "Session expired. Please login again",
      });
    }

    // Prepare safe user response
    const getSafeUser = (document) => {
      const safeUser = document.toObject();

      delete safeUser.userPassword;
      delete safeUser.tokenVersion;
      delete safeUser.__v;

      return safeUser;
    };

    // Check if any changes are required
    if (name === user.userName) {
      return res.status(200).json({
        success: true,
        message: "No changes detected",
        user: getSafeUser(user),
      });
    }

    // Update user details
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: user._id,
        userStatus: "Active",
        tokenVersion: user.tokenVersion,
      },
      {
        $set: {
          userName: name,
        },
      },
      {
        new: true,
        runValidators: true,
      },
    ).select("-userPassword -tokenVersion");

    // Handle concurrent account changes
    if (!updatedUser) {
      return res.status(409).json({
        success: false,
        message: "Account details have changed. Please login again",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User details updated successfully",
      user: getSafeUser(updatedUser),
    });
  } catch (error) {
    // Handle Mongoose validation errors
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: Object.values(error.errors)
          .map((err) => err.message)
          .join(", "),
      });
    }

    console.error("EditUserDetails error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Logged-in User Change Password
export const changePassword = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const { currentPassword, newPassword } = req.body;

    // Validate required fields
    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      !currentPassword ||
      !newPassword
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide both current and new passwords",
      });
    }

    // Validate minimum password length
    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters long",
      });
    }

    // Validate bcrypt password limit
    if (Buffer.byteLength(newPassword, "utf8") > 72) {
      return res.status(400).json({
        success: false,
        message: "New password cannot exceed 72 bytes",
      });
    }

    if (Buffer.byteLength(currentPassword, "utf8") > 72) {
      return res.status(400).json({
        success: false,
        message: "Invalid current password",
      });
    }

    // Find authenticated user
    const user = await User.findById(req.user._id).select(
      "userStatus +userPassword +tokenVersion",
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User does not exist anymore",
      });
    }

    // Check account status
    if (user.userStatus !== "Active") {
      return res.status(403).json({
        success: false,
        message: "Your account is not active",
      });
    }

    // Check session validity
    if (user.tokenVersion !== req.user.tokenVersion) {
      return res.status(401).json({
        success: false,
        code: "SESSION_INVALIDATED",
        message: "Session expired. Please login again",
      });
    }

    // Verify current password
    const isMatch = await user.comparePassword(currentPassword);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        code: "INCORRECT_CURRENT_PASSWORD",
        message: "Current password is incorrect",
      });
    }

    // Prevent reuse of current password
    const isSamePassword = await user.comparePassword(newPassword);

    if (isSamePassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from current password",
      });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Update password and invalidate existing sessions
    const result = await User.updateOne(
      {
        _id: user._id,
        userStatus: "Active",
        tokenVersion: user.tokenVersion,
        userPassword: user.userPassword,
      },
      {
        $set: {
          userPassword: hashedPassword,
        },
        $inc: {
          tokenVersion: 1,
        },
      },
    );

    // Handle concurrent password or account changes
    if (result.modifiedCount !== 1) {
      return res.status(409).json({
        success: false,
        code: "ACCOUNT_CHANGED",
        message: "Account details have changed. Please login again",
      });
    }

    // Clear authentication cookies
    res.clearCookie("token", cookieOptions);
    res.clearCookie("refreshToken", cookieOptions);

    return res.status(200).json({
      success: true,
      message: "Password changed successfully. Please login again",
    });
  } catch (error) {
    console.error("ChangePassword error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
