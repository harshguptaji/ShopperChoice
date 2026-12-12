import mongoose from "mongoose";

import User from "../models/userModel.js";
import OTP from "../models/otpModel.js";

import { generateOTP } from "../utils/generateOTP.js";
import { hashOTP, compareOTP } from "../utils/hashOTP.js";
import { sendOTPEmail } from "../services/emailService.js";



import {sendMobileOTPService,verifyMobileOTPService} from "../services/smsService.js";

import {normalizeMobile} from "../utils/normalizeMobile.js";

const EMAIL_PURPOSE = "EmailVerification";

const OTP_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRY_MINUTES || 5);

const OTP_RESEND_SECONDS = Number(process.env.OTP_RESEND_SECONDS || 60);

const OTP_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || 5);



// SEND EMAIL OTP
export const sendEmailOTP = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const user = await User.findById(req.user._id).select("userEmail userEmailVerified userStatus");

    if (!user) {
      return res.status(404).json({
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

    if (user.userEmailVerified) {
      return res.status(400).json({
        success: false,
        message: "Email is already verified",
      });
    }

    const now = new Date();

    const cooldownTime = new Date(now.getTime() - OTP_RESEND_SECONDS * 1000);

    // Generate OTP
    const otp = generateOTP();

    const otpHash = hashOTP({
      otp,
      userId: user._id,
      purpose: EMAIL_PURPOSE,
      destination: user.userEmail,
    });

    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

    let otpRecord;

    try {
      // Create or replace OTP after cooldown
      otpRecord = await OTP.findOneAndUpdate(
        {
          userId: user._id,
          purpose: EMAIL_PURPOSE,
          lastSentAt: { $lte: cooldownTime },
        },
        {
          $set: {
            channel: "Email",
            destination: user.userEmail,
            otpHash,
            attempts: 0,
            maxAttempts: OTP_MAX_ATTEMPTS,
            lastSentAt: now,
            expiresAt,
            isUsed: false,
            verifiedAt: null,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
        },
      );
    } catch (error) {
      // Existing OTP is still within cooldown
      if (error.code === 11000) {
        return res.status(429).json({
          success: false,
          message: "Please wait before requesting another OTP",
        });
      }

      throw error;
    }

    // Send OTP through email service
    try {
      await sendOTPEmail({
        email: user.userEmail,
        otp,
      });
    } catch (error) {
      // Print detailed SMTP error
      console.error("========== SMTP ERROR ==========");

      console.error("Error Name:", error.name);
      console.error("Error Message:", error.message);
      console.error("Error Code:", error.code);
      console.error("Error Command:", error.command);

      if (error.errors) {
        console.dir(error.errors, { depth: null });
      }

      console.error("================================");

      // Remove failed OTP
      await OTP.deleteOne({
        _id: otpRecord._id,
        otpHash,
        isUsed: false,
      });

      return res.status(503).json({
        success: false,
        message: "Unable to send OTP. Please try again",
      });
    }

    return res.status(200).json({
      success: true,
      message: "OTP sent successfully to your email",
      expiresIn: OTP_EXPIRY_MINUTES * 60,
      resendAfter: OTP_RESEND_SECONDS,
    });
  } catch (error) {
    console.error("SendEmailOTP error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};



// VERIFY EMAIL OTP
export const verifyEmailOTP = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const { otp } = req.body;

    // Validate OTP format
    if (typeof otp !== "string" || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid 6-digit OTP",
      });
    }

    const user = await User.findById(req.user._id).select(
      "userEmail userEmailVerified userStatus",
    );

    if (!user) {
      return res.status(404).json({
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

    if (user.userEmailVerified) {
      return res.status(400).json({
        success: false,
        message: "Email is already verified",
      });
    }

    // Find active OTP
    const otpRecord = await OTP.findOne({
      userId: user._id,
      purpose: EMAIL_PURPOSE,
      destination: user.userEmail,
      isUsed: false,
      expiresAt: { $gt: new Date() },
    }).select("+otpHash");

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: "OTP is invalid or expired. Please request a new OTP",
      });
    }

    // Check maximum attempts
    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      return res.status(429).json({
        success: false,
        message: "Maximum attempts exceeded. Please request a new OTP",
      });
    }

    // Hash entered OTP
    const enteredHash = hashOTP({
      otp,
      userId: user._id,
      purpose: EMAIL_PURPOSE,
      destination: user.userEmail,
    });

    // Common atomic filter
    const otpFilter = {
      _id: otpRecord._id,
      otpHash: otpRecord.otpHash,
      destination: user.userEmail,
      isUsed: false,
      expiresAt: { $gt: new Date() },
      attempts: { $lt: otpRecord.maxAttempts },
    };

    // Invalid OTP
    if (!compareOTP(enteredHash, otpRecord.otpHash)) {
      const updatedOTP = await OTP.findOneAndUpdate(
        otpFilter,
        {
          $inc: { attempts: 1 },
        },
        {
          returnDocument: "after",
        },
      );

      if (!updatedOTP) {
        return res.status(400).json({
          success: false,
          message: "OTP is no longer valid",
        });
      }

      const remainingAttempts = Math.max(
        0,
        updatedOTP.maxAttempts - updatedOTP.attempts,
      );

      return res.status(remainingAttempts === 0 ? 429 : 400).json({
        success: false,
        message:
          remainingAttempts === 0 ? "Maximum attempts exceeded" : "Invalid OTP",
        remainingAttempts,
      });
    }

    // Verify email and consume OTP atomically
    await mongoose.connection.transaction(async (session) => {
      const consumedOTP = await OTP.findOneAndUpdate(
        {
          ...otpFilter,
          expiresAt: { $gt: new Date() },
        },
        {
          $set: {
            isUsed: true,
            verifiedAt: new Date(),
          },
        },
        {
          returnDocument: "after",
          session,
        },
      );

      if (!consumedOTP) {
        const error = new Error("OTP is no longer valid");

        error.statusCode = 400;
        throw error;
      }

      const updatedUser = await User.updateOne(
        {
          _id: user._id,
          userEmail: otpRecord.destination,
          userEmailVerified: false,
          userStatus: "Active",
        },
        {
          $set: {
            userEmailVerified: true,
          },
        },
        {
          session,
          runValidators: true,
        },
      );

      if (updatedUser.modifiedCount !== 1) {
        const error = new Error(
          "User details have changed. Please request a new OTP",
        );

        error.statusCode = 409;
        throw error;
      }
    });

    return res.status(200).json({
      success: true,
      message: "Email verified successfully",
      userEmailVerified: true,
    });
  } catch (error) {
    if (error.statusCode === 400 || error.statusCode === 409) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    console.error("VerifyEmailOTP error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};




// SEND MOBILE OTP

export const sendMobileOTP = async (req, res) => {

    try {

        res.set("Cache-Control", "no-store");

        const user = await User.findById(req.user._id).select("userMobile userMobileVerified userStatus");


        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }


        if (user.userStatus !== "Active") {
            return res.status(403).json({
                success: false,
                message: "User account is not active"
            });
        }


        if (user.userMobileVerified) {
            return res.status(400).json({
                success: false,
                message: "Mobile number is already verified"
            });
        }


        // Normalize registered mobile number

        let mobile;

        try {

            mobile = normalizeMobile(user.userMobile);

        } catch {

            return res.status(400).json({
                success: false,
                message: "Registered mobile number is invalid"
            });
        }


        // Send OTP using Twilio

        const verification = await sendMobileOTPService({mobile});


        if (verification.status !== "pending") {

            return res.status(503).json({
                success: false,
                message: "Unable to initiate mobile verification"
            });
        }


        return res.status(200).json({
            success: true,
            message: "OTP sent successfully to your mobile number",
            mobile: `******${mobile.slice(-4)}`
        });


    } catch (error) {

        console.error("SendMobileOTP error:", {
            name: error.name,
            code: error.code,
            status: error.status
        });


        if (error.status === 429) {

            return res.status(429).json({
                success: false,
                message: "Too many OTP requests. Please try again later"
            });
        }


        return res.status(503).json({
            success: false,
            message: "Unable to send mobile OTP. Please try again"
        });
    }
};



// VERIFY MOBILE OTP

export const verifyMobileOTP = async (req, res) => {

    try {

        res.set("Cache-Control", "no-store");

        const { otp } = req.body || {};


        // Validate OTP

        if (
            typeof otp !== "string" ||
            !/^\d{6}$/.test(otp)
        ) {

            return res.status(400).json({
                success: false,
                message: "Please provide a valid 6-digit OTP"
            });
        }


        // Find authenticated user

        const user = await User.findById(
            req.user._id
        ).select(
            "userMobile userMobileVerified userStatus +tokenVersion"
        );


        if (!user) {

            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }


        if (user.userStatus !== "Active") {

            return res.status(403).json({
                success: false,
                message: "User account is not active"
            });
        }


        if (user.tokenVersion !== req.user.tokenVersion) {

            return res.status(401).json({
                success: false,
                code: "SESSION_INVALIDATED",
                message: "Please login again"
            });
        }


        if (user.userMobileVerified) {

            return res.status(200).json({
                success: true,
                message: "Mobile number is already verified",
                userMobileVerified: true
            });
        }


        let mobile;

        try {

            mobile = normalizeMobile(user.userMobile);

        } catch {

            return res.status(400).json({
                success: false,
                message: "Registered mobile number is invalid"
            });
        }


        // Verify OTP through Twilio

        const verification = await verifyMobileOTPService({
            mobile,
            otp
        });


        if (!verification.verified) {

            return res.status(400).json({
                success: false,
                message: "Invalid or expired OTP"
            });
        }


        // Update user atomically

        const updatedUser = await User.updateOne(
            {
                _id: user._id,
                userMobile: user.userMobile,
                userMobileVerified: false,
                userStatus: "Active",
                tokenVersion: user.tokenVersion
            },
            {
                $set: {
                    userMobileVerified: true
                }
            }
        );


        if (updatedUser.modifiedCount !== 1) {

            return res.status(409).json({
                success: false,
                message: "Account details have changed. Please verify again"
            });
        }


        return res.status(200).json({
            success: true,
            message: "Mobile number verified successfully",
            userMobileVerified: true
        });


    } catch (error) {

        console.error("VerifyMobileOTP error:", {
            name: error.name,
            code: error.code,
            status: error.status
        });


        // Verification not found or expired

        if (
            error.status === 404 ||
            error.code === 20404
        ) {

            return res.status(400).json({
                success: false,
                message: "OTP is invalid or expired. Please request a new OTP"
            });
        }


        if (
            error.status === 429 ||
            error.code === 60202
        ) {

            return res.status(429).json({
                success: false,
                message: "Maximum attempts reached. Please try again later"
            });
        }


        return res.status(503).json({
            success: false,
            message: "Unable to verify OTP. Please try again"
        });
    }
};

