import mongoose from "mongoose";

// ==========================================
// INVENTORY TRANSACTION TYPES
// ==========================================

const TRANSACTION_TYPES = [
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

const ORDER_TRANSACTION_TYPES = [
  "OrderReserved",
  "ReservationReleased",
  "OrderCompleted",
  "OrderReturned",
];

// ==========================================
// INVENTORY TRANSACTION SCHEMA
// ==========================================

const inventoryTransactionSchema = new mongoose.Schema(
  {
    // ======================================
    // PRODUCT REFERENCE
    // ======================================

    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      immutable: true,
    },

    // ======================================
    // VARIANT REFERENCE
    // ======================================

    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProductVariant",
      required: true,
      immutable: true,
    },

    // ======================================
    // TRANSACTION INFORMATION
    // ======================================

    transactionType: {
      type: String,
      enum: TRANSACTION_TYPES,
      required: true,
      immutable: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
      immutable: true,
    },

    // ======================================
    // STOCK MOVEMENT
    // ======================================

    stockChange: {
      type: Number,
      required: true,
      validate: Number.isSafeInteger,
      immutable: true,
    },

    reservedStockChange: {
      type: Number,
      required: true,
      validate: Number.isSafeInteger,
      immutable: true,
    },

    // ======================================
    // PHYSICAL STOCK HISTORY
    // ======================================

    previousStock: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
      immutable: true,
    },

    newStock: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
      immutable: true,
    },

    // ======================================
    // RESERVED STOCK HISTORY
    // ======================================

    previousReservedStock: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
      immutable: true,
    },

    newReservedStock: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
      immutable: true,
    },

    // ======================================
    // ORDER REFERENCE
    // ======================================

    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
      immutable: true,
    },

    // ======================================
    // TRANSACTION REASON
    // ======================================

    transactionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
      immutable: true,
    },

    // ======================================
    // IDEMPOTENCY PROTECTION
    // ======================================

    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 1,
      maxlength: 200,
      immutable: true,
    },

    // ======================================
    // AUDIT INFORMATION
    // ======================================

    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      immutable: true,
    },

    performedByType: {
      type: String,
      enum: ["Staff", "System", "Customer"],
      required: true,
      immutable: true,
    },
  },

  // ==========================================
  // SCHEMA CONFIGURATION
  // ==========================================

  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },

    toJSON: {
      virtuals: true,

      transform: function (doc, ret) {
        delete ret.__v;

        return ret;
      },
    },

    toObject: {
      virtuals: true,
    },
  },
);

// ==========================================
// INVENTORY TRANSACTION VALIDATION
// ==========================================

inventoryTransactionSchema.pre("validate", function () {
  // ========================================
  // PHYSICAL STOCK CALCULATION
  // ========================================

  if (this.previousStock + this.stockChange !== this.newStock) {
    this.invalidate("newStock", "Invalid stock calculation");
  }

  // ========================================
  // RESERVED STOCK CALCULATION
  // ========================================

  if (
    this.previousReservedStock + this.reservedStockChange !==
    this.newReservedStock
  ) {
    this.invalidate("newReservedStock", "Invalid reserved stock calculation");
  }

  // ========================================
  // RESERVED STOCK VALIDATION
  // ========================================

  if (
    this.previousReservedStock > this.previousStock ||
    this.newReservedStock > this.newStock
  ) {
    this.invalidate(
      "newReservedStock",
      "Reserved stock cannot exceed physical stock",
    );
  }

  // ========================================
  // PREVENT EMPTY TRANSACTIONS
  // ========================================

  if (this.stockChange === 0 && this.reservedStockChange === 0) {
    this.invalidate("stockChange", "Inventory transaction must change stock");
  }

  // ========================================
  // TRANSACTION TYPE VALIDATION
  // ========================================

  const quantity = this.quantity;

  let validMovement = true;

  switch (this.transactionType) {
    // OPENING STOCK

    case "OpeningStock":
      validMovement =
        this.previousStock === 0 &&
        this.previousReservedStock === 0 &&
        this.stockChange === quantity &&
        this.reservedStockChange === 0;

      break;

    // STOCK IN

    case "StockIn":
      validMovement =
        this.stockChange === quantity && this.reservedStockChange === 0;

      break;

    // STOCK OUT

    case "StockOut":
      validMovement =
        this.stockChange === -quantity && this.reservedStockChange === 0;

      break;

    // ORDER RESERVED

    case "OrderReserved":
      validMovement =
        this.stockChange === 0 && this.reservedStockChange === quantity;

      break;

    // RESERVATION RELEASED

    case "ReservationReleased":
      validMovement =
        this.stockChange === 0 && this.reservedStockChange === -quantity;

      break;

    // ORDER COMPLETED

    case "OrderCompleted":
      validMovement =
        this.stockChange === -quantity &&
        this.reservedStockChange === -quantity;

      break;

    // ORDER RETURNED

    case "OrderReturned":
      validMovement =
        this.stockChange === quantity && this.reservedStockChange === 0;

      break;

    // DAMAGED STOCK

    case "Damaged":
      validMovement =
        this.stockChange === -quantity && this.reservedStockChange === 0;

      break;

    // MANUAL ADJUSTMENT

    case "ManualAdjustment":
      validMovement =
        Math.abs(this.stockChange) === quantity &&
        this.reservedStockChange === 0;

      break;

    default:
      validMovement = false;
  }

  if (!validMovement) {
    this.invalidate(
      "stockChange",
      `Invalid stock movement for ${this.transactionType}`,
    );
  }

  // ========================================
  // ORDER REFERENCE VALIDATION
  // ========================================

  if (ORDER_TRANSACTION_TYPES.includes(this.transactionType) && !this.orderId) {
    this.invalidate(
      "orderId",
      "Order reference is required for order transactions",
    );
  }

  // ========================================
  // TRANSACTION REASON VALIDATION
  // ========================================

  if (
    ["ManualAdjustment", "Damaged"].includes(this.transactionType) &&
    !this.transactionReason?.trim()
  ) {
    this.invalidate("transactionReason", "Transaction reason is required");
  }

  // ========================================
  // USER REFERENCE VALIDATION
  // ========================================

  if (this.performedByType !== "System" && !this.performedBy) {
    this.invalidate("performedBy", "User reference is required");
  }
});

// ==========================================
// VIRTUAL FIELDS
// ==========================================

// PREVIOUS AVAILABLE STOCK

inventoryTransactionSchema.virtual("previousAvailableStock").get(function () {
  return this.previousStock - this.previousReservedStock;
});

// NEW AVAILABLE STOCK

inventoryTransactionSchema.virtual("newAvailableStock").get(function () {
  return this.newStock - this.newReservedStock;
});

// AVAILABLE STOCK CHANGE

inventoryTransactionSchema.virtual("availableStockChange").get(function () {
  return this.stockChange - this.reservedStockChange;
});

// ==========================================
// PROTECT INVENTORY TRANSACTION HISTORY
// ==========================================

// PREVENT EXISTING DOCUMENT MODIFICATION

inventoryTransactionSchema.pre("save", function () {
  if (!this.isNew && this.isModified()) {
    throw new Error("Inventory transaction records cannot be modified");
  }
});

// PREVENT QUERY-BASED MODIFICATIONS

inventoryTransactionSchema.pre(
  [
    "updateOne",
    "updateMany",
    "findOneAndUpdate",
    "replaceOne",
    "findOneAndReplace",
  ],
  function () {
    throw new Error("Inventory transaction records cannot be modified");
  },
);

// PREVENT QUERY-BASED DELETION

inventoryTransactionSchema.pre(
  ["deleteOne", "deleteMany", "findOneAndDelete"],
  {
    query: true,
    document: false,
  },
  function () {
    throw new Error("Inventory transaction records cannot be deleted");
  },
);

// PREVENT DOCUMENT DELETION

inventoryTransactionSchema.pre(
  "deleteOne",
  {
    document: true,
    query: false,
  },
  function () {
    throw new Error("Inventory transaction records cannot be deleted");
  },
);

// ==========================================
// DATABASE INDEXES
// ==========================================

// VARIANT INVENTORY HISTORY

inventoryTransactionSchema.index({
  variantId: 1,
  createdAt: -1,
  _id: -1,
});

// PRODUCT INVENTORY HISTORY

inventoryTransactionSchema.index({
  productId: 1,
  createdAt: -1,
  _id: -1,
});

// ORDER INVENTORY TRANSACTIONS

inventoryTransactionSchema.index({
  orderId: 1,
  transactionType: 1,
});

// TRANSACTION TYPE FILTER

inventoryTransactionSchema.index({
  transactionType: 1,
  createdAt: -1,
  _id: -1,
});

// ADMIN INVENTORY ACTIVITY

inventoryTransactionSchema.index({
  performedBy: 1,
  createdAt: -1,
});


// ==========================================
// ONLY ONE OPENING STOCK RECORD PER VARIANT
// ==========================================

inventoryTransactionSchema.index(
  {
    variantId: 1,
    transactionType: 1,
  },
  {
    unique: true,

    partialFilterExpression: {
      transactionType: "OpeningStock",
    },
  },
);

// GLOBAL INVENTORY TRANSACTION HISTORY

inventoryTransactionSchema.index({
  createdAt: -1,
  _id: -1,
});

// ==========================================
// EXPORT MODEL
// ==========================================

const InventoryTransaction = mongoose.model(
  "InventoryTransaction",
  inventoryTransactionSchema,
);

export default InventoryTransaction;
