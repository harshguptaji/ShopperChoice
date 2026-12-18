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
  if (!session?.inTransaction())
    fail("Inventory transaction session required", 500);
  if (!Number.isSafeInteger(change)) fail("Invalid stock movement");
  if (!change) return;
  if (
    String(v.productId) !== String(p._id) ||
    previousStock + change !== v.variantStock
  )
    fail("Inconsistent inventory movement", 500);
  const [record] = await InventoryTransaction.create(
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
  return record;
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
  const key = `manual:${id(req.params.variantId)}:${idempotencyKey.trim()}`;
  const result = await transaction(async (s) => {
    const p = await product(req, s);
    const v = await variant(req, s);
    const old = await InventoryTransaction.findOne({
      idempotencyKey: key,
    }).session(s);
    if (old) {
      if (
        String(old.productId) !== String(p._id) ||
        String(old.variantId) !== String(v._id) ||
        old.transactionType !== "ManualAdjustment" ||
        old.stockChange !== stockChange ||
        old.transactionReason !== reason.trim() ||
        String(old.performedBy) !== String(req.user._id)
      )
        fail("Idempotency key already used", 409);
      return old;
    }
    editable(p);
    if (v.variantStatus === "Archived")
      fail("Archived variant is read-only", 409);
    const previousStock = v.variantStock;
    v.variantStock = money(previousStock + stockChange, "stock");
    if (v.variantStock < v.variantReservedStock)
      fail("Stock cannot be below reserved stock", 409);
    v.updatedBy = req.user._id;
    await v.save({ session: s });
    const record = await recordStock({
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
    p.updatedBy = req.user._id;
    await refreshProductSummary(p, s);
    return record;
  });
  return ok(res, result);
});

const parsePage = (value, fallback, max, name) => {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value))
    fail(`Invalid ${name}`);
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1 || n > max) fail(`Invalid ${name}`);
  return n;
};

// Date filters accept YYYY-MM-DD in UTC; endDate is inclusive.
const parseDate = (value, name) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    fail(`Invalid ${name}; use YYYY-MM-DD`);
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    fail(`Invalid ${name}`);
  return date;
};

export const getInventoryHistory = handle(async (req, res) => {
  const p = await product(req);
  const q = req.query;
  const page = parsePage(q.page, 1, 100000, "page");
  const limit = parsePage(q.limit, 20, 100, "limit");
  const f = { productId: p._id };
  if (q.variantId !== undefined) f.variantId = id(q.variantId);
  if (q.transactionType !== undefined) {
    if (!TYPES.includes(q.transactionType)) fail("Invalid transaction type");
    f.transactionType = q.transactionType;
  }
  const start =
    q.startDate === undefined ? null : parseDate(q.startDate, "startDate");
  const end = q.endDate === undefined ? null : parseDate(q.endDate, "endDate");
  if (start && end && start > end) fail("startDate cannot be after endDate");
  if (start || end) {
    f.createdAt = {};
    if (start) f.createdAt.$gte = start;
    if (end) f.createdAt.$lt = new Date(end.getTime() + 86400000);
  }
  const [items, total] = await Promise.all([
    InventoryTransaction.find(f)
      .select("-__v")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    InventoryTransaction.countDocuments(f),
  ]);
  const totalPages = Math.ceil(total / limit);
  return ok(res, {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  });
});
