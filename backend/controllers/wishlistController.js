import { Types } from "mongoose";
import Wishlist from "../models/wishlistModel.js";
import Product from "../models/productModel.js";
import {
  parseCustomerCatalogQuery, buildPublicCatalogPipeline, toProductCard,
} from "./customerProductController.js";

function ids(values) {
  if (!Array.isArray(values) || values.length > 48 ||
      values.some(v => typeof v !== "string" || !/^[a-f\d]{24}$/i.test(v))) {
    throw Object.assign(new Error("Expected up to 48 product IDs"), { statusCode: 400 });
  }
  return [...new Set(values.map(v => v.toLowerCase()))].map(v => new Types.ObjectId(v));
}

// Reuse the storefront's visibility rules and selected SKU for display only.
async function visibleProducts(values) {
  if (!values.length) return [];
  const filters = await parseCustomerCatalogQuery({ limit: String(values.length) });
  const rows = await Product.aggregate([
    { $match: { _id: { $in: values } } },
    ...buildPublicCatalogPipeline(filters),
  ]).option({ maxTimeMS: 15000 });
  return rows.map(toProductCard).filter(Boolean);
}

const route = fn => async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const data = await fn(req);
    res.json({ success: true, data });
  } catch (error) {
    const status = [400,404].includes(error.statusCode) ? error.statusCode : 500;
    if (status === 500) console.error("Wishlist error", error.name, error.code);
    res.status(status).json({ success: false, message: status === 500
      ? "Unable to update wishlist. Please retry." : error.message });
  }
};

const result = doc => ({ productIds: doc?.productIds || [] });
async function update(req, change, upsert = false) {
  const filter = { _id: req.user._id };
  try {
    return result(await Wishlist.findOneAndUpdate(filter, change, { new: true, upsert }).lean());
  } catch (e) {
    // Two first saves can race to insert the same customer's document.
    if (!upsert || e.code !== 11000) throw e;
    return result(await Wishlist.findOneAndUpdate(filter, change, { new: true }).lean());
  }
}

export const resolveProducts = route(async req => ({
  items: await visibleProducts(ids(req.body?.productIds)),
}));
export const getWishlist = route(async req =>
  result(await Wishlist.findById(req.user._id).lean()));
export const addProduct = route(async req => {
  const values = ids([req.params.productId]);
  if (!(await visibleProducts(values)).length)
    throw Object.assign(new Error("Product unavailable"), { statusCode: 404 });
  return update(req, { $addToSet: { productIds: values[0] } }, true);
});
export const mergeWishlist = route(async req => {
  const values = ids(req.body?.productIds);
  const visible = new Set((await visibleProducts(values)).map(p => String(p._id)));
  const accepted = values.filter(id => visible.has(String(id)));
  const saved = await update(req, { $addToSet: { productIds: { $each: accepted } } }, true);
  return { ...saved, skipped: values.length - accepted.length };
});
export const removeProduct = route(req =>
  update(req, { $pull: { productIds: ids([req.params.productId])[0] } }));
export const clearWishlist = route(req => update(req, { $set: { productIds: [] } }));
