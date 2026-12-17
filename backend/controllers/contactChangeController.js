import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

import User from "../models/userModel.js";
import OTP from "../models/otpModel.js";

import { generateOTP } from "../utils/generateOTP.js";
import { hashOTP, compareOTP } from "../utils/hashOTP.js";
import { normalizeMobile } from "../utils/normalizeMobile.js";

import { sendOTPEmail } from "../services/emailService.js";

import {
  sendMobileOTPService,
  verifyMobileOTPService,
} from "../services/smsService.js";

// =============================================
// CONFIGURATION
// =============================================

const OTP_EXPIRY_MINUTES = 5;
const OTP_RESEND_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

const CONTACT_CONFIG = {
  Email: {
    purpose: "EmailChange",
    field: "userEmail",
    verifiedField: "userEmailVerified",
    requestField: "newEmail",
    label: "Email address",
  },

  Mobile: {
    purpose: "MobileChange",
    field: "userMobile",
    verifiedField: "userMobileVerified",
    requestField: "newMobile",
    label: "Mobile number",
  },
};

// =============================================
// COMMON HELPER FUNCTIONS
// =============================================

const createError = (statusCode, message, code) => {
  const error = new Error(message);

  error.statusCode = statusCode;
  error.responseCode = code;

  return error;
};

const normalizeContact = (channel, value) => {
  if (typeof value !== "string" || !value.trim()) {
    throw createError(
      400,
      `Please provide a valid ${channel.toLowerCase()}`,
    );
  }

  if (channel === "Email") {
    const email = value.trim().toLowerCase();

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      throw createError(
        400,
        "Please provide a valid email address",
      );
    }

    return email;
  }

  try {
    const mobile = normalizeMobile(value);

    if (!mobile) {
      throw new Error("Invalid mobile");
    }

    return mobile;
  } catch {
    throw createError(
      400,
      "Please provide a valid mobile number",
    );
  }
};

// Get authenticated user
const getAuthenticatedUser = async (
  req,
  includePassword = false,
) => {
  const user = await User.findById(req.user._id).select(
    includePassword
      ? "userEmail userMobile userStatus +tokenVersion +userPassword"
      : "userEmail userMobile userStatus +tokenVersion",
  );

  if (!user) {
    throw createError(404, "User not found");
  }

  if (user.userStatus !== "Active") {
    throw createError(403, "User account is not active");
  }

  if (user.tokenVersion !== req.user.tokenVersion) {
    throw createError(
      401,
      "Session expired. Please login again",
      "SESSION_INVALIDATED",
    );
  }

  return user;
};

// Check whether new contact is available
const validateContactAvailability = async (
  user,
  destination,
  config,
) => {
  if (user[config.field] === destination) {
    throw createError(
      400,
      `New ${config.label.toLowerCase()} must be different from the current one`,
    );
  }

  const existingUser = await User.exists({
    [config.field]: destination,
    _id: { $ne: user._id },
  });

  if (existingUser) {
    throw createError(
      409,
      `${config.label} is already registered`,
    );
  }
};

// Common error response
const handleError = (res, error, operation) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,

      ...(error.responseCode && {
        code: error.responseCode,
      }),
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Contact details are already registered",
    });
  }

  if (
    error.status === 429 ||
    error.code === 60202
  ) {
    return res.status(429).json({
      success: false,
      message: "Maximum attempts reached. Please try again later",
    });
  }

  if (
    error.status === 404 ||
    error.code === 20404
  ) {
    return res.status(400).json({
      success: false,
      message: "OTP is invalid or expired. Please request a new OTP",
    });
  }

  console.error(`${operation} error:`, {
    name: error.name,
    code: error.code,
    status: error.status,
  });

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};

// =============================================
// COMMON SEND CONTACT CHANGE OTP
// =============================================

const sendContactChangeOTP = async (req, res, channel) => {
  try {
    res.set("Cache-Control", "no-store");

    const config = CONTACT_CONFIG[channel];

    const destination = normalizeContact(
      channel,
      req.body?.[config.requestField],
    );

    const user = await getAuthenticatedUser(req);

    await validateContactAvailability(
      user,
      destination,
      config,
    );

    const now = new Date();

    const cooldownTime = new Date(
      now.getTime() - OTP_RESEND_SECONDS * 1000,
    );

    const expiresAt = new Date(
      now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000,
    );

    // Email OTP is generated locally.
    // Mobile OTP is generated by Twilio.
    const otp = channel === "Email"
      ? generateOTP()
      : null;

    // For mobile, this hash is only a unique request marker.
    // The actual mobile OTP is verified by Twilio.
    const otpHash = channel === "Email"
      ? hashOTP({
          otp,
          userId: user._id,
          purpose: config.purpose,
          destination,
        })
      : `twilio:${randomUUID()}`;

    let otpRecord;

    try {
      otpRecord = await OTP.findOneAndUpdate(
        {
          userId: user._id,
          purpose: config.purpose,

          $or: [
            {
              lastSentAt: { $lte: cooldownTime },
            },
            {
              expiresAt: { $lte: now },
            },
          ],
        },
        {
          $set: {
            channel,
            destination,
            otpHash,
            attempts: 0,
            maxAttempts: OTP_MAX_ATTEMPTS,
            lastSentAt: now,
            expiresAt,
            tokenVersion: user.tokenVersion,
            verifiedAt: null,

            // Block verification until delivery succeeds.
            isUsed: true,

            resetTokenHash: null,
            resetTokenExpiresAt: null,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      );
    } catch (error) {
      if (error.code === 11000) {
        return res.status(429).json({
          success: false,
          message:
            "Please wait 60 seconds before requesting another OTP",
        });
      }

      throw error;
    }

    // Deliver OTP using existing services
    try {
      if (channel === "Email") {
        await sendOTPEmail({
          email: destination,
          otp,
        });
      } else {
        const verification =
          await sendMobileOTPService({
            mobile: destination,
          });

        if (verification.status !== "pending") {
          throw new Error(
            "Unable to initiate mobile verification",
          );
        }
      }
    } catch (error) {
      // Remove only the failed request
      await OTP.deleteOne({
        _id: otpRecord._id,
        otpHash,
        isUsed: true,
      });

      console.error("Contact change OTP delivery failed", {
        channel,
        code: error.code,
        status: error.status,
      });

      return res.status(
        error.status === 429 ? 429 : 503,
      ).json({
        success: false,
        message: "Unable to send OTP. Please try again",
      });
    }

    // Enable verification after successful delivery
    const activatedOTP = await OTP.updateOne(
      {
        _id: otpRecord._id,
        otpHash,
        isUsed: true,
        expiresAt: { $gt: new Date() },
      },
      {
        $set: {
          isUsed: false,
        },
      },
    );

    if (activatedOTP.modifiedCount !== 1) {
      return res.status(409).json({
        success: false,
        message: "OTP request expired or replaced. Please try again",
      });
    }

    return res.status(200).json({
      success: true,
      message: `OTP sent successfully to your new ${config.label.toLowerCase()}`,

      data: {
        [config.requestField]: destination,
        expiresIn: OTP_EXPIRY_MINUTES * 60,
        resendAfter: OTP_RESEND_SECONDS,
      },
    });
  } catch (error) {
    return handleError(
      res,
      error,
      `Send${channel}ChangeOTP`,
    );
  }
};

// =============================================
// COMMON VERIFY AND CHANGE CONTACT
// =============================================

const verifyContactChangeOTP = async (
  req,
  res,
  channel,
) => {
  try {
    res.set("Cache-Control", "no-store");

    const config = CONTACT_CONFIG[channel];

    const { otp, currentPassword } = req.body || {};

    const destination = normalizeContact(
      channel,
      req.body?.[config.requestField],
    );

    // Validate OTP
    if (
      typeof otp !== "string" ||
      !/^\d{6}$/.test(otp)
    ) {
      throw createError(
        400,
        "Please provide a valid 6-digit OTP",
      );
    }

    // Validate current password
    if (
      typeof currentPassword !== "string" ||
      !currentPassword ||
      Buffer.byteLength(currentPassword, "utf8") > 72
    ) {
      throw createError(
        400,
        "Please provide your current password",
      );
    }

    const user = await getAuthenticatedUser(req, true);

    // Verify current password
    const isPasswordCorrect =
      await user.comparePassword(currentPassword);

    if (!isPasswordCorrect) {
      throw createError(
        401,
        "Current password is incorrect",
        "INCORRECT_CURRENT_PASSWORD",
      );
    }

    // Check availability again
    await validateContactAvailability(
      user,
      destination,
      config,
    );

    // Atomically register one verification attempt
    const otpRecord = await OTP.findOneAndUpdate(
      {
        userId: user._id,
        purpose: config.purpose,
        channel,
        destination,
        tokenVersion: user.tokenVersion,
        isUsed: false,
        expiresAt: { $gt: new Date() },

        $expr: {
          $lt: ["$attempts", "$maxAttempts"],
        },
      },
      {
        $inc: {
          attempts: 1,
        },
      },
      {
        returnDocument: "after",
      },
    ).select("+otpHash");

    if (!otpRecord) {
      throw createError(
        400,
        "OTP expired, invalid or maximum attempts reached. Please request a new OTP",
        "INVALID_OR_EXPIRED_OTP",
      );
    }

    let isOTPValid = false;

    // Verify email OTP using existing hash utility
    if (channel === "Email") {
      const enteredHash = hashOTP({
        otp,
        userId: user._id,
        purpose: config.purpose,
        destination,
      });

      isOTPValid = compareOTP(
        enteredHash,
        otpRecord.otpHash,
      );
    }

    // Verify mobile OTP using existing Twilio service
    if (channel === "Mobile") {
      const verification =
        await verifyMobileOTPService({
          mobile: destination,
          otp,
        });

      isOTPValid = verification.verified === true;
    }

    // Invalid OTP response
    if (!isOTPValid) {
      const remainingAttempts = Math.max(
        0,
        otpRecord.maxAttempts - otpRecord.attempts,
      );

      return res.status(
        remainingAttempts === 0 ? 429 : 400,
      ).json({
        success: false,
        code: "INCORRECT_OTP",

        message:
          remainingAttempts === 0
            ? "Maximum attempts reached. Please request a new OTP"
            : "Invalid OTP",

        remainingAttempts,
      });
    }

    // Consume OTP and update contact atomically
    await mongoose.connection.transaction(
      async (session) => {
        const consumedOTP = await OTP.updateOne(
          {
            _id: otpRecord._id,
            userId: user._id,
            purpose: config.purpose,
            destination,
            otpHash: otpRecord.otpHash,
            tokenVersion: user.tokenVersion,
            isUsed: false,
            expiresAt: { $gt: new Date() },
          },
          {
            $set: {
              isUsed: true,
              verifiedAt: new Date(),
            },
          },
          {
            session,
          },
        );

        if (consumedOTP.modifiedCount !== 1) {
          throw createError(
            400,
            "OTP is no longer valid. Please request a new OTP",
          );
        }

        const updatedUser = await User.updateOne(
          {
            _id: user._id,
            [config.field]: user[config.field],
            userStatus: "Active",
            tokenVersion: user.tokenVersion,
            userPassword: user.userPassword,
          },
          {
            $set: {
              [config.field]: destination,
              [config.verifiedField]: true,
            },

            $inc: {
              tokenVersion: 1,
            },
          },
          {
            session,
            runValidators: true,
          },
        );

        if (updatedUser.modifiedCount !== 1) {
          throw createError(
            409,
            "Account details have changed. Please login again",
          );
        }

        // Invalidate previous verification and reset requests
        await OTP.deleteMany(
          {
            userId: user._id,
          },
          {
            session,
          },
        );
      },
    );

    // Clear existing authentication cookies
    res.clearCookie("token", cookieOptions);
    res.clearCookie("refreshToken", cookieOptions);

    return res.status(200).json({
      success: true,

      message:
        `${config.label} changed successfully. Please login again`,

      data: {
        [config.field]: destination,
        [config.verifiedField]: true,
        requiresLogin: true,
      },
    });
  } catch (error) {
    return handleError(
      res,
      error,
      `Verify${channel}ChangeOTP`,
    );
  }
};

// =============================================
// EMAIL CHANGE CONTROLLERS
// =============================================

export const sendEmailChangeOTP = async (req, res) => {
  return sendContactChangeOTP(req, res, "Email");
};

export const verifyEmailChangeOTP = async (req, res) => {
  return verifyContactChangeOTP(req, res, "Email");
};

// =============================================
// MOBILE CHANGE CONTROLLERS
// =============================================

export const sendMobileChangeOTP = async (req, res) => {
  return sendContactChangeOTP(req, res, "Mobile");
};

export const verifyMobileChangeOTP = async (req, res) => {
  return verifyContactChangeOTP(req, res, "Mobile");
};