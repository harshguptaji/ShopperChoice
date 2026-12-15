import ProductVariant from "../models/productVariantModel.js";
import { randomBytes } from "node:crypto";


import {
  getProductCategory,
  validateVariantConfiguration,
  validateVariantAttributes,
} from "../services/productValidationService.js";


import {
  handle,
  ok,
  fail,
  fields,
  money,
  transaction,
  product,
  variant,
  editable,
  refreshProductSummary,
  safeVariant,
  costAllowed,
} from "../services/productSummaryService.js";

import { recordStock } from "./inventoryController.js";


const keys = [
  "variantSKU",
  "variantBarcode",
  "variantName",
  "variantMRP",
  "variantSellingPrice",
  "variantCostPrice",
  "variantLowStockThreshold",
  "variantShipping",
];

// Apply request body to variant object with validation
function apply(v, b, req) {
  for (const k of keys) {
    if (!Object.hasOwn(b, k)) continue;
    let x = b[k];
    if (k === "variantCostPrice") {
      if (!costAllowed(req)) fail("Purchase cost permission required", 403);
      if (x !== null) money(x, k);
    } else if (
      [
        "variantMRP",
        "variantSellingPrice",
        "variantLowStockThreshold",
      ].includes(k)
    )
      money(x, k, k === "variantLowStockThreshold" ? 0 : 1);
    else if (k === "variantShipping") {
      fields(x, ["weightInGrams", "lengthInCM", "widthInCM", "heightInCM"]);
      for (const [a, n] of Object.entries(x)) {
        if (
          typeof n !== "number" ||
          !Number.isFinite(n) ||
          n < 0 ||
          (a === "weightInGrams" && !Number.isSafeInteger(n))
        )
          fail("Invalid shipping");
      }
      x = { ...v.variantShipping?.toObject?.(), ...x };
    } else if (k === "variantBarcode" && (x === null || x === ""))
      x = undefined;
    else {
      if (typeof x !== "string") fail(`Invalid ${k}`);
      x = x.trim();
      if (k === "variantSKU") {
        x = x.toUpperCase();
        if (!/^[A-Z0-9_-]{3,100}$/.test(x)) fail("Invalid SKU");
      }
    }
    v[k] = x;
  }
  if (v.variantSellingPrice > v.variantMRP) fail("Selling price exceeds MRP");
}

// Add Variant
export const addVariant = handle(async (req, res) => {
  fields(req.body, [
    ...keys,
    "variantAttributes",
    "variantStock",
    "variantStatus",
  ]);
  const result = await transaction(async (s) => {
    const p = await product(req, s);
    editable(p);
    if (p.productType !== "Variable")
      fail("Cannot add variants to Simple product");
    if (
      (await ProductVariant.countDocuments({ productId: p._id }).session(s)) >=
      200
    )
      fail("Variant limit reached");
    const { mappingMap } = await getProductCategory(
      String(p.productCategory),
      true,
      s,
    );
    const dims = validateVariantConfiguration(
      p.productType,
      p.productVariantAttributes.map(String),
      mappingMap,
    );
    const status =
      req.body.variantStatus ??
      (p.productStatus === "Active" ? "Active" : "Draft");
    if (!["Active", "Draft", "Inactive"].includes(status))
      fail("Invalid status");
    const v = new ProductVariant({
      productId: p._id,
      variantSKU: `${p.productCode}-${randomBytes(6).toString("hex").toUpperCase()}`,
      variantAttributes: validateVariantAttributes(
        req.body.variantAttributes,
        dims,
        mappingMap,
      ),
      variantStatus: status,
      variantStock: money(req.body.variantStock ?? 0, "stock"),
      variantReservedStock: 0,
      isDefaultVariant: false,
      createdBy: req.user._id,
    });
    apply(v, req.body, req);
    await v.save({ session: s });
    await recordStock({
      p,
      v,
      previousStock: 0,
      change: v.variantStock,
      type: "OpeningStock",
      reason: "New variant",
      key: `opening-stock:${v._id}`,
      actor: req.user._id,
      session: s,
    });
    await refreshProductSummary(p, s);
    return safeVariant(v);
  });
  ok(res, result, 201);
});


// Edit Variant
export const editVariant = handle(async (req, res) => {
  fields(req.body, keys);
  const result = await transaction(async (s) => {
    const p = await product(req, s);
    editable(p);
    const v = await variant(req, s);
    if (v.variantStatus === "Archived") fail("Archived variant");
    apply(v, req.body, req);
    v.updatedBy = req.user._id;
    await v.save({ session: s });
    await refreshProductSummary(p, s);
    return safeVariant(v);
  });
  ok(res, result);
});

// Update Variant Status
export const updateVariantStatus = handle(async (req, res) => {
  fields(req.body, ["variantStatus"]);
  const status = req.body.variantStatus;
  if (!["Draft", "Active", "Inactive", "Archived"].includes(status))
    fail("Invalid status");
  const result = await transaction(async (s) => {
    const p = await product(req, s);
    editable(p);
    const v = await variant(req, s);
    if (v.variantStatus === "Archived") fail("Archived variant");
    if (
      status === "Archived" &&
      (v.variantStock || v.variantReservedStock || v.isDefaultVariant)
    )
      fail("Archive requires zero stock and non-default variant");
    if (
      status !== "Active" &&
      v.isDefaultVariant &&
      p.productStatus === "Active"
    )
      fail("Select another active default first");
    if (status === "Active") {
      const { mappingMap } = await getProductCategory(
        String(p.productCategory),
        true,
        s,
      );
      const dims = validateVariantConfiguration(
        p.productType,
        p.productVariantAttributes.map(String),
        mappingMap,
      );
      validateVariantAttributes(
        v.variantAttributes.map((x) => x.toObject()),
        dims,
        mappingMap,
      );
    }
    v.variantStatus = status;
    v.updatedBy = req.user._id;
    await v.save({ session: s });
    await refreshProductSummary(p, s);
    return safeVariant(v);
  });
  ok(res, result);
});

// Set Default Variant
export const setDefaultVariant = handle(async (req, res) => {
  const result = await transaction(async (s) => {
    const p = await product(req, s);
    editable(p);
    const v = await variant(req, s);
    if (v.variantStatus !== "Active") fail("Default must be active");
    await ProductVariant.updateMany(
      { productId: p._id, isDefaultVariant: true, _id: { $ne: v._id } },
      {
        $set: { isDefaultVariant: false, updatedBy: req.user._id },
        $inc: { __v: 1 },
      },
      { session: s },
    );
    v.isDefaultVariant = true;
    v.updatedBy = req.user._id;
    await v.save({ session: s });
    await refreshProductSummary(p, s);
    return safeVariant(v);
  });
  ok(res, result);
});
