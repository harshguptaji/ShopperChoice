import mongoose from "mongoose";

const { Schema } = mongoose;
// One document per customer. The built-in unique _id is the authenticated user ID.
const wishlistSchema = new Schema({
  _id: { type: Schema.Types.ObjectId, ref: "User", required: true },
  productIds: [{ type: Schema.Types.ObjectId, ref: "Product", required: true }],
}, { timestamps: true, versionKey: false });

export default mongoose.models.Wishlist || mongoose.model("Wishlist", wishlistSchema);
