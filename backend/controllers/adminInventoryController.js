import mongoose from "mongoose";
import Product from "../models/productModel.js";
import ProductVariant from "../models/productVariantModel.js";
import InventoryTransaction from "../models/inventoryTransactionModel.js";
import { recordStock } from "./inventoryController.js";
import {
  handle,
  ok,
  fail,
  fields,
  money,
  transaction,
  editable,
  refreshProductSummary,
  id,
} from "../services/productSummaryService.js";

const STATUSES = ["Draft", "Active", "Inactive", "Archived"];
const TYPES = [
  "OpeningStock",
  "StockIn",
  "StockOut",
  "OrderReserved",
  "ReservationReleased",
  "OrderCompleted",
  "OrderReturned",
  "Damaged",
  "ManualAdjustment",
];
const oid = (value) => new mongoose.Types.ObjectId(id(value));
const integer = (value, fallback, max, name) => {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value))
    fail(`Invalid ${name}`);
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1 || n > max) fail(`Invalid ${name}`);
  return n;
};
const choice = (value, allowed, name) => {
  if (value !== undefined && !allowed.includes(value)) fail(`Invalid ${name}`);
  return value;
};
const searchRegex = (value) => {
  if (value === undefined) return null;
  if (typeof value !== "string" || value.length > 100) fail("Invalid search");
  return value.trim()
    ? new RegExp(value.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
    : null;
};
const pagination = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
  hasNextPage: page * limit < total,
  hasPreviousPage: page > 1,
});
const productProjection = {
  productName: 1,
  productCode: 1,
  productType: 1,
  productStatus: 1,
  productCategory: 1,
  productBrand: 1,
  productImages: 1,
};
const productLookup = () => ({
  $lookup: {
    from: Product.collection.name,
    localField: "productId",
    foreignField: "_id",
    pipeline: [{ $project: productProjection }],
    as: "product",
  },
});
const inventoryPipeline = (q) => {
  const match = {},
    parent = {};
  const ps = choice(q.productStatus, STATUSES, "productStatus");
  const vs = choice(q.variantStatus, STATUSES, "variantStatus");
  const pt = choice(q.productType, ["Simple", "Variable"], "productType");
  const stock = choice(
    q.stockStatus,
    ["InStock", "LowStock", "OutOfStock"],
    "stockStatus",
  );
  if (vs) match.variantStatus = vs;
  else if (ps !== "Archived") match.variantStatus = { $ne: "Archived" };
  if (ps) parent["product.productStatus"] = ps;
  else if (vs !== "Archived")
    parent["product.productStatus"] = { $ne: "Archived" };
  if (pt) parent["product.productType"] = pt;
  if (q.categoryId !== undefined)
    parent["product.productCategory"] = oid(q.categoryId);
  if (q.brandId !== undefined) parent["product.productBrand"] = oid(q.brandId);
  const regex = searchRegex(q.search);
  if (regex)
    parent.$or = [
      "product.productName",
      "product.productCode",
      "variantSKU",
      "variantBarcode",
      "variantName",
    ].map((k) => ({ [k]: regex }));
  return [
    { $match: match },
    {
      $project: {
        productId: 1,
        variantSKU: 1,
        variantBarcode: 1,
        variantName: 1,
        variantAttributes: 1,
        variantImages: 1,
        variantStatus: 1,
        variantStock: 1,
        variantReservedStock: 1,
        variantLowStockThreshold: 1,
        isDefaultVariant: 1,
        updatedAt: 1,
      },
    },
    productLookup(),
    { $unwind: "$product" },
    { $match: parent },
    {
      $set: {
        variantAvailableStock: {
          $subtract: ["$variantStock", "$variantReservedStock"],
        },
      },
    },
    {
      $set: {
        stockStatus: {
          $switch: {
            branches: [
              {
                case: { $eq: ["$variantAvailableStock", 0] },
                then: "OutOfStock",
              },
              {
                case: {
                  $lte: ["$variantAvailableStock", "$variantLowStockThreshold"],
                },
                then: "LowStock",
              },
            ],
            default: "InStock",
          },
        },
        canAdjust: {
          $and: [
            { $ne: ["$variantStatus", "Archived"] },
            { $ne: ["$product.productStatus", "Archived"] },
          ],
        },
      },
    },
    ...(stock ? [{ $match: { stockStatus: stock } }] : []),
  ];
};

export const getAllInventory = handle(async (req, res) => {
  const q = req.query;
  const page = integer(q.page, 1, 100000, "page"),
    limit = integer(q.limit, 20, 100, "limit");
  const sorts = {
    latest: { updatedAt: -1, _id: -1 },
    oldest: { updatedAt: 1, _id: 1 },
    name: { "product.productName": 1, _id: 1 },
    stockLow: { variantAvailableStock: 1, _id: 1 },
    stockHigh: { variantAvailableStock: -1, _id: 1 },
  };
  const sort = choice(q.sort, Object.keys(sorts), "sort") || "latest";
  const [result] = await ProductVariant.aggregate([
    ...inventoryPipeline(q),
    {
      $facet: {
        items: [
          { $sort: sorts[sort] },
          { $skip: (page - 1) * limit },
          { $limit: limit },
        ],
        count: [{ $count: "total" }],
      },
    },
  ]);
  return ok(res, {
    items: result.items,
    pagination: pagination(page, limit, result.count[0]?.total || 0),
  });
});

export const getInventoryStats = handle(async (req, res) => {
  const sumStatus = (status) => ({
    $sum: { $cond: [{ $eq: ["$stockStatus", status] }, 1, 0] },
  });
  const [result] = await ProductVariant.aggregate([
    ...inventoryPipeline({}),
    {
      $group: {
        _id: null,
        totalSKUs: { $sum: 1 },
        physicalStock: { $sum: "$variantStock" },
        reservedStock: { $sum: "$variantReservedStock" },
        availableStock: { $sum: "$variantAvailableStock" },
        sellableStock: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$variantStatus", "Active"] },
                  { $eq: ["$product.productStatus", "Active"] },
                ],
              },
              "$variantAvailableStock",
              0,
            ],
          },
        },
        inStockSKUs: sumStatus("InStock"),
        lowStockSKUs: sumStatus("LowStock"),
        outOfStockSKUs: sumStatus("OutOfStock"),
      },
    },
    { $project: { _id: 0 } },
  ]);
  return ok(
    res,
    result || {
      totalSKUs: 0,
      physicalStock: 0,
      reservedStock: 0,
      availableStock: 0,
      sellableStock: 0,
      inStockSKUs: 0,
      lowStockSKUs: 0,
      outOfStockSKUs: 0,
    },
  );
});

// Calendar dates are interpreted in IST; endDate is inclusive.
const dateIST = (value, name) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    fail(`Invalid ${name}`);
  const utc = new Date(`${value}T00:00:00.000Z`);
  if (
    !Number.isFinite(utc.getTime()) ||
    utc.toISOString().slice(0, 10) !== value
  )
    fail(`Invalid ${name}`);
  return new Date(utc.getTime() - 330 * 60000);
};
export const getGlobalInventoryHistory = handle(async (req, res) => {
  const q = req.query,
    f = {};
  const page = integer(q.page, 1, 100000, "page"),
    limit = integer(q.limit, 20, 100, "limit");
  for (const k of ["productId", "variantId", "performedBy", "orderId"])
    if (q[k] !== undefined) f[k] = oid(q[k]);
  if (q.transactionType !== undefined)
    f.transactionType = choice(q.transactionType, TYPES, "transactionType");
  const start =
    q.startDate === undefined ? null : dateIST(q.startDate, "startDate");
  const end = q.endDate === undefined ? null : dateIST(q.endDate, "endDate");
  if (start && end && start > end) fail("startDate cannot be after endDate");
  if (start || end) {
    f.createdAt = {};
    if (start) f.createdAt.$gte = start;
    if (end) f.createdAt.$lt = new Date(end.getTime() + 86400000);
  }
  const regex = searchRegex(q.search);
  const pipeline = [
    { $match: f },
    productLookup(),
    { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: ProductVariant.collection.name,
        localField: "variantId",
        foreignField: "_id",
        pipeline: [
          {
            $project: {
              variantSKU: 1,
              variantBarcode: 1,
              variantName: 1,
              variantAttributes: 1,
            },
          },
        ],
        as: "variant",
      },
    },
    { $unwind: { path: "$variant", preserveNullAndEmptyArrays: true } },
  ];
  if (regex)
    pipeline.push({
      $match: {
        $or: [
          "product.productName",
          "product.productCode",
          "variant.variantSKU",
          "variant.variantBarcode",
          "variant.variantName",
          "transactionReason",
        ].map((k) => ({ [k]: regex })),
      },
    });
  const [result] = await InventoryTransaction.aggregate([
    ...pipeline,
    {
      $facet: {
        count: [{ $count: "total" }],
        items: [
          { $sort: { createdAt: -1, _id: -1 } },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $lookup: {
              from: mongoose.model("User").collection.name,
              localField: "performedBy",
              foreignField: "_id",
              pipeline: [{ $project: { userName: 1 } }],
              as: "actor",
            },
          },
          { $unwind: { path: "$actor", preserveNullAndEmptyArrays: true } },
          {
            $set: {
              previousAvailableStock: {
                $subtract: ["$previousStock", "$previousReservedStock"],
              },
              newAvailableStock: {
                $subtract: ["$newStock", "$newReservedStock"],
              },
              availableStockChange: {
                $subtract: ["$stockChange", "$reservedStockChange"],
              },
            },
          },
          { $project: { __v: 0, idempotencyKey: 0 } },
        ],
      },
    },
  ]);
  return ok(res, {
    items: result.items,
    pagination: pagination(page, limit, result.count[0]?.total || 0),
  });
});

// Each row has its own stable idempotency key, shared with the single-adjustment namespace.
export const bulkAdjustStock = handle(async (req, res) => {
  fields(req.body, ["items"]);
  if (
    !Array.isArray(req.body.items) ||
    !req.body.items.length ||
    req.body.items.length > 50
  )
    fail("Provide 1 to 50 adjustments");
  const seen = new Set();
  const items = req.body.items.map((row) => {
    fields(row, [
      "productId",
      "variantId",
      "stockChange",
      "reason",
      "idempotencyKey",
    ]);
    const productId = oid(row.productId),
      variantId = oid(row.variantId);
    if (seen.has(String(variantId))) fail("Duplicate variant in batch");
    seen.add(String(variantId));
    if (
      !Number.isSafeInteger(row.stockChange) ||
      !row.stockChange ||
      typeof row.reason !== "string" ||
      !row.reason.trim() ||
      row.reason.length > 500 ||
      typeof row.idempotencyKey !== "string" ||
      !row.idempotencyKey.trim() ||
      row.idempotencyKey.length > 120
    )
      fail("Invalid adjustment");
    return {
      productId,
      variantId,
      change: row.stockChange,
      reason: row.reason.trim(),
      key: `manual:${variantId}:${row.idempotencyKey.trim()}`,
    };
  });
  const records = await transaction(async (session) => {
    const products = new Map(),
      results = [];
    for (const row of items) {
      const old = await InventoryTransaction.findOne({
        idempotencyKey: row.key,
      }).session(session);
      if (old) {
        if (
          String(old.productId) !== String(row.productId) ||
          String(old.variantId) !== String(row.variantId) ||
          old.transactionType !== "ManualAdjustment" ||
          old.stockChange !== row.change ||
          old.transactionReason !== row.reason ||
          String(old.performedBy) !== String(req.user._id)
        )
          fail("Idempotency key already used", 409);
        results.push(old);
        continue;
      }
      let p = products.get(String(row.productId));
      if (!p) {
        p = await Product.findById(row.productId).session(session);
        editable(p);
        products.set(String(row.productId), p);
      }
      const v = await ProductVariant.findOne({
        _id: row.variantId,
        productId: row.productId,
      }).session(session);
      if (!v) fail("Variant not found", 404);
      if (v.variantStatus === "Archived")
        fail("Archived variant is read-only", 409);
      const previousStock = v.variantStock;
      v.variantStock = money(previousStock + row.change, "stock");
      if (v.variantStock < v.variantReservedStock)
        fail("Stock cannot be below reserved stock", 409);
      v.updatedBy = req.user._id;
      await v.save({ session });
      results.push(
        await recordStock({
          p,
          v,
          previousStock,
          change: row.change,
          type: "ManualAdjustment",
          reason: row.reason,
          key: row.key,
          actor: req.user._id,
          session,
        }),
      );
    }
    for (const p of products.values()) {
      p.updatedBy = req.user._id;
      await refreshProductSummary(p, session);
    }
    return results;
  });
  return ok(res, { items: records, total: records.length });
});
