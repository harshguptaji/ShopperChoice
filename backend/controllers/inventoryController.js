import InventoryTransaction from "../models/inventoryTransactionModel.js";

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
  id,
} from "../services/productSummaryService.js";

export async function recordStock({
  p,
  v,
  previousStock,
  change,
  type,
  reason,
  key,
  actor,
  session,
}) {
  if (!change) return;
  await InventoryTransaction.create(
    [
      {
        productId: p._id,
        variantId: v._id,
        transactionType: type,
        quantity: Math.abs(change),
        stockChange: change,
        reservedStockChange: 0,
        previousStock,
        newStock: v.variantStock,
        previousReservedStock: v.variantReservedStock,
        newReservedStock: v.variantReservedStock,
        transactionReason: reason,
        idempotencyKey: key,
        performedBy: actor,
        performedByType: "Staff",
      },
    ],
    { session },
  );
}

export const adjustStock = handle(async (req, res) => {
  fields(req.body, ["stockChange", "reason", "idempotencyKey"]);
  const { stockChange, reason, idempotencyKey } = req.body;
  if (
    !Number.isSafeInteger(stockChange) ||
    !stockChange ||
    typeof reason !== "string" ||
    !reason.trim() ||
    reason.length > 500 ||
    typeof idempotencyKey !== "string" ||
    !idempotencyKey.trim() ||
    idempotencyKey.length > 120
  )
    fail("Invalid adjustment");
  const key = `manual:${id(req.params.variantId)}:${idempotencyKey}`;
  const result = await transaction(async (s) => {
    const p = await product(req, s);
    editable(p);
    const v = await variant(req, s);
    const old = await InventoryTransaction.findOne({
      idempotencyKey: key,
    }).session(s);
    if (old) {
      if (
        old.stockChange !== stockChange ||
        old.transactionReason !== reason.trim() ||
        String(old.performedBy) !== String(req.user._id)
      )
        fail("Idempotency key already used", 409);
      return old;
    }
    if (v.variantStatus === "Archived") fail("Archived variant");
    const previousStock = v.variantStock;
    v.variantStock = money(previousStock + stockChange, "stock");
    if (v.variantStock < v.variantReservedStock)
      fail("Stock cannot be below reserved stock");
    v.updatedBy = req.user._id;
    await v.save({ session: s });
    await recordStock({
      p,
      v,
      previousStock,
      change: stockChange,
      type: "ManualAdjustment",
      reason: reason.trim(),
      key,
      actor: req.user._id,
      session: s,
    });
    await refreshProductSummary(p, s);
    return InventoryTransaction.findOne({ idempotencyKey: key }).session(s);
  });
  ok(res, result);
});

export const getInventoryHistory = handle(async (req, res) => {
  const p = await product(req);
  const page = Number(req.query.page ?? 1),
    limit = Number(req.query.limit ?? 20);
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  )
    fail("Invalid pagination");
  const f = { productId: p._id };
  if (req.query.variantId) f.variantId = id(req.query.variantId);
  const [items, total] = await Promise.all([
    InventoryTransaction.find(f)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    InventoryTransaction.countDocuments(f),
  ]);
  ok(res, {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});
