
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomInt, randomUUID } from "node:crypto";

// User Roles
export const userRole = Object.freeze([
    "User",
    "Distributor",
    "Admin",
    "SubAdmin",
    "Financial",
    "OrderManager",
    "ProductManager",
    "UserManager",
    "DistributorManager",
    "SupportManager"
]);

// REFERRAL CODE GENERATOR

const referalCodeGenerator = () => {
    const characters =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

    let referralCode = "";

    for (let i = 0; i < 8; i++) {
        const randomIndex = randomInt(characters.length);
        referralCode += characters[randomIndex];
    }

    return referralCode;
};


// USER SCHEMA

const userSchema = new mongoose.Schema(
    {
        userName: {
            type: String,
            required: [true, "Username is required"],
            trim: true,
            minlength: [2, "Username must be at least 2 characters long"],
            maxlength: [30, "Username cannot exceed 30 characters"]
        },

        userEmail: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            trim: true,
            lowercase: true,
            maxlength: 254,
            match: [
                /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                "Please fill a valid email address"
            ]
        },

        userPassword: {
            type: String,
            required: [true, "Password is required"],
            minlength: [8, "Password must be at least 8 characters long"],
            select: false,

            validate: {
                validator: function (password) {
                    return Buffer.byteLength(password, "utf8") <= 72;
                },
                message: "Password cannot exceed 72 bytes"
            }
        },

        userMobile: {
            type: String,
            required: [true, "Mobile number is required"],
            unique: true,
            trim: true,
            match: [
                /^\+?[1-9]\d{1,14}$/,
                "Please fill a valid mobile number"
            ]
        },

        userStatus: {
            type: String,
            enum: ["Active", "Inactive", "Suspended"],
            default: "Active"
        },

        userRole: {
            type: [
                {
                    type: String,
                    enum: userRole
                }
            ],

            required: true,
            default: () => ["User"],

            validate: [
                {
                    validator: function (roles) {
                        return (
                            Array.isArray(roles) &&
                            roles.includes("User")
                        );
                    },
                    message: "Every account must have the User role"
                },
                {
                    validator: function (roles) {
                        return new Set(roles).size === roles.length;
                    },
                    message: "Duplicate roles are not allowed"
                }
            ]
        },

        tokenVersion: {
            type: Number,
            default: 0,
            min: 0,
            select: false,

            validate: {
                validator: Number.isSafeInteger,
                message: "Invalid token version"
            }
        },

        userCoin: {
            type: Number,
            default: 0,
            min: [0, "User coin cannot be negative"],

            validate: {
                validator: Number.isSafeInteger,
                message: "User coin must be an integer"
            }
        },

        userReferralCode: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            immutable: true,
            default: referalCodeGenerator
        },

        userEmailVerified: {
            type: Boolean,
            default: false
        },

        userMobileVerified: {
            type: Boolean,
            default: false
        }

    },

    {
        timestamps: true,

        toJSON: {
            virtuals: true,

            transform: function (doc, ret) {
                delete ret.userPassword;
                delete ret.tokenVersion;
                delete ret.__v;

                return ret;
            }
        },

        toObject: {
            transform: function (doc, ret) {
                delete ret.userPassword;
                delete ret.tokenVersion;
                delete ret.__v;

                return ret;
            }
        }
    }
);


// INDEXES

// Role and status-based filtering

userSchema.index({
    userRole: 1,
    userStatus: 1,
    createdAt: -1
});

// Status-based filtering

userSchema.index({
    userStatus: 1,
    createdAt: -1
});

// Latest registered users

userSchema.index({
    createdAt: -1
});


// MIDDLEWARE
userSchema.pre("save", async function () {

    if(this.isModified("userEmail")){
        this.userEmail = this.userEmail.trim().toLowerCase();
        this.userEmailVerified = false;
    }

    if(this.isModified("userMobile")){
        this.userMobile = this.userMobile.trim();
        this.userMobileVerified = false;
    }

    if (!this.isModified("userPassword")) {
        return;
    }

    // Existing passwords must be updated through
    // the dedicated password change controller.

    if (!this.isNew) {
        throw new Error(
            "Use the dedicated password change controller"
        );
    }

    const salt = await bcrypt.genSalt(12);

    this.userPassword = await bcrypt.hash(
        this.userPassword,
        salt
    );
});

// METHODS

// Compare Password
userSchema.methods.comparePassword = async function (enteredPassword) {

    if (
        typeof enteredPassword !== "string" ||
        !this.userPassword ||
        Buffer.byteLength(enteredPassword, "utf8") > 72
    ) {
        return false;
    }

    return bcrypt.compare(
        enteredPassword,
        this.userPassword
    );
};


// Generate Access Token

userSchema.methods.generateAccessToken = function () {

    if (!Number.isSafeInteger(this.tokenVersion)) {
        throw new Error("Token version is not available");
    }

    return jwt.sign(
        {
            id: this._id.toString(),
            version: this.tokenVersion,
            type: "access"
        },

        process.env.JWT_ACCESS_SECRET,

        {
            expiresIn: process.env.JWT_ACCESS_EXPIRES_IN,
            algorithm: "HS256"
        }
    );
};


// Generate Refresh Token

userSchema.methods.generateRefreshToken = function () {

    if (!Number.isSafeInteger(this.tokenVersion)) {
        throw new Error("Token version is not available");
    }

    return jwt.sign(
        {
            id: this._id.toString(),
            version: this.tokenVersion,
            type: "refresh"
        },

        process.env.JWT_REFRESH_SECRET,

        {
            expiresIn: process.env.JWT_REFRESH_EXPIRES_IN,
            algorithm: "HS256",
            jwtid: randomUUID()
        }
    );
};


// Check Single Role
userSchema.methods.hasRole = function (role) {
    return this.userRole.includes(role);
};


// Check Multiple Roles
userSchema.methods.hasAnyRole = function (...roles) {
    return roles.some(
        (role) => this.userRole.includes(role)
    );
};


// Check All Roles
userSchema.methods.hasAllRoles = function (...roles) {
    return roles.every(
        (role) => this.userRole.includes(role)
    );
};



// GENERATE ADMIN ACCESS TOKEN

userSchema.methods.generateAdminAccessToken = function () {

    if (!Number.isSafeInteger(this.tokenVersion)) {
        throw new Error("Token version is not available");
    }

    return jwt.sign(
        {
            id: this._id.toString(),
            version: this.tokenVersion,
            type: "access",
            workspace: "admin"
        },
        process.env.JWT_ADMIN_ACCESS_SECRET,
        {
            expiresIn: process.env.JWT_ADMIN_ACCESS_EXPIRES_IN,
            algorithm: "HS256"
        }
    );
};


// GENERATE ADMIN REFRESH TOKEN

userSchema.methods.generateAdminRefreshToken = function () {

    if (!Number.isSafeInteger(this.tokenVersion)) {
        throw new Error("Token version is not available");
    }

    return jwt.sign(
        {
            id: this._id.toString(),
            version: this.tokenVersion,
            type: "refresh",
            workspace: "admin"
        },
        process.env.JWT_ADMIN_REFRESH_SECRET,
        {
            expiresIn: process.env.JWT_ADMIN_REFRESH_EXPIRES_IN,
            algorithm: "HS256"
        }
    );
};



// EXPORT MODEL

const User = mongoose.model("User", userSchema);

export default User;
