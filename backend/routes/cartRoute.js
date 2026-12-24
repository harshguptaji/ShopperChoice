import express from "express";
import { rateLimit } from "express-rate-limit";
import { isAuthenticated } from "../middleware/auth.js";
import { csrfProtection } from "../middleware/csrf.js";
import Cart from "../models/cartModel.js";
import { calculate, fail } from "../services/cartService.js";

const router = express.Router();
router.use((req,res,next) => { res.set("Cache-Control","no-store"); next(); });
router.use(rateLimit({ windowMs: 60000, limit: 120, standardHeaders: true, legacyHeaders: false }));

const route = fn => async (req,res) => {
  try {
    res.json({ success: true, data: await fn(req) });
  } catch (e) {
    const status = e.code === 11000 ? 409 : e.cartStatus || 500;
    if (status === 500) console.error("Cart error", e.name, e.code);
    res.status(status).json({ success: false, message: status === 500
      ? "Unable to load the cart. Please retry."
      : status === 409 ? "Your cart changed. Refresh it before trying again." : e.message });
  }
};

// Guest calculations never access an account or write to MongoDB.
router.post("/guest", route(req => calculate(req.body?.lines, req.body?.action)));
router.use(isAuthenticated, csrfProtection);
router.get("/", route(async req => {
  const doc = await Cart.findById(req.user._id).lean();
  return { ...await calculate(doc?.lines || [], { type: "read" }), owner: String(req.user._id), revision: doc?.revision || 0 };
}));
router.post("/", route(async req => {
  const _id = req.user._id;
  const { revision, action, owner } = req.body || {};
  if (owner !== String(_id)) fail("Account changed. Reload the cart.", 403);
  if (!Number.isSafeInteger(revision) || revision < 0 || !action || action.type === "read")
    fail("Invalid cart update.");
  const doc = await Cart.findById(_id).lean();
  if ((doc?.revision || 0) !== revision) fail("Cart changed.", 409);
  const data = await calculate(doc?.lines || [], action);
  const saved = await Cart.updateOne({ _id, revision },
    { $set: { lines: data.lines, revision: revision + 1 } },
    { upsert: !doc, runValidators: true, setDefaultsOnInsert: false });
  if (!saved.matchedCount && !saved.upsertedCount) fail("Cart changed.", 409);
  return { ...data, revision: revision + 1 };
}));
export default router;
