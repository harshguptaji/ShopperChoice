
import mongoose from "mongoose";

const inventoryTransactionSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      immutable: true,
    },

    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProductVariant",
      required: true,
      immutable: true,
    },

    transactionType: {
      type: String,
      enum: [
        "OpeningStock",
        "StockIn",
        "StockOut",
        "OrderReserved",
        "ReservationReleased",
        "OrderCompleted",
        "OrderReturned",
        "Damaged",
        "ManualAdjustment",
      ],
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

    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
      immutable: true,
    },

    transactionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
      immutable: true,
    },

    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      maxlength: 200,
    },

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
  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },
  }
);


// VALIDATE STOCK TRANSACTION

inventoryTransactionSchema.pre(
  "validate",
  function () {
    if (
      this.previousStock + this.stockChange !==
      this.newStock
    ) {
      this.invalidate(
        "newStock",
        "Invalid stock calculation"
      );
    }

    if (
      this.previousReservedStock +
        this.reservedStockChange !==
      this.newReservedStock
    ) {
      this.invalidate(
        "newReservedStock",
        "Invalid reserved stock calculation"
      );
    }

    if (
      this.previousReservedStock > this.previousStock ||
      this.newReservedStock > this.newStock
    ) {
      this.invalidate(
        "newReservedStock",
        "Reserved stock cannot exceed physical stock"
      );
    }

    if (
      this.performedByType !== "System" &&
      !this.performedBy
    ) {
      this.invalidate(
        "performedBy",
        "User reference is required"
      );
    }
  }
);


// INDEXES

inventoryTransactionSchema.index({
  variantId: 1,
  createdAt: -1,
});

inventoryTransactionSchema.index({
  productId: 1,
  createdAt: -1,
});

inventoryTransactionSchema.index({
  orderId: 1,
  transactionType: 1,
});

const InventoryTransaction = mongoose.model(
  "InventoryTransaction",
  inventoryTransactionSchema
);

export default InventoryTransaction;
