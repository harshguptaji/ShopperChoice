import rateLimit from "express-rate-limit";

export const contactChangeSendLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,

  limit: 10,

  standardHeaders: true,
  legacyHeaders: false,

  keyGenerator: (req) => {
    return `contact-change-send:${req.user._id}`;
  },

  message: {
    success: false,
    message: "Too many OTP requests. Please try again later",
  },
});

export const contactChangeVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 15,

  standardHeaders: true,
  legacyHeaders: false,

  keyGenerator: (req) => {
    return `contact-change-verify:${req.user._id}`;
  },

  message: {
    success: false,
    message: "Too many verification attempts. Please try again later",
  },
});