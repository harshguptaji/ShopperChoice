import User from "../models/userModel.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

// Register User
export const registerUser = async (req, res) => {
  try {
    const {userName, userEmail, userMobile, userPassword} = req.body;

    if(!userName || !userEmail || !userMobile || !userPassword) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields"
      });
    }

    const existingUser = await User.exists({
      $or: [
          { userEmail },
          { userMobile }
      ]
    });

    if(existingUser) {
      return res.status(400).json({
        success: false,
        message: "User with this email or mobile number already exists"
      });
    }

    const newUser = new User({
      userName,
      userEmail,
      userMobile,
      userPassword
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
    path: "/"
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
                message: "Please provide both email and password"
            });
        }

        const user = await User.findOne({
            userEmail: userEmail.trim().toLowerCase()
        }).select("userStatus +userPassword +tokenVersion");

        if (!user || !(await user.comparePassword(userPassword))) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        if (user.userStatus !== "Active") {
            return res.status(403).json({
                success: false,
                message: "Your account is not active"
            });
        }

        // Generate Tokens
        const token = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();

        // Access Token Cookie
        res.cookie("token", token, {
            ...cookieOptions,
            maxAge: 15 * 60 * 1000
        });

        // Refresh Token Cookie
        res.cookie("refreshToken", refreshToken, {
            ...cookieOptions,
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        res.set("Cache-Control", "no-store");

        return res.status(200).json({
            success: true,
            message: "Login successful"
        });

    } catch (error) {
        console.error("Login error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};



// Refresh Access Token
export const refreshAccessToken = async (req, res) => {

    const clearAuthCookies = () => {
        res.clearCookie("token", cookieOptions);
        res.clearCookie("refreshToken", cookieOptions);
    };

    try {
        res.set("Cache-Control", "no-store");

        // Get refresh token from cookies
        const refreshToken = req.cookies?.refreshToken;

        if (!refreshToken) {

            clearAuthCookies();

            return res.status(401).json({
                success: false,
                code: "REFRESH_TOKEN_MISSING",
                message: "Please login again"
            });
        }


        // Verify refresh token
        const decoded = jwt.verify(
            refreshToken,
            process.env.JWT_REFRESH_SECRET,
            {
                algorithms: ["HS256"]
            }
        );


        // Validate token payload
        if (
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
                message: "Invalid refresh token"
            });
        }


        // Find user
        const user = await User.findById(decoded.id)
            .select("userStatus +tokenVersion");


        if (!user) {

            clearAuthCookies();

            return res.status(401).json({
                success: false,
                message: "User does not exist anymore"
            });
        }


        // Check account status
        if (user.userStatus !== "Active") {

            clearAuthCookies();

            return res.status(403).json({
                success: false,
                message: "User account is not active"
            });
        }


        // Validate token version
        if (decoded.version !== user.tokenVersion) {

            clearAuthCookies();

            return res.status(401).json({
                success: false,
                code: "SESSION_INVALIDATED",
                message: "Session expired. Please login again"
            });
        }


        // Generate new access token
        const newAccessToken = user.generateAccessToken();


        // Set new access token cookie
        res.cookie("token", newAccessToken, {
            ...cookieOptions,
            maxAge: 15 * 60 * 1000
        });


        return res.status(200).json({
            success: true,
            message: "Access token refreshed successfully"
        });


    } catch (error) {

        if (error.name === "TokenExpiredError") {

            clearAuthCookies();

            return res.status(401).json({
                success: false,
                code: "REFRESH_TOKEN_EXPIRED",
                message: "Session expired. Please login again"
            });
        }


        if (
            error.name === "JsonWebTokenError" ||
            error.name === "NotBeforeError"
        ) {

            clearAuthCookies();

            return res.status(401).json({
                success: false,
                code: "INVALID_REFRESH_TOKEN",
                message: "Invalid refresh token"
            });
        }


        console.error(
            "RefreshAccessToken error:",
            error.name
        );

        return res.status(500).json({
            success: false,
            message: "Internal server error"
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
            message: "Logout successful"
        });

    } catch (error) {
        console.error("Logout error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// Me
export const getMe = async(req,res) => {
  try{
    const user = await User.findById(req.user.id).select("-userPassword -tokenVersion");
    if(!user){
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }
    return res.status(200).json({
      success: true,
      user
    });
  }catch(error){
    console.error("GetMe error:", error.name);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

// LogedIn Edit User Details
export const editUserDetails = async (req, res) => {
    try {
        const { userName, userEmail, userMobile } = req.body;

        // Validate update request
        if (
            userName === undefined &&
            userEmail === undefined &&
            userMobile === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide details to update"
            });
        }

        // Find logged-in user
        const user = await User.findById(req.user._id).select("userName userEmail userMobile userEmailVerified userMobileVerified");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User does not exist anymore"
            });
        }

        // UPDATE USER NAME
        if (userName !== undefined) {

            if (
                typeof userName !== "string" ||
                !userName.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid username"
                });
            }

            user.userName = userName.trim();
        }

        // UPDATE USER EMAIL
        if (userEmail !== undefined) {

            if (typeof userEmail !== "string" || !userEmail.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid email"
                });
            }

            const email = userEmail.trim().toLowerCase();

            if (email !== user.userEmail) {

                const emailExists = await User.exists({userEmail: email});

                if (emailExists) {
                    return res.status(409).json({
                        success: false,
                        message: "Email already in use"
                    });
                }

                user.userEmail = email;
                user.userEmailVerified = false;
            }
        }
        // Update User Mobile
        if (userMobile !== undefined) {

            if (
                typeof userMobile !== "string" ||
                !userMobile.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid mobile number"
                });
            }

            const mobile = userMobile.trim();

            if (mobile !== user.userMobile) {

                const mobileExists = await User.exists({userMobile: mobile});

                if (mobileExists) {
                    return res.status(409).json({
                        success: false,
                        message: "Mobile number already in use"
                    });
                }

                user.userMobile = mobile;
                user.userMobileVerified = false;
            }
        }

        // CHECK IF ANY DETAILS CHANGED
        if (!user.isModified()) {
            return res.status(200).json({
                success: true,
                message: "No changes detected",
                user
            });
        }


        // Save updated user
        await user.save();

        res.set("Cache-Control", "no-store");

        return res.status(200).json({
            success: true,
            message: "User details updated successfully",
            user
        });

    } catch (error) {

        // Handle Mongoose validation errors
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: Object.values(error.errors)
                    .map((err) => err.message)
                    .join(", ")
            });
        }

        // Handle duplicate key errors
        if (error.code === 11000) {

            const message = error.keyPattern?.userEmail
                ? "Email already in use"
                : error.keyPattern?.userMobile
                ? "Mobile number already in use"
                : "Duplicate value detected";

            return res.status(409).json({
                success: false,
                message
            });
        }

        console.error(
            "EditUserDetails error:",
            error.name
        );

        return res.status(500).json({
            success: false,
            message: "Internal server error"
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
                message: "Please provide both current and new passwords"
            });
        }

        // Validate new password length
        if (newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters long"
            });
        }

        // Validate bcrypt password limit
        if (Buffer.byteLength(newPassword, "utf8") > 72) {
            return res.status(400).json({
                success: false,
                message: "Password cannot exceed 72 bytes"
            });
        }

        // Find authenticated user
        const user = await User.findById(req.user._id).select("userStatus +userPassword +tokenVersion");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User does not exist anymore"
            });
        }

        // Check account status
        if (user.userStatus !== "Active") {
            return res.status(403).json({
                success: false,
                message: "Your account is not active"
            });
        }

        // Check session validity
        if (user.tokenVersion !== req.user.tokenVersion) {
            return res.status(401).json({
                success: false,
                message: "Session expired. Please login again"
            });
        }

        // Verify current password
        const isMatch = await user.comparePassword(currentPassword);

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Current password is incorrect"
            });
        }

        // Prevent reuse of current password
        const isSamePassword = await user.comparePassword(newPassword);

        if (isSamePassword) {
            return res.status(400).json({
                success: false,
                message: "New password must be different from current password"
            });
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword,12);

        // Update password and invalidate existing tokens
        const result = await User.updateOne(
            {
                _id: user._id,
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
            }
        );

        // Handle concurrent password or account changes
        if (result.modifiedCount !== 1) {
            return res.status(409).json({
                success: false,
                message: "Account details have changed. Please login again"
            });
        }

        // Clear authentication cookies
        const cookieOptions = {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/"
        };

        res.clearCookie("token", cookieOptions);
        res.clearCookie("refreshToken", cookieOptions);

        return res.status(200).json({
            success: true,
            message: "Password changed successfully. Please login again"
        });

    } catch (error) {
        console.error(
            "ChangePassword error:",
            error.name
        );

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};
