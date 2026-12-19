// backend/services/productImageResolverService.js
// Pure, read-only image resolution for the public product catalog.

const normalizeId = (value) => {
  const id = value?._id ?? value;
  return id == null ? "" : String(id).toLowerCase();
};

const validURL = (value) => {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
};

// Preserve Number, Boolean and String types during matching.
const sameValue = (a, b) =>
  (typeof a === "string" ||
    typeof a === "boolean" ||
    (typeof a === "number" && Number.isFinite(a))) &&
  a === b;

export const sanitizeProductImages = (images, fallbackAltText = "") => {
  if (!Array.isArray(images)) return [];

  const sorted = images
    .filter((image) => image && validURL(image.url))
    .map((image) => ({
      url: image.url,
      altText: (typeof image.altText === "string" && image.altText.trim()
        ? image.altText.trim()
        : String(fallbackAltText ?? "")
      ).slice(0, 200),
      isPrimary: image.isPrimary === true,
      sortOrder:
        Number.isSafeInteger(image.sortOrder) && image.sortOrder >= 0
          ? image.sortOrder
          : 0,
    }))
    .sort(
      (a, b) =>
        Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder,
    );

  const seen = new Set();
  return sorted
    .filter((image) => {
      if (seen.has(image.url)) return false;
      seen.add(image.url);
      return true;
    })
    .map((image, index) => ({ ...image, isPrimary: index === 0 }));
};

const result = (images, imageSource, matchedAttribute = null) => ({
  images,
  primaryImage: images[0] ?? null,
  imageCount: images.length,
  imageSource,
  matchedAttribute,
});

// The caller must select the matching active variant using catalog filters.
// This service never chooses a different variant or performs database queries.
export const resolveProductImages = (product, variant = null) => {
  if (!product || typeof product !== "object") {
    return result([], "None");
  }

  const alt = product.productName ?? "";

  if (variant !== null && variant !== undefined) {
    const productId = normalizeId(product._id);
    if (
      !productId ||
      normalizeId(variant.productId) !== productId ||
      variant.variantStatus !== "Active"
    ) {
      throw new TypeError(
        "Expected an active variant belonging to the product",
      );
    }

    const exact = sanitizeProductImages(variant.variantImages, alt);
    if (exact.length) return result(exact, "Variant");

    const attributes = Array.isArray(variant.variantAttributes)
      ? variant.variantAttributes
      : [];
    const groups = Array.isArray(product.productAttributeImages)
      ? product.productAttributeImages
      : [];
    const priority = Array.isArray(product.productImageAttributePriority)
      ? product.productImageAttributePriority
      : [];

    for (const priorityId of priority) {
      const attributeId = normalizeId(priorityId);
      if (!attributeId) continue;
      const attribute = attributes.find(
        (item) => item && normalizeId(item.attributeId) === attributeId,
      );
      if (!attribute) continue;

      const group = groups.find(
        (item) =>
          item &&
          normalizeId(item.attributeId) === attributeId &&
          sameValue(item.attributeValue, attribute.value),
      );
      const shared = sanitizeProductImages(group?.images, alt);
      if (shared.length) {
        return result(shared, "Attribute", {
          attributeId,
          value: attribute.value,
        });
      }
    }
  }

  const common = sanitizeProductImages(product.productImages, alt);
  return result(common, common.length ? "Common" : "None");
};
