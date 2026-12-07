import User from "../models/userModel.js";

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