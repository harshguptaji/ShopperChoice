import User from "../models/userModel.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

// Register User
export const registerUser = async (req, res) => {
    try {
        const { userName, userEmail, userMobile, userPassword } = req.body;

        // Check if the user already exists
        const existingUser = await User.findOne({ $or: [{ userEmail }, { userMobile }] });
        if (existingUser) {
            return res.status(400).json({ message: "User already exists" });
        }

        // Create a new user
        const newUser = new User({
            userName,
            userEmail,
            userMobile,
            userPassword
        });

        // Save the user to the database
        await newUser.save();

        res.status(201).json({ message: "User registered successfully" });
    } catch (error) {
        console.error("Error registering user:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// Login User
export const loginUser = async (req, res, next) => {
  try {
    let { userEmail, userPassword } = req.body;

    if (!userEmail || !userPassword) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // userEmail = userEmail.trim().toLowerCase();

    const user = await User.findOne({userEmail}).select("+userPassword");

    if(!user){
        return res.status(401).json({
            success: false,
            message: "User Not Found"
        })
    }

    const storedPassword = user.userPassword;

    const passwordMatches = await bcrypt.compare(userPassword,storedPassword);

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid password",
      });
    }

    if (user.status == "Blocked") {
      return res.status(403).json({
        success: false,
        message: "Unable to access this account, Contact support for assistance"
      });
    }

    const token = jwt.sign(
      {
        role: user.userRole,
        id: user._id,
      },
      process.env.JWT_ACCESS_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRE
      }
    );
    const isProduction = process.env.NODE_ENV === "production";

    res.cookie("token", token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? "none" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
    });

    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      user: {
        id: user._id,
        name: user.userName,
        email: user.userEmail,
        mobile: user.userMobile,
        role: user.userRole,
        coinBalance: user.coinBalance,
        status: user.userStatus,
      },
      // token: token,
    });
  } catch (error) {
    next(error);
  }
};

export const getCurrentUser = async (req,res,next) => {
  try {
    return res.status(200).json({
      success: true,

      user: {
        id: req.user._id,
        userName: req.user.userName,
        userMobile: req.user.userMobile,
        coinBalance: req.user.coinBalance,
        userStatus: req.user.userStatus,
        isEmailVerified: req.user.isEmailVerified,
        isMobileVerified: req.user.isMobileVerified,
        referalCode: req.user.referalCode,
        userEmail: req.user.userEmail,
        userRole: req.user.userRole
      },
    });
  } catch (error) {
    next(error);
  }
};