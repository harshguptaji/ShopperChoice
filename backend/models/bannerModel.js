import mongoose from "mongoose";

const slide = new mongoose.Schema({
  title: { type: String, trim: true, required: true, maxlength: 90 },
  description: { type: String, trim: true, required: true, maxlength: 220 },
  buttonText: { type: String, trim: true, required: true, maxlength: 32 },
  buttonLink: { type: String, required: true, maxlength: 1500 },
  status: { type: String, enum: ["Active", "Inactive"], required: true },
  image: { type: String, required: true },
  publicId: String,
}, { timestamps: true });

// All slides share one revision so two admins cannot remove the last active slides concurrently.
const schema = new mongoose.Schema({
  _id: String,
  revision: { type: Number, required: true, default: 0 },
  slides: { type: [slide], validate: {
    validator: rows => rows.some(row => row.status === "Active"),
    message: "Keep at least one active banner.",
  } },
}, { timestamps: true, versionKey: false });

export default mongoose.models.HomeBanners || mongoose.model("HomeBanners", schema);
