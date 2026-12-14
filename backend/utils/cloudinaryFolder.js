
import dotenv from "dotenv";

dotenv.config();


// ==========================================
// SANITIZE FOLDER SEGMENT
// ==========================================

const sanitizeSegment = (value) => {
  if (
    value === undefined ||
    value === null
  ) {
    throw new Error("Folder value is required");
  }

  const segment = String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");

  if (
    !segment ||
    segment.length > 250
  ) {
    throw new Error("Invalid folder segment");
  }

  return segment;
};


const ROOT_FOLDER = sanitizeSegment(
  process.env.CLOUDINARY_ROOT_FOLDER ||
    "shoppers-choice"
);


// ==========================================
// DYNAMIC FOLDER GENERATOR
// ==========================================

export const getCloudinaryFolder = (
  type,
  data = {}
) => {
  switch (type) {
    case "category":
      return [
        ROOT_FOLDER,
        "categories",
        sanitizeSegment(data.categorySlug),
      ].join("/");


    case "brand":
      return [
        ROOT_FOLDER,
        "brands",
        sanitizeSegment(data.brandSlug),
      ].join("/");


    case "product":
      return [
        ROOT_FOLDER,
        "products",
        sanitizeSegment(data.productCode),
        "common",
      ].join("/");


    case "attribute":
      return [
        ROOT_FOLDER,
        "products",
        sanitizeSegment(data.productCode),
        "attributes",
        sanitizeSegment(data.attributeCode),
        sanitizeSegment(data.attributeValue),
      ].join("/");


    case "variant":
      return [
        ROOT_FOLDER,
        "products",
        sanitizeSegment(data.productCode),
        "variants",
        sanitizeSegment(data.variantSKU),
      ].join("/");


    case "banner":
      return [
        ROOT_FOLDER,
        "banners",
        sanitizeSegment(data.bannerId),
      ].join("/");


    case "profile":
      return [
        ROOT_FOLDER,
        "users",
        sanitizeSegment(data.userId),
        "profile",
      ].join("/");


    case "review":
      return [
        ROOT_FOLDER,
        "reviews",
        sanitizeSegment(data.productId),
        sanitizeSegment(data.userId),
      ].join("/");


    default:
      throw new Error(
        `Unsupported Cloudinary folder type: ${type}`
      );
  }
};
