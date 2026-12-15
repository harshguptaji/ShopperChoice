import {
  uploadMultipleImages,
  cleanupImage,
} from "../services/imageService.js";

import {
  getProductCategory,
  validateAttributeValue,
} from "../services/productValidationService.js";

import ProductVariant from "../models/productVariantModel.js";

import {
  handle,
  ok,
  fail,
  id,
  transaction,
  product,
  variant,
  editable,
} from "../services/productSummaryService.js";

function ordered(images) {
  return images.map((x, i) => ({
    publicId: x.publicId,
    url: x.url,
    altText: x.altText ?? "",
    isPrimary: i === 0,
    sortOrder: i,
  }));
}

async function group(p, body, s) {
  const attributeId = id(body.attributeId);
  if (!p.productVariantAttributes.map(String).includes(attributeId))
    fail("Not a variant dimension");
  const { mappingMap } = await getProductCategory(
    String(p.productCategory),
    true,
    s,
  );
  const config = mappingMap.get(attributeId);
  if (!config) fail("Attribute not found");
  let value = body.attributeValue;
  if (
    config.attribute.attributeType === "Number" ||
    config.attribute.attributeType === "Boolean"
  ) {
    if (typeof value === "string") {
      try {
        value = JSON.parse(value);
      } catch {
        fail("Invalid attribute value");
      }
    }
  }
  value = validateAttributeValue(value, config.attribute, config.mapping);
  if (
    !(await ProductVariant.exists({
      productId: p._id,
      variantStatus: { $ne: "Archived" },
      variantAttributes: { $elemMatch: { attributeId, value } },
    }).session(s))
  )
    fail("No matching variant");
  return {
    attributeId,
    attributeValue: value,
    attributeCode: config.attribute.attributeCode,
  };
}

const locate = (p, g) =>
  p.productAttributeImages.find(
    (x) =>
      String(x.attributeId) === g.attributeId &&
      x.attributeValue === g.attributeValue,
  );

const add = (kind) =>
  handle(async (req, res) => {
    if (!req.files?.length) fail("Images required");
    const p = await product(req);
    editable(p);
    const v = kind === "variant" ? await variant(req) : null;
    if (v?.variantStatus === "Archived") fail("Archived variant");
    const g = kind === "attribute" ? await group(p, req.body, null) : null;
    const folderData = {
      productCode: p.productCode,
      ...(g
        ? {
            attributeCode: g.attributeCode,
            attributeValue: String(g.attributeValue),
          }
        : {}),
      ...(v ? { variantSKU: v.variantSKU } : {}),
    };
    const images = await uploadMultipleImages({
      files: req.files,
      type: kind === "variant" ? "variant" : "product",
      folderType: kind === "common" ? "product" : kind,
      folderData,
      altText: p.productName,
    });
    try {
      const result = await transaction(async (s) => {
        const current = await product(req, s);
        editable(current);
        let target = current,
          existing;
        if (kind === "variant") {
          target = await variant(req, s);
          if (target.variantStatus === "Archived") fail("Archived variant");
          existing = target.variantImages;
        } else if (kind === "attribute") {
          const latest = await group(current, req.body, s);
          let entry = locate(current, latest);
          if (!entry) {
            current.productAttributeImages.push({
              attributeId: latest.attributeId,
              attributeValue: latest.attributeValue,
              images: [],
            });
            entry = locate(current, latest);
            if (
              !current.productImageAttributePriority
                .map(String)
                .includes(latest.attributeId)
            )
              current.productImageAttributePriority.push(latest.attributeId);
          }
          existing = entry.images;
        } else existing = current.productImages;
        if (existing.length + images.length > 10)
          fail("Maximum 10 images per group");
        const merged = ordered([...existing, ...images]);
        if (kind === "variant") target.variantImages = merged;
        else if (kind === "attribute") locate(current, g).images = merged;
        else current.productImages = merged;
        target.updatedBy = req.user._id;
        await target.save({ session: s });
        if (target !== current) {
          current.updatedBy = req.user._id;
          await current.save({ session: s });
        }
        return merged;
      });
      ok(res, result, 201);
    } catch (e) {
      if (
        !e.hasErrorLabel?.("UnknownTransactionCommitResult") &&
        (e.statusCode ||
          e.name === "ValidationError" ||
          e.name === "VersionError" ||
          e.code === 11000)
      )
        await Promise.allSettled(images.map((x) => cleanupImage(x.publicId)));
      else
        console.error(
          "Reconcile uploaded images",
          images.map((x) => x.publicId),
        );
      throw e;
    }
  });

const remove = (kind) =>
  handle(async (req, res) => {
    const publicId = req.body?.publicId;
    if (typeof publicId !== "string" || !publicId) fail("publicId required");
    const result = await transaction(async (s) => {
      const p = await product(req, s);
      editable(p);
      let target = p,
        existing,
        g;
      if (kind === "variant") {
        target = await variant(req, s);
        if (target.variantStatus === "Archived") fail("Archived variant");
        existing = target.variantImages;
      } else if (kind === "attribute") {
        g = await group(p, req.body, s);
        existing = locate(p, g)?.images ?? [];
      } else existing = p.productImages;
      if (!existing.some((x) => x.publicId === publicId))
        fail("Image not found", 404);
      const remaining = ordered(
        existing.filter((x) => x.publicId !== publicId),
      );
      if (kind === "common") {
        if (p.productStatus === "Active" && !remaining.length)
          fail("Active product requires common images");
        p.productImages = remaining;
      } else if (kind === "variant") target.variantImages = remaining;
      else if (remaining.length) locate(p, g).images = remaining;
      else {
        p.productAttributeImages = p.productAttributeImages.filter(
          (x) =>
            !(
              String(x.attributeId) === g.attributeId &&
              x.attributeValue === g.attributeValue
            ),
        );
        if (
          !p.productAttributeImages.some(
            (x) => String(x.attributeId) === g.attributeId,
          )
        )
          p.productImageAttributePriority =
            p.productImageAttributePriority.filter(
              (x) => String(x) !== g.attributeId,
            );
      }
      target.updatedBy = req.user._id;
      await target.save({ session: s });
      if (target !== p) {
        p.updatedBy = req.user._id;
        await p.save({ session: s });
      }
      return remaining;
    }); // Asset deletion deferred: historical orders or other records may reference it.

    ok(res, { images: result, assetCleanup: "Deferred" });
  });

export const addProductImages = add("common");
export const deleteProductImage = remove("common");
export const addProductAttributeImages = add("attribute");
export const deleteProductAttributeImage = remove("attribute");
export const addVariantImages = add("variant");
export const deleteVariantImage = remove("variant");
