import { rateLimit } from "express-rate-limit";


export const adminContactSendLimiter = rateLimit({

    windowMs: 60 * 60 * 1000,

    limit: 20,

    standardHeaders: true,

    legacyHeaders: false,

    keyGenerator: (req) =>
        `contact-send:${req.user._id}`,

    message: {
        success: false,
        message: "Too many OTP requests"
    }

});


export const adminContactVerifyLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 15,

    standardHeaders: true,

    legacyHeaders: false,

    keyGenerator: (req) =>
        `contact-verify:${req.user._id}`,

    message: {
        success: false,
        message: "Too many verification attempts"
    }

});