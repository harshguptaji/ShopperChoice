import { rateLimit } from "express-rate-limit";

export const adminRoleUpdateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 15,

  standardHeaders: true,

  legacyHeaders: false,

  keyGenerator: (req) =>
    `admin-role-update:${req.user._id}`,

  message: {
    success: false,
    message: "Too many role update attempts. Please try again later",
  },
});