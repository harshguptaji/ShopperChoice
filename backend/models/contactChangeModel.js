import mongoose from "mongoose";

const contactChangeSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        adminId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        channel: {
            type: String,
            enum: ["Email", "Mobile"],
            required: true
        },

        oldContact: {
            type: String,
            required: true
        },

        newContact: {
            type: String,
            required: true
        },

        challengeId: {
            type: String,
            required: true,
            unique: true
        },

        otpHash: {
            type: String,
            select: false,
            default: null
        },

        verificationSid: {
            type: String,
            default: null
        },

        tokenVersion: {
            type: Number,
            required: true
        },

        attempts: {
            type: Number,
            default: 0
        },

        lastSentAt: {
            type: Date,
            required: true
        },

        expiresAt: {
            type: Date,
            required: true
        },

        isUsed: {
            type: Boolean,
            default: false
        },

        isReady: {
            type: Boolean,
            default: false
        },

        verifiedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);


// ONE CHANGE REQUEST PER USER AND CHANNEL

contactChangeSchema.index(
    { userId: 1, channel: 1 },
    { unique: true }
);


// PREVENT SIMULTANEOUS MOBILE CHANGE REQUESTS
// FOR THE SAME DESTINATION

contactChangeSchema.index(
    { newContact: 1, channel: 1 },
    {
        unique: true,
        partialFilterExpression: {
            channel: "Mobile"
        }
    }
);


// AUTOMATICALLY REMOVE EXPIRED REQUESTS
contactChangeSchema.index(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 }
);


const ContactChange = mongoose.model(
    "ContactChange",
    contactChangeSchema
);

export default ContactChange;