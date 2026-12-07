
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/userModel.js";


// Authenticate User
export const isAuthenticated = async (req, res, next) => {
    try {
        const token = req.cookies?.token;

        if (!token) {
            return res.status(401).json({
                success: false,
                code: "ACCESS_TOKEN_MISSING",
                message: "Please login to access this resource"
            });
        }

        // Verify Access Token
        const decoded = jwt.verify(
            token,
            process.env.JWT_ACCESS_SECRET,
            {
                algorithms: ["HS256"]
            }
        );

        // Validate Token Payload
        if (
            typeof decoded !== "object" ||
            decoded.type !== "access" ||
            !mongoose.isObjectIdOrHexString(decoded.id) ||
            !Number.isSafeInteger(decoded.version) ||
            decoded.version < 0
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid access token"
            });
        }

        // Retrieve Required Fields Only
        const user = await User.findById(decoded.id)
            .select("userStatus userRole +tokenVersion");

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User not found"
            });
        }

        // Check Account Status
        if (user.userStatus !== "Active") {
            return res.status(403).json({
                success: false,
                message: "User account is not active"
            });
        }

        // Validate Token Version
        if (decoded.version !== user.tokenVersion) {
            return res.status(401).json({
                success: false,
                code: "SESSION_INVALIDATED",
                message: "Session expired. Please login again"
            });
        }

        // Attach Authenticated User
        req.user = user;

        next();

    } catch (error) {

        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                code: "ACCESS_TOKEN_EXPIRED",
                message: "Access token has expired"
            });
        }

        if (
            error.name === "JsonWebTokenError" ||
            error.name === "NotBeforeError"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid access token"
            });
        }

        console.error("Authentication error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// Authorize User Roles
export const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {

        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        const hasPermission = allowedRoles.some(
            (role) => req.user.userRole.includes(role)
        );

        if (!hasPermission) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to access this resource"
            });
        }

        next();
    };
};
