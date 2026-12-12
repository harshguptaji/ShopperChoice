
import { rateLimit } from "express-rate-limit";


// Maximum one send request per minute per user

export const mobileOTPSendLimiter = rateLimit({

    windowMs: 60 * 1000,

    limit: 1,

    keyGenerator: (req) => {
        return req.user._id.toString();
    },

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {
        success: false,
        message: "Please wait 60 seconds before requesting another OTP"
    }
});


// Maximum five send requests per hour per user

export const mobileOTPHourlyLimiter = rateLimit({

    windowMs: 60 * 60 * 1000,

    limit: 5,

    keyGenerator: (req) => {
        return req.user._id.toString();
    },

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {
        success: false,
        message: "OTP request limit reached. Please try again later"
    }
});


// Maximum ten verification requests per 15 minutes

export const mobileOTPVerifyLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    keyGenerator: (req) => {
        return req.user._id.toString();
    },

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many verification attempts"
    }
});
