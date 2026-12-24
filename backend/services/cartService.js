import { Types } from "mongoose";
import Product from "../models/productModel.js";
import Variant from "../models/productVariantModel.js";
import { buildPublicProductStages, buildMatchingVariantStages, parseCustomerCatalogQuery } from "../controllers/customerProductController.js";
import { resolveProductImages } from "./productImageResolverService.js";

export function fail(message, status = 400) {
  throw Object.assign(new Error(message), { cartStatus: status });
}
function id(value) {
  if (typeof value !== "string" || !/^[a-f0-9]{24}$/i.test(value)) fail("Invalid variant ID.");
  return value.toLowerCase();
}
function qty(n) {
  if (!Number.isSafeInteger(n) || n < 1) fail("Enter a positive whole quantity.");
  return n;
}
function check(lines) {
  if (!Array.isArray(lines) || lines.length > 50) fail("A cart can hold up to 50 different variants.");
  const seen = new Set();
  return lines.map(line => {
    const variantId = id(line?.variantId);
    if (seen.has(variantId)) fail("Duplicate cart item.");
    seen.add(variantId);
    return { variantId, quantity: qty(line.quantity) };
  });
}

// The same visibility and reserved-stock rules as the public catalogue.
// Keep image fields in the existing final inclusion projections.
function withImages(stages, fields) {
  const projection = stages.at(-1).$project;
  if (!projection) throw new Error("Unexpected catalogue projection");
  Object.assign(projection, fields);
  return stages;
}

export async function loadSkus(ids) {
  if (!ids.length) return new Map();
  const filters = await parseCustomerCatalogQuery({});
  const rows = await Variant.aggregate([
    { $match: { _id: { $in: ids.map(value => new Types.ObjectId(value)) } } },
    ...withImages(buildMatchingVariantStages(filters), { variantImages: 1 }),
    { $lookup: {
      from: Product.collection.name, localField: "productId", foreignField: "_id",
      pipeline: withImages(buildPublicProductStages(filters), {
        productImages: 1, productAttributeImages: 1, productImageAttributePriority: 1,
      }), as: "product",
    } },
    { $unwind: "$product" },
  ]).option({ maxTimeMS: 12000 });
  const result = new Map();
  for (const v of rows) {
    const p = v.product;
    if (![v.variantSellingPrice,v.variantMRP,v.availableStock].every(Number.isSafeInteger)) continue;
    const gallery = resolveProductImages(p, v);
    result.set(String(v._id), {
      productId: String(p._id), slug: p.productSlug, name: p.productName,
      sku: v.variantSKU, image: gallery.primaryImage?.url || gallery.images?.[0]?.url || "",
      options: (v.variantAttributes || []).map(a => String(a.value ?? "")).filter(Boolean).join(" · ") || v.variantName || "",
      stock: v.availableStock, price: v.variantSellingPrice, mrp: v.variantMRP,
    });
  }
  return result;
}

export async function calculate(current, action, lookup = loadSkus) {
  let lines = check(current);
  const { type, variantId, quantity } = action || {};
  let changed;
  if (type === "clear") lines = [];
  else if (type === "merge") {
    // A retried login should never double a guest quantity.
    for (const incoming of check(action.lines)) {
      const found = lines.find(line => line.variantId === incoming.variantId);
      if (found) found.quantity = Math.max(found.quantity, incoming.quantity);
      else lines.push(incoming);
    }
  } else if (type !== "read") {
    changed = id(variantId);
    const found = lines.find(line => line.variantId === changed);
    if (type === "remove") lines = lines.filter(line => line !== found);
    else if (type === "add") {
      if (found) found.quantity = qty(found.quantity + qty(quantity));
      else lines.push({ variantId: changed, quantity: qty(quantity) });
    } else if (type === "set" && found) found.quantity = qty(quantity);
    else fail("Invalid cart action or missing item.");
  }
  lines = check(lines);
  const skus = await lookup(lines.map(line => line.variantId));
  let count = 0, subtotal = 0, savings = 0;
  const items = lines.map(line => {
    const sku = skus.get(line.variantId);
    const available = Boolean(sku && sku.stock >= line.quantity);
    if (line.variantId === changed && !available)
      fail(sku?.stock ? "Only " + sku.stock + " available, including items in your cart." : "This item is unavailable.", 422);
    const total = available ? line.quantity * sku.price : 0;
    count += line.quantity;
    subtotal += total;
    if (available) savings += (sku.mrp - sku.price) * line.quantity;
    if (![count,subtotal,savings].every(Number.isSafeInteger)) fail("Cart total exceeds the supported range.");
    return { ...line, ...sku, available, total };
  });
  return { lines, items, count, subtotal, savings };
}
