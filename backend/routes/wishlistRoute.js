import express from "express";
import { rateLimit } from "express-rate-limit";
import { isAuthenticated } from "../middleware/auth.js";
import { csrfProtection } from "../middleware/csrf.js";
import {
  getWishlist, addProduct, removeProduct, clearWishlist, mergeWishlist, resolveProducts,
} from "../controllers/wishlistController.js";

const router = express.Router();
const limit = rateLimit({ windowMs: 60000, limit: 120, standardHeaders: true, legacyHeaders: false });
// Read-only catalogue lookup for guests. Never reads an account.
router.post("/resolve", limit, resolveProducts);
router.use(isAuthenticated);
router.get("/", getWishlist);
router.post("/merge", csrfProtection, limit, mergeWishlist);
router.put("/:productId", csrfProtection, limit, addProduct);
router.delete("/:productId", csrfProtection, limit, removeProduct);
router.delete("/", csrfProtection, limit, clearWishlist);
export default router;
