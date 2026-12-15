import mongoose from "mongoose";
import Product from "../models/productModel.js";
import ProductVariant from "../models/productVariantModel.js";
import { productError, normalizeId } from "./productValidationService.js";
export const fail = productError;
export const id = normalizeId;
export const money = (v, name, min = 0) => {
  if (!Number.isSafeInteger(v) || v < min) fail(`Invalid ${name}`);
  return v;
};
export const fields = (body, allowed) => {
  if (!body || typeof body !== "object" || Array.isArray(body))
    fail("Invalid body");
  for (const k of Object.keys(body))
    if (!allowed.includes(k)) fail(`Unsupported field: ${k}`);
};
export const costAllowed = (req) =>
  req.user.userRole.some((r) => ["Admin", "SubAdmin", "Financial"].includes(r));
export const safeVariant = (v) => {
  const x = v.toObject ? v.toObject() : { ...v };
  delete x.variantCostPrice;
  return x;
};
export const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (e.statusCode)
      return res
        .status(e.statusCode)
        .json({ success: false, message: e.message });
    if (e.code === 11000 || e.name === "VersionError")
      return res
        .status(409)
        .json({
          success: false,
          message: "Duplicate value or concurrent update",
        });
    if (["ValidationError", "CastError"].includes(e.name))
      return res.status(400).json({ success: false, message: e.message });
    console.error(e);
    return res
      .status(500)
      .json({
        success: false,
        message: "Product operation failed; verify state before retrying",
      });
  }
};
export const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });
export async function transaction(fn) {
  const s = await mongoose.startSession();
  try {
    return await s.withTransaction(() => fn(s), {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
    });
  } finally {
    await s.endSession();
  }
}
export async function product(req, s = null) {
  const p = await Product.findById(id(req.params.productId)).session(s);
  if (!p) fail("Product not found", 404);
  return p;
}
export async function variant(req, s = null) {
  const v = await ProductVariant.findOne({
    _id: id(req.params.variantId),
    productId: id(req.params.productId),
  }).session(s);
  if (!v) fail("Variant not found", 404);
  return v;
}
export function editable(p) {
  if (p.productStatus === "Archived")
    fail("Archived product is read-only", 409);
}
export async function refreshProductSummary(p, s) {
  const vs = await ProductVariant.find({
    productId: p._id,
    variantStatus: { $ne: "Archived" },
  }).session(s);
  const a = vs.filter((v) => v.variantStatus === "Active");
  const sum = (arr, f) => arr.reduce((n, v) => n + f(v), 0);
  const range = (k, fn) => (a.length ? fn(...a.map((v) => v[k])) : 0);
  Object.assign(p, {
    productTotalVariants: vs.length,
    productTotalStock: sum(vs, (v) => v.variantStock),
    productAvailableStock: sum(
      a,
      (v) => v.variantStock - v.variantReservedStock,
    ),
    productMinMRP: range("variantMRP", Math.min),
    productMaxMRP: range("variantMRP", Math.max),
    productMinPrice: range("variantSellingPrice", Math.min),
    productMaxPrice: range("variantSellingPrice", Math.max),
    productMaxDiscount: a.length
      ? Number(
          Math.max(
            ...a.map(
              (v) =>
                (100 * (v.variantMRP - v.variantSellingPrice)) / v.variantMRP,
            ),
          ).toFixed(2),
        )
      : 0,
  });
  p.productInStock = p.productAvailableStock > 0;
  money(p.productTotalStock, "total stock");
  money(p.productAvailableStock, "available stock");
  if (
    p.productStatus === "Active" &&
    (!a.length || !a.some((v) => v.isDefaultVariant))
  )
    fail("Active product requires an active default variant");
  await p.save({ session: s });
  return p;
}
