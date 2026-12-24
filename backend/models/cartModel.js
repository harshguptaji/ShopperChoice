import mongoose from "mongoose";

const line = new mongoose.Schema({
  variantId: { type: String, required: true, match: /^[a-f0-9]{24}$/ },
  quantity: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
}, { _id: false });

const schema = new mongoose.Schema({
  _id: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  revision: { type: Number, required: true, default: 0 },
  lines: [line],
}, { timestamps: true, versionKey: false });

export default mongoose.models.Cart || mongoose.model("Cart", schema);
