import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import User from "../models/userModel.js";

import { ADMIN_PANEL_ROLES } from "../constants/roles.js";

export const isAdminAuthenticated = async (req, res, next) => {
  try {
    const token = req.cookies?.adminToken;

    if (!token) {
      return res.status(401).json({
        success: false,
        code: "ADMIN_ACCESS_TOKEN_MISSING",
        message: "Please login to access the admin dashboard",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_ADMIN_ACCESS_SECRET, {algorithms: ["HS256"]});

    // VALIDATE TOKEN PAYLOAD

    if (
      typeof decoded !== "object" ||
      decoded.type !== "access" ||
      decoded.workspace !== "admin" ||
      !mongoose.isObjectIdOrHexString(decoded.id) ||
      !Number.isSafeInteger(decoded.version) ||
      decoded.version < 0
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid admin access token",
      });
    }

    const user = await User.findById(decoded.id).select("userStatus userRole +tokenVersion");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.userStatus !== "Active") {
      return res.status(403).json({
        success: false,
        message: "User account is not active",
      });
    }

    if (decoded.version !== user.tokenVersion) {
      return res.status(401).json({
        success: false,
        code: "ADMIN_SESSION_INVALIDATED",
        message: "Session expired. Please login again",
      });
    }

    const hasDashboardAccess = user.userRole.some((role) =>
      ADMIN_PANEL_ROLES.includes(role),
    );

    if (!hasDashboardAccess) {
      return res.status(403).json({
        success: false,
        code: "DASHBOARD_ACCESS_DENIED",
        message: "You are not authorized to access the admin dashboard",
      });
    }

    req.user = user;

    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        code: "ADMIN_ACCESS_TOKEN_EXPIRED",
        message: "Admin access token has expired",
      });
    }

    if (error.name === "JsonWebTokenError" || error.name === "NotBeforeError") {
      return res.status(401).json({
        success: false,
        message: "Invalid admin access token",
      });
    }

    console.error("Admin authentication error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
