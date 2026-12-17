
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import {randomBytes,createHash} from "node:crypto";

import User from "../models/userModel.js";
import OTP from "../models/otpModel.js";

import { generateOTP } from "../utils/generateOTP.js";

import {hashOTP,compareOTP} from "../utils/hashOTP.js";

import {sendPasswordResetOTPEmail} from "../services/emailService.js";

import {
  adminAccessCookieOptions,
  adminRefreshCookieOptions,
} from "../config/adminCookieConfig.js";


const PASSWORD_PURPOSE = "PasswordReset";

const OTP_EXPIRY_MINUTES = Number(
    process.env.OTP_EXPIRY_MINUTES || 5
);

const OTP_RESEND_SECONDS = Number(
    process.env.OTP_RESEND_SECONDS || 60
);

const OTP_MAX_ATTEMPTS = Number(
    process.env.OTP_MAX_ATTEMPTS || 5
);

const RESET_TOKEN_EXPIRY_MINUTES = Number(
    process.env.RESET_TOKEN_EXPIRY_MINUTES || 10
);


const hashResetToken = (token) => {
    return createHash("sha256")
        .update(token)
        .digest("hex");
};


const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/"
};


// FORGOT PASSWORD - SEND OTP
export const forgotPassword = async (req, res) => {
    try {
        res.set("Cache-Control", "no-store");

        const { userEmail } = req.body || {};

        if (
            typeof userEmail !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
                userEmail.trim()
            ) ||
            userEmail.trim().length > 254
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address"
            });
        }

        const email = userEmail.trim().toLowerCase();

        // Generic response prevents account enumeration
        const genericResponse = {
            success: true,
            message: "If an eligible account exists, a password reset OTP will be sent",
            expiresIn: OTP_EXPIRY_MINUTES * 60,
            resendAfter: OTP_RESEND_SECONDS
        };


        // Find eligible user
        const user = await User.findOne({
            userEmail: email,
            userStatus: "Active",
            userEmailVerified: true
        }).select("userEmail +tokenVersion");


        if (!user) {
            return res.status(200).json(genericResponse);
        }


        const now = new Date();

        const cooldownTime = new Date(
            now.getTime() - OTP_RESEND_SECONDS * 1000
        );


        // Generate secure OTP
        const otp = generateOTP();

        const otpHash = hashOTP({
            otp,
            userId: user._id,
            purpose: PASSWORD_PURPOSE,
            destination: user.userEmail
        });


        const expiresAt = new Date(
            now.getTime() +
            OTP_EXPIRY_MINUTES * 60 * 1000
        );


        let otpRecord;

        try {

            otpRecord = await OTP.findOneAndUpdate(
                {
                    userId: user._id,
                    purpose: PASSWORD_PURPOSE,
                    lastSentAt: {
                        $lte: cooldownTime
                    }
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
                        resetTokenHash: null,
                        resetTokenExpiresAt: null,
                        tokenVersion: user.tokenVersion
                    }
                },
                {
                    upsert: true,
                    returnDocument: "after",
                    runValidators: true
                }
            );

        } catch (error) {

            // Existing OTP is within cooldown
            if (error.code === 11000) {
                return res.status(200).json(
                    genericResponse
                );
            }

            throw error;
        }


        // Send password reset OTP
        try {

            await sendPasswordResetOTPEmail({
                email: user.userEmail,
                otp
            });

        } catch (error) {

            console.error(
                "Password reset email error:",
                error.code || error.name
            );

            await OTP.deleteOne({
                _id: otpRecord._id,
                otpHash,
                isUsed: false
            });

            return res.status(200).json(
                genericResponse
            );
        }


        return res.status(200).json(
            genericResponse
        );

    } catch (error) {

        console.error(
            "ForgotPassword error:",
            error.name
        );

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};



// FORGOT PASSWORD - VERIFY OTP

export const verifyForgotPasswordOTP = async (req, res) => {
    try {
        res.set("Cache-Control", "no-store");

        const { userEmail, otp } = req.body || {};

        if (
            typeof userEmail !== "string" ||
            !userEmail.trim() ||
            userEmail.trim().length > 254 ||
            typeof otp !== "string" ||
            !/^\d{6}$/.test(otp)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email and 6-digit OTP"
            });
        }

        const email = userEmail.trim().toLowerCase();


        const invalidOTPResponse = {
            success: false,
            message: "OTP is invalid or expired"
        };


        // Find user
        const user = await User.findOne({
            userEmail: email,
            userStatus: "Active",
            userEmailVerified: true
        }).select("userEmail +tokenVersion");


        if (!user) {
            return res.status(400).json(
                invalidOTPResponse
            );
        }


        // Find valid password reset OTP
        const otpRecord = await OTP.findOne({
            userId: user._id,
            purpose: PASSWORD_PURPOSE,
            destination: user.userEmail,
            tokenVersion: user.tokenVersion,
            isUsed: false,
            verifiedAt: null,
            expiresAt: {
                $gt: new Date()
            }
        }).select("+otpHash");


        if (!otpRecord) {
            return res.status(400).json(
                invalidOTPResponse
            );
        }


        if (
            otpRecord.attempts >=
            otpRecord.maxAttempts
        ) {
            return res.status(429).json({
                success: false,
                message: "Maximum attempts exceeded. Please request a new OTP"
            });
        }


        // Hash entered OTP
        const enteredHash = hashOTP({
            otp,
            userId: user._id,
            purpose: PASSWORD_PURPOSE,
            destination: user.userEmail
        });


        const otpFilter = {
            _id: otpRecord._id,
            otpHash: otpRecord.otpHash,
            tokenVersion: user.tokenVersion,
            isUsed: false,
            verifiedAt: null,
            expiresAt: {
                $gt: new Date()
            },
            attempts: {
                $lt: otpRecord.maxAttempts
            }
        };


        // Incorrect OTP
        if (!compareOTP(
            enteredHash,
            otpRecord.otpHash
        )) {

            const updatedOTP =
                await OTP.findOneAndUpdate(
                    otpFilter,
                    {
                        $inc: {
                            attempts: 1
                        }
                    },
                    {
                        returnDocument: "after"
                    }
                );


            if (!updatedOTP) {
                return res.status(400).json(
                    invalidOTPResponse
                );
            }


            const remainingAttempts = Math.max(
                0,
                updatedOTP.maxAttempts -
                updatedOTP.attempts
            );


            return res.status(
                remainingAttempts === 0 ? 429 : 400
            ).json({
                success: false,
                message: remainingAttempts === 0
                    ? "Maximum attempts exceeded"
                    : "Invalid OTP",
                remainingAttempts
            });
        }


        // Generate secure reset token
        const resetToken = randomBytes(32)
            .toString("hex");


        const resetTokenHash =
            hashResetToken(resetToken);


        const resetTokenExpiresAt = new Date(
            Date.now() +
            RESET_TOKEN_EXPIRY_MINUTES * 60 * 1000
        );


        // Consume OTP and authorize password reset
        const verifiedOTP =
            await OTP.findOneAndUpdate(
                {
                    ...otpFilter,
                    expiresAt: {
                        $gt: new Date()
                    }
                },
                {
                    $set: {
                        isUsed: true,
                        verifiedAt: new Date(),
                        resetTokenHash,
                        resetTokenExpiresAt,

                        // Extend TTL for password reset
                        expiresAt: resetTokenExpiresAt
                    }
                },
                {
                    returnDocument: "after"
                }
            );


        if (!verifiedOTP) {
            return res.status(400).json(
                invalidOTPResponse
            );
        }


        return res.status(200).json({
            success: true,
            message: "OTP verified successfully",
            resetToken,
            expiresIn:
                RESET_TOKEN_EXPIRY_MINUTES * 60
        });

    } catch (error) {

        console.error(
            "VerifyForgotPasswordOTP error:",
            error.name
        );

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};



// RESET PASSWORD

// ========================================
// RESET PASSWORD - CUSTOMER AND ADMIN
// ========================================

export const resetPassword = async (req, res) => {
    try {
        res.set("Cache-Control", "no-store");

        const {
            userEmail,
            resetToken,
            newPassword
        } = req.body || {};

        // ========================================
        // VALIDATE REQUEST
        // ========================================

        if (
            typeof userEmail !== "string" ||
            !userEmail.trim() ||
            userEmail.trim().length > 254 ||
            typeof resetToken !== "string" ||
            !/^[a-f0-9]{64}$/.test(resetToken) ||
            typeof newPassword !== "string" ||
            !newPassword
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required details"
            });
        }

        // ========================================
        // VALIDATE NEW PASSWORD
        // ========================================

        if (newPassword.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters long"
            });
        }

        if (
            Buffer.byteLength(newPassword, "utf8") > 72
        ) {
            return res.status(400).json({
                success: false,
                message: "Password cannot exceed 72 bytes"
            });
        }

        const email = userEmail.trim().toLowerCase();

        const invalidResetResponse = {
            success: false,
            message: "Password reset request is invalid or expired"
        };

        // ========================================
        // FIND ELIGIBLE USER
        // ========================================

        const user = await User.findOne({
            userEmail: email,
            userStatus: "Active",
            userEmailVerified: true
        }).select(
            "userEmail +userPassword +tokenVersion"
        );

        if (!user) {
            return res.status(400).json(
                invalidResetResponse
            );
        }

        // ========================================
        // VALIDATE TOKEN VERSION
        // ========================================

        if (
            !Number.isSafeInteger(user.tokenVersion) ||
            user.tokenVersion < 0 ||
            user.tokenVersion >= Number.MAX_SAFE_INTEGER
        ) {
            return res.status(409).json({
                success: false,
                message: "Unable to reset password. Please contact support"
            });
        }

        // ========================================
        // HASH RECEIVED RESET TOKEN
        // ========================================

        const resetTokenHash =
            hashResetToken(resetToken);

        // ========================================
        // VALIDATE PASSWORD RESET AUTHORIZATION
        // ========================================

        const resetRecord = await OTP.findOne({
            userId: user._id,
            purpose: PASSWORD_PURPOSE,
            destination: user.userEmail,
            tokenVersion: user.tokenVersion,
            isUsed: true,
            verifiedAt: {
                $ne: null
            },
            resetTokenHash,
            resetTokenExpiresAt: {
                $gt: new Date()
            },
            expiresAt: {
                $gt: new Date()
            }
        });

        if (!resetRecord) {
            return res.status(400).json(
                invalidResetResponse
            );
        }

        // ========================================
        // PREVENT CURRENT PASSWORD REUSE
        // ========================================

        const isSamePassword =
            await user.comparePassword(newPassword);

        if (isSamePassword) {
            return res.status(400).json({
                success: false,
                message: "New password must be different from current password"
            });
        }

        // ========================================
        // HASH NEW PASSWORD
        // ========================================

        const hashedPassword = await bcrypt.hash(
            newPassword,
            12
        );

        // ========================================
        // UPDATE PASSWORD USING TRANSACTION
        // ========================================

        await mongoose.connection.transaction(
            async (session) => {

                // CONSUME RESET AUTHORIZATION

                const consumedReset =
                    await OTP.deleteOne(
                        {
                            _id: resetRecord._id,
                            userId: user._id,
                            purpose: PASSWORD_PURPOSE,
                            destination: user.userEmail,
                            tokenVersion: user.tokenVersion,
                            isUsed: true,
                            verifiedAt: {
                                $ne: null
                            },
                            resetTokenHash,
                            resetTokenExpiresAt: {
                                $gt: new Date()
                            },
                            expiresAt: {
                                $gt: new Date()
                            }
                        },
                        {
                            session
                        }
                    );

                if (
                    consumedReset.deletedCount !== 1
                ) {
                    const error = new Error(
                        "Password reset request is no longer valid"
                    );

                    error.statusCode = 400;

                    throw error;
                }

                // UPDATE PASSWORD AND INVALIDATE SESSIONS

                const updatedUser =
                    await User.updateOne(
                        {
                            _id: user._id,
                            userEmail: email,
                            userEmailVerified: true,
                            userStatus: "Active",
                            tokenVersion: user.tokenVersion,
                            userPassword: user.userPassword
                        },
                        {
                            $set: {
                                userPassword: hashedPassword
                            },
                            $inc: {
                                tokenVersion: 1
                            }
                        },
                        {
                            session
                        }
                    );

                if (
                    updatedUser.modifiedCount !== 1
                ) {
                    const error = new Error(
                        "Account details have changed. Please request a new OTP"
                    );

                    error.statusCode = 409;

                    throw error;
                }
            }
        );

        // ========================================
        // CLEAR CUSTOMER AUTHENTICATION COOKIES
        // ========================================

        res.clearCookie(
            "token",
            cookieOptions
        );

        res.clearCookie(
            "refreshToken",
            cookieOptions
        );

        // ========================================
        // CLEAR ADMIN AUTHENTICATION COOKIES
        // ========================================

        res.clearCookie(
            "adminToken",
            adminAccessCookieOptions
        );

        res.clearCookie(
            "adminRefreshToken",
            adminRefreshCookieOptions
        );

        // ========================================
        // SUCCESS RESPONSE
        // ========================================

        return res.status(200).json({
            success: true,
            message: "Password reset successfully. Please login with your new password"
        });

    } catch (error) {

        if (
            error.statusCode === 400 ||
            error.statusCode === 409
        ) {
            return res.status(
                error.statusCode
            ).json({
                success: false,
                message: error.message
            });
        }

        console.error(
            "ResetPassword error:",
            error.name
        );

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


