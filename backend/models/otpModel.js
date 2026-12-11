
import mongoose from "mongoose";

export const otpPurpose = Object.freeze([
    "EmailVerification",
    "MobileVerification",
    "PasswordReset",
    "EmailChange",
    "MobileChange"
]);

const otpSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        purpose: {
            type: String,
            enum: otpPurpose,
            required: true
        },

        channel: {
            type: String,
            enum: ["Email", "Mobile"],
            required: true
        },

        destination: {
            type: String,
            required: true,
            trim: true
        },

        otpHash: {
            type: String,
            required: true,
            select: false
        },

        attempts: {
            type: Number,
            default: 0,
            min: 0
        },

        maxAttempts: {
            type: Number,
            default: 5,
            min: 1
        },

        lastSentAt: {
            type: Date,
            default: Date.now,
            required: true
        },

        expiresAt: {
            type: Date,
            required: true
        },

        verifiedAt: {
            type: Date,
            default: null
        },

        isUsed: {
            type: Boolean,
            default: false
        }
    },

    {
        timestamps: true,

        toJSON: {
            transform: function (doc, ret) {
                delete ret.otpHash;
                delete ret.__v;
                return ret;
            }
        },

        toObject: {
            transform: function (doc, ret) {
                delete ret.otpHash;
                delete ret.__v;
                return ret;
            }
        }
    }
);


// INDEXES

// Only one OTP record per user and purpose
otpSchema.index(
    {
        userId: 1,
        purpose: 1
    },
    {
        unique: true
    }
);


// Automatically remove expired OTP records
otpSchema.index(
    {
        expiresAt: 1
    },
    {
        expireAfterSeconds: 0
    }
);


const OTP = mongoose.model("OTP", otpSchema);

export default OTP;
