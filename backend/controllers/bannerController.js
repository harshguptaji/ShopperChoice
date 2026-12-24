import { Types } from "mongoose";
import Banners from "../models/bannerModel.js";

const initial = [
  ["Discover the New Collection", "Explore styles designed for every occasion.", "Shop Now"],
  ["Style Meets Comfort", "Premium fashion created with comfort in mind.", "Explore"],
  ["Latest Arrivals", "Refresh your wardrobe with our newest styles.", "View Collection"],
];

async function readHome() {
  const existing = await Banners.findById("home").lean();
  if (existing) return existing;
  try {
    const doc = await Banners.create({
      _id: "home",
      slides: initial.map(([title, description, buttonText], i) => ({
        title, description, buttonText, buttonLink: "/products", status: "Active",
        image: "https://picsum.photos/seed/fashion" + (i + 1) + "/1600/700",
      })),
    });
    return doc.toObject();
  } catch (error) {
    if (error.code !== 11000) throw error;
    return Banners.findById("home").lean();
  }
}

function fail(message, statusCode = 400) {
  throw Object.assign(new Error(message), { statusCode });
}

export function validLink(value) {
  if (typeof value !== "string" || !value || /[\s\\\u0000-\u001f\u007f]/u.test(value)) return false;
  if (value.startsWith("/")) return !value.startsWith("//");
  if (!/^https:\/\/[^/]/i.test(value)) return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname && !url.username && !url.password);
  } catch {
    return false;
  }
}

const limits = { title: 90, description: 220, buttonText: 32, buttonLink: 1500, status: 8 };
function fields(body, creating) {
  const values = {};
  for (const key of Object.keys(body)) {
    if (key !== "revision" && !Object.hasOwn(limits, key)) fail("Unknown banner field.");
  }
  for (const [key, limit] of Object.entries(limits)) {
    if (!creating && !Object.hasOwn(body, key)) continue;
    const value = body[key];
    if (typeof value !== "string" || !value.trim() || value.trim().length > limit)
      fail("Check the " + key + " field.");
    values[key] = value.trim();
  }
  if (values.status && !["Active", "Inactive"].includes(values.status)) fail("Invalid status.");
  if (values.buttonLink && !validLink(values.buttonLink))
    fail("Use a site path beginning with / or a full HTTPS link without spaces.");
  return values;
}

function present(doc, admin) {
  const items = doc.slides.filter(row => admin || row.status === "Active")
    .map(({ _id, title, description, buttonText, buttonLink, image, status }) => ({
      _id, title, description, buttonText, buttonLink, image, ...(admin ? { status } : {}),
    }));
  return admin ? { items, revision: doc.revision } : { items };
}

const handle = fn => async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const data = await fn(req);
    return res.status(req.method === "POST" ? 201 : 200).json({ success: true, data });
  } catch (error) {
    const status = [400,404,409,413,415,422,502].includes(error.statusCode) ? error.statusCode : 500;
    if (status === 500) console.error("Banner operation failed", error.name, error.code);
    return res.status(status).json({ success: false,
      message: status === 500 ? "Unable to update or load banners. Refresh and try again." : error.message });
  }
};

export const publicBanners = handle(async () => present(await readHome(), false));
export const adminBanners = handle(async () => present(await readHome(), true));

const conflict = () => fail("The banner list changed. Reload it before editing again.", 409);
export const saveBanner = handle(async req => {
  const creating = req.method === "POST";
  const deleting = req.method === "DELETE";
  const body = req.body || {};
  const revision = deleting ? req.query.revision : body.revision;
  if (!["string", "number"].includes(typeof revision) || !/^\d+$/.test(String(revision)))
    fail("A banner revision is required.");
  const home = await readHome();
  if (Number(revision) !== home.revision) conflict();
  const id = creating ? new Types.ObjectId() : req.params.id;
  const old = home.slides.find(row => String(row._id) === String(id));
  if (!creating && !old) fail("Banner not found.", 404);
  if (creating && !req.file) fail("Choose a banner image.");
  const patch = deleting ? {} : fields(body, creating);
  if (!deleting && !req.file && !Object.keys(patch).length) fail("Choose a field to change.");
  const next = { ...old, ...patch, _id: old?._id || id };
  const slides = creating ? [...home.slides, next] : deleting
    ? home.slides.filter(row => row !== old)
    : home.slides.map(row => row === old ? next : row);
  if (!slides.some(row => row.status === "Active"))
    fail("Activate another banner before deleting or disabling the last active banner.", 409);

  let uploaded;
  if (req.file && !deleting) {
    const { uploadImage } = await import("../services/imageService.js");
    uploaded = await uploadImage({ file: req.file, type: "banner", folderData: { bannerId: String(id) } });
    next.image = uploaded.url;
    next.publicId = uploaded.publicId;
  }

  // Clean up a newly uploaded image only on a known failed write. On an ambiguous
  // network failure the database may already reference it.
  const saved = await Banners.findOneAndUpdate(
    { _id: "home", revision: home.revision },
    { $set: { slides }, $inc: { revision: 1 } },
    { returnDocument: "after", runValidators: true }
  ).lean();
  if (!saved) {
    if (uploaded) await (await import("../services/imageService.js")).cleanupImage(uploaded.publicId);
    conflict();
  }
  if ((deleting || uploaded) && old?.publicId && old.publicId !== uploaded?.publicId) {
    try {
      const { cleanupImage } = await import("../services/imageService.js");
      await cleanupImage(old.publicId);
    } catch (error) {
      console.error("Banner cleanup failed", old.publicId, error.message);
    }
  }
  return present(saved, true);
});
