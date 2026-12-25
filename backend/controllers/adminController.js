import User from "../models/userModel.js";
import mongoose from "mongoose";
import { ADMIN_PANEL_ROLES } from "../constants/roles.js";

import {
  adminAccessCookieOptions,
  adminRefreshCookieOptions,
  ADMIN_ACCESS_COOKIE_MAX_AGE,
  ADMIN_REFRESH_COOKIE_MAX_AGE,
} from "../config/adminCookieConfig.js";

const USER_PUBLIC_FIELDS = `
    userName
    userEmail
    userMobile
    userRole
    userStatus
    userCoin
    userReferralCode
    userEmailVerified
    userMobileVerified
    createdAt
    updatedAt
`;

const USER_STATUSES = ["Active", "Inactive", "Suspended"];

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// ADMIN LOGIN

export const adminLogin = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const { userEmail, userPassword } = req.body || {};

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
    }).select(
      "userName userEmail userRole userStatus +userPassword +tokenVersion",
    );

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

    // CHECK DASHBOARD PERMISSION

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

    // GENERATE SEPARATE ADMIN TOKENS

    const adminToken = user.generateAdminAccessToken();

    const adminRefreshToken = user.generateAdminRefreshToken();

    // SET ADMIN ACCESS COOKIE
    res.cookie("adminToken", adminToken, {
      ...adminAccessCookieOptions,
      maxAge: ADMIN_ACCESS_COOKIE_MAX_AGE,
    });

    // SET ADMIN REFRESH COOKIE
    res.cookie("adminRefreshToken", adminRefreshToken, {
      ...adminRefreshCookieOptions,
      maxAge: ADMIN_REFRESH_COOKIE_MAX_AGE,
    });

    return res.status(200).json({
      success: true,
      message: "Dashboard login successful",
      data: {
        id: user._id,
        userName: user.userName,
        userEmail: user.userEmail,
        userRole: user.userRole,
      },
    });
  } catch (error) {
    console.error("Admin login error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// GET CURRENT AUTHENTICATED ADMIN

export const adminMe = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    // CHECK AUTHENTICATION

    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    // FIND AUTHENTICATED ADMIN

    const user = await User.findById(req.user._id)
      .select(
        "userName userEmail userMobile userRole userStatus userEmailVerified userMobileVerified createdAt updatedAt +tokenVersion"
      )
      .lean();

    // CHECK USER EXISTENCE

    if (!user) {
      return res.status(401).json({
        success: false,
        code: "USER_NOT_FOUND",
        message: "User not found",
      });
    }

    // CHECK ACCOUNT STATUS

    if (user.userStatus !== "Active") {
      return res.status(403).json({
        success: false,
        code: "ACCOUNT_INACTIVE",
        message: "Your account is not active",
      });
    }

    // CHECK SESSION VALIDITY

    if (user.tokenVersion !== req.user.tokenVersion) {
      return res.status(401).json({
        success: false,
        code: "ADMIN_SESSION_INVALIDATED",
        message: "Session expired. Please login again",
      });
    }

    // CHECK ADMIN DASHBOARD ACCESS

    const hasDashboardAccess =
      Array.isArray(user.userRole) &&
      user.userRole.some((role) =>
        ADMIN_PANEL_ROLES.includes(role)
      );

    if (!hasDashboardAccess) {
      return res.status(403).json({
        success: false,
        code: "DASHBOARD_ACCESS_DENIED",
        message: "You are not authorized to access the admin dashboard",
      });
    }

    // RETURN SAFE ADMIN DETAILS

    return res.status(200).json({
      success: true,
      message: "Admin details fetched successfully",
      data: {
        id: user._id,
        userName: user.userName,
        userEmail: user.userEmail,
        userMobile: user.userMobile,
        userRole: user.userRole,
        userStatus: user.userStatus,
        userEmailVerified: user.userEmailVerified,
        userMobileVerified: user.userMobileVerified,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });

  } catch (error) {
    console.error("Admin me error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// GET ALL USERS
export const getAllUsers = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const {
      search = "",
      status,
      role,
      emailVerified,
      mobileVerified,
      sort = "latest",
    } = req.query;

    // PAGINATION

    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);

    if (
      !Number.isSafeInteger(page) ||
      !Number.isSafeInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100 ||
      page > 100000
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters",
      });
    }

    const skip = (page - 1) * limit;

    // FILTER OBJECT

    // Exact array equality excludes distributors and legacy staff with User.
    const filter = { userRole: ["User"] };

    // SEARCH

    if (typeof search !== "string" || search.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Invalid search value",
      });
    }

    if (search.trim()) {
      const searchRegex = new RegExp(escapeRegex(search.trim()), "i");

      filter.$or = [
        { userName: searchRegex },
        { userEmail: searchRegex },
        { userMobile: searchRegex },
        { userReferralCode: searchRegex },
      ];
    }

    // STATUS FILTER
    if (status !== undefined) {
      if (!USER_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid user status",
        });
      }
      filter.userStatus = status;
    }

    // Older clients may still send role=User.
    if (role !== undefined && role !== "User" && role !== "") {
      return res.status(400).json({
        success: false,
        message: "Users only supports the User role",
      });
    }

    // EMAIL VERIFICATION FILTER

    if (emailVerified !== undefined) {
      if (!["true", "false"].includes(emailVerified)) {
        return res.status(400).json({
          success: false,
          message: "Invalid email verification filter",
        });
      }

      filter.userEmailVerified = emailVerified === "true";
    }

    // MOBILE VERIFICATION FILTER

    if (mobileVerified !== undefined) {
      if (!["true", "false"].includes(mobileVerified)) {
        return res.status(400).json({
          success: false,
          message: "Invalid mobile verification filter",
        });
      }

      filter.userMobileVerified = mobileVerified === "true";
    }

    // SORTING

    if (!["latest", "oldest"].includes(sort)) {
      return res.status(400).json({
        success: false,
        message: "Invalid sorting option",
      });
    }

    const sortBy =
      sort === "oldest" ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 };

    // FETCH USERS

    const [users, totalUsers] = await Promise.all([
      User.find(filter)
        .select(USER_PUBLIC_FIELDS)
        .sort(sortBy)
        .skip(skip)
        .limit(limit)
        .lean(),

      User.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(totalUsers / limit);

    return res.status(200).json({
      success: true,
      message: "Users fetched successfully",
      data: users,
      pagination: {
        totalUsers,
        totalPages,
        currentPage: page,
        limit,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Get all users error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// GET USER BY ID
export const getUserById = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const { userId } = req.params;

    // VALIDATE USER ID

    if (!mongoose.isObjectIdOrHexString(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    // FIND USER
    const user = await User.findOne({ _id: userId, userRole: ["User"] })
      .select(USER_PUBLIC_FIELDS)
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User details fetched successfully",
      data: user,
    });
  } catch (error) {
    console.error("Get user by ID error:", error.name);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Keep the existing router import working until the old route is removed.
export const editUserRoleByAdmin = (_req, res) => {
  res.set("Cache-Control", "no-store");
  return res.status(410).json({
    success: false,
    message: "Role changes are no longer available in Users",
  });
};

export const editUserById = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const { userId } = req.params;

    const EDIT_ALLOWED_ROLES = [
      "Admin",
      "SubAdmin",
      "UserManager",
    ];

    const ALLOWED_STATUSES = [
      "Active",
      "Inactive",
      "Suspended",
    ];

    const ALLOWED_FIELDS = [
      "userName",
      "userStatus",
    ];

    // CHECK AUTHENTICATION

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    // CHECK AUTHORIZATION

    if (
      !req.user.userRole?.some((role) =>
        EDIT_ALLOWED_ROLES.includes(role)
      )
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to edit users",
      });
    }

    // VALIDATE USER ID

    if (!mongoose.isObjectIdOrHexString(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const targetUserId =
      new mongoose.Types.ObjectId(userId);

    // PREVENT SELF MODIFICATION

    if (targetUserId.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message:
          "You cannot edit your own account from user management",
      });
    }

    // VALIDATE REQUEST BODY

    const body = req.body;

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid request body",
      });
    }

    const requestedFields = Object.keys(body);

    if (!requestedFields.length) {
      return res.status(400).json({
        success: false,
        message: "No fields provided for update",
      });
    }

    // PREVENT UNAUTHORIZED FIELD MODIFICATION

    const invalidFields = requestedFields.filter(
      (field) => !ALLOWED_FIELDS.includes(field)
    );

    if (invalidFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: "One or more fields cannot be edited",
        invalidFields,
      });
    }

    // VALIDATE ACTOR TOKEN VERSION

    if (
      !Number.isSafeInteger(req.user.tokenVersion) ||
      req.user.tokenVersion < 0
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid session. Please login again",
      });
    }

    // VERIFY AUTHENTICATED STAFF

    const actor = await User.findOne({
      _id: req.user._id,
      userStatus: "Active",
      userRole: {
        $in: EDIT_ALLOWED_ROLES,
      },
      tokenVersion: req.user.tokenVersion,
    }).select("userRole userStatus +tokenVersion");

    if (!actor) {
      return res.status(403).json({
        success: false,
        message: "Your authorization has changed",
      });
    }

    const isAdmin = actor.userRole.includes("Admin");

    // FIND TARGET USER

    const user = await User.findOne({ _id: targetUserId, userRole: ["User"] })
      .select(`${USER_PUBLIC_FIELDS} +tokenVersion`);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // VALIDATE TARGET TOKEN VERSION

    if (
      !Number.isSafeInteger(user.tokenVersion) ||
      user.tokenVersion < 0 ||
      user.tokenVersion >= Number.MAX_SAFE_INTEGER
    ) {
      return res.status(409).json({
        success: false,
        message: "User account requires migration",
      });
    }

    // PREPARE UPDATE DATA

    const updateFields = {};

    let statusChanged = false;

    // VALIDATE AND UPDATE USER NAME

    if (Object.hasOwn(body, "userName")) {
      if (typeof body.userName !== "string") {
        return res.status(400).json({
          success: false,
          message: "User name must be a string",
        });
      }

      const normalizedName = body.userName.trim();

      if (
        normalizedName.length < 2 ||
        normalizedName.length > 30
      ) {
        return res.status(400).json({
          success: false,
          message:
            "User name must contain between 2 and 30 characters",
        });
      }

      if (normalizedName !== user.userName) {
        updateFields.userName = normalizedName;
      }
    }

    // VALIDATE AND UPDATE USER STATUS

    if (Object.hasOwn(body, "userStatus")) {
      if (!ALLOWED_STATUSES.includes(body.userStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid user status",
        });
      }

      if (body.userStatus !== user.userStatus) {
        updateFields.userStatus = body.userStatus;

        statusChanged = true;
      }
    }

    // CHECK WHETHER ANY CHANGES ARE REQUIRED

    if (Object.keys(updateFields).length === 0) {
      const unchangedUser = user.toObject();

      delete unchangedUser.tokenVersion;
      delete unchangedUser.userPassword;

      return res.status(200).json({
        success: true,
        message: "No changes required",
        data: unchangedUser,
      });
    }

    // RECHECK ACTOR AUTHORIZATION

    const authorizedActor = await User.exists({
      _id: actor._id,
      userStatus: "Active",
      userRole: isAdmin
        ? "Admin"
        : { $in: EDIT_ALLOWED_ROLES },
      tokenVersion: actor.tokenVersion,
    });

    if (!authorizedActor) {
      return res.status(403).json({
        success: false,
        message:
          "Your authorization has changed. Please login again",
      });
    }

    // PREPARE UPDATE QUERY

    const updateQuery = {
      $set: updateFields,
    };

    // INVALIDATE SESSIONS IF STATUS CHANGED

    if (statusChanged) {
      updateQuery.$inc = {
        tokenVersion: 1,
      };
    }

    // ATOMICALLY UPDATE USER

    const updatedUser = await User.findOneAndUpdate(
      {
        _id: user._id,
        userRole: ["User"],
        userStatus: user.userStatus,
        userName: user.userName,
        tokenVersion: user.tokenVersion,
        updatedAt: user.updatedAt,
      },

      updateQuery,

      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select(USER_PUBLIC_FIELDS).lean();

    // HANDLE CONCURRENT MODIFICATIONS

    if (!updatedUser) {
      return res.status(409).json({
        success: false,
        message:
          "User details changed. Please refresh and try again",
      });
    }

    // SUCCESS RESPONSE

    return res.status(200).json({
      success: true,
      message: "User information updated successfully",
      data: updatedUser,
    });

  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Invalid user information",
      });
    }

    console.error(
      "Edit user by ID error:",
      error.name,
      error.code
    );

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};