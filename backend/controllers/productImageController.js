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
  fields,
  transaction,
  product,
  variant,
  editable,
} from "../services/productSummaryService.js";

// ==========================================
// IMAGE CONFIGURATION
// ==========================================

const MAX_IMAGES_PER_GROUP = 10;

const MAX_ATTRIBUTE_IMAGE_GROUPS = 100;

const MAX_ATTRIBUTE_PRIORITIES = 5;

// ==========================================
// VALIDATE VARIANT EDITABILITY
// ==========================================

const editableVariant = (variantDocument) => {
  if (variantDocument.variantStatus === "Archived") {
    fail("Archived variant is read-only", 409);
  }
};

// ==========================================
// NORMALIZE IMAGE ORDER
// ==========================================

function ordered(images) {
  if (!images.length) {
    return [];
  }

  const existingPrimaryIndex = images.findIndex(
    (image) => image.isPrimary === true,
  );

  const primaryIndex = existingPrimaryIndex >= 0 ? existingPrimaryIndex : 0;

  return images.map((image, index) => ({
    publicId: image.publicId,

    url: image.url,

    altText: image.altText ?? "",

    isPrimary: index === primaryIndex,

    sortOrder: index,
  }));
}

// ==========================================
// VALIDATE PUBLIC ID
// ==========================================

const validatePublicId = (value) => {
  if (typeof value !== "string" || !value.trim() || value.trim().length > 500) {
    fail("Valid image publicId is required");
  }

  return value.trim();
};

// ==========================================
// VALIDATE IMAGE COUNT
// ==========================================

const validateImageCount = (existingImages, incomingCount) => {
  if (existingImages.length + incomingCount > MAX_IMAGES_PER_GROUP) {
    fail(`Maximum ${MAX_IMAGES_PER_GROUP} images allowed per group`);
  }
};

// ==========================================
// NORMALIZE ATTRIBUTE VALUE
// ==========================================

const normalizeAttributeInput = (value, attributeType) => {
  if (
    ["Number", "Boolean"].includes(attributeType) &&
    typeof value === "string"
  ) {
    try {
      return JSON.parse(value);
    } catch {
      fail("Invalid attribute value");
    }
  }

  return value;
};

// ==========================================
// VALIDATE ATTRIBUTE IMAGE GROUP
// FOR NEW IMAGE UPLOADS
// ==========================================

async function group(productDocument, body, session = null) {
  const attributeId = id(body.attributeId);

  const dimensions = productDocument.productVariantAttributes.map(String);

  if (!dimensions.includes(attributeId)) {
    fail("Attribute is not a selected variant dimension");
  }

  // FETCH CATEGORY CONFIGURATION

  const { mappingMap } = await getProductCategory(
    String(productDocument.productCategory),
    true,
    session,
  );

  const config = mappingMap.get(attributeId);

  if (!config) {
    fail("Attribute is not assigned to the category");
  }

  if (
    !config.mapping.isVariantAttribute ||
    !config.attribute.isVariantAttribute
  ) {
    fail("Invalid variant attribute configuration");
  }

  // NORMALIZE ATTRIBUTE VALUE

  const input = normalizeAttributeInput(
    body.attributeValue,
    config.attribute.attributeType,
  );

  const value = validateAttributeValue(input, config.attribute, config.mapping);

  if (Array.isArray(value)) {
    fail("Attribute image group requires a single value");
  }

  // VERIFY MATCHING VARIANT

  const matchingVariant = await ProductVariant.exists({
    productId: productDocument._id,

    variantStatus: {
      $ne: "Archived",
    },

    variantAttributes: {
      $elemMatch: {
        attributeId,
        value,
      },
    },
  }).session(session);

  if (!matchingVariant) {
    fail("No matching non-archived variant found");
  }

  return {
    attributeId,

    attributeValue: value,

    attributeCode: config.attribute.attributeCode,
  };
}

// ==========================================
// LOCATE ATTRIBUTE IMAGE GROUP
// ==========================================

const locate = (productDocument, imageGroup) =>
  productDocument.productAttributeImages.find(
    (entry) =>
      String(entry.attributeId) === imageGroup.attributeId &&
      entry.attributeValue === imageGroup.attributeValue,
  );

// ==========================================
// LOCATE EXISTING GROUP FOR DELETION
// ==========================================

const locateGroupForDeletion = (productDocument, body, publicId) => {
  const attributeId = id(body.attributeId);

  if (body.attributeValue === undefined || body.attributeValue === null) {
    fail("Attribute value is required");
  }

  const candidates = productDocument.productAttributeImages.filter(
    (entry) =>
      String(entry.attributeId) === attributeId &&
      entry.images.some((image) => image.publicId === publicId),
  );

  // Match against the stored value rather than
  // requiring the current category configuration.

  const matches = candidates.filter((entry) => {
    let input = body.attributeValue;

    if (
      typeof entry.attributeValue === "number" ||
      typeof entry.attributeValue === "boolean"
    ) {
      if (typeof input === "string") {
        try {
          input = JSON.parse(input);
        } catch {
          return false;
        }
      }
    } else if (
      typeof entry.attributeValue === "string" &&
      typeof input === "string"
    ) {
      input = input.trim().toLowerCase();
    }

    return entry.attributeValue === input;
  });

  if (matches.length === 0) {
    fail("Attribute image group not found", 404);
  }

  if (matches.length > 1) {
    fail("Ambiguous attribute image group", 409);
  }

  return matches[0];
};

// ==========================================
// VALIDATE ATTRIBUTE GROUP CAPACITY
// ==========================================

const validateAttributeGroupCapacity = (productDocument, imageGroup) => {
  const existing = locate(productDocument, imageGroup);

  if (existing) {
    return;
  }

  if (
    productDocument.productAttributeImages.length >= MAX_ATTRIBUTE_IMAGE_GROUPS
  ) {
    fail(
      `Maximum ${MAX_ATTRIBUTE_IMAGE_GROUPS} attribute image groups allowed`,
    );
  }

  const priorities = productDocument.productImageAttributePriority.map(String);

  if (
    !priorities.includes(imageGroup.attributeId) &&
    priorities.length >= MAX_ATTRIBUTE_PRIORITIES
  ) {
    fail("Maximum five image attribute priorities allowed");
  }
};

// ==========================================
// VALIDATE UPLOAD REQUEST
// ==========================================

const validateUploadRequest = (req, kind) => {
  if (!Array.isArray(req.files) || req.files.length === 0) {
    fail("At least one image is required");
  }

  if (req.files.length > MAX_IMAGES_PER_GROUP) {
    fail(`Maximum ${MAX_IMAGES_PER_GROUP} images allowed per request`);
  }

  if (kind === "attribute") {
    fields(req.body ?? {}, ["attributeId", "attributeValue"]);

    if (
      req.body?.attributeValue === undefined ||
      req.body?.attributeValue === null
    ) {
      fail("Attribute value is required");
    }
  } else {
    fields(req.body ?? {}, []);
  }
};

// ==========================================
// VALIDATE DELETE REQUEST
// ==========================================

const validateDeleteRequest = (req, kind) => {
  const allowed =
    kind === "attribute"
      ? ["publicId", "attributeId", "attributeValue"]
      : ["publicId"];

  fields(req.body, allowed);

  return validatePublicId(req.body.publicId);
};

// ==========================================
// CLEANUP FAILED IMAGE UPLOADS
// ==========================================

const cleanupFailedUploads = async (images, error, transactionCommitted) => {
  const publicIds = images.map((image) => image.publicId);

  // NEVER DELETE ASSETS AFTER A KNOWN COMMIT

  if (transactionCommitted) {
    return;
  }

  // UNKNOWN COMMIT RESULT
  // ASSETS MAY ALREADY BE REFERENCED IN DATABASE

  if (error.hasErrorLabel?.("UnknownTransactionCommitResult")) {
    console.error(
      "Product image commit result unknown. Reconciliation required:",
      publicIds,
    );

    return;
  }

  // KNOWN APPLICATION OR DATABASE FAILURE

  const knownFailure =
    (Number.isInteger(error.statusCode) &&
      error.statusCode >= 400 &&
      error.statusCode < 500) ||
    ["ValidationError", "VersionError", "CastError"].includes(error.name) ||
    error.code === 11000;

  if (!knownFailure) {
    console.error("Product image reconciliation required:", publicIds);

    return;
  }

  const results = await Promise.allSettled(
    publicIds.map((publicId) => cleanupImage(publicId)),
  );

  results.forEach((result, index) => {
    if (
      result.status === "rejected" ||
      (result.status === "fulfilled" && result.value === false)
    ) {
      console.error("Product image cleanup pending:", publicIds[index]);
    }
  });
};

// ==========================================
// ADD PRODUCT IMAGES
// ==========================================

const add = (kind) =>
  handle(async (req, res) => {
    // ======================================
    // VALIDATE REQUEST
    // ======================================

    validateUploadRequest(req, kind);

    // ======================================
    // FETCH PRODUCT BEFORE CLOUDINARY UPLOAD
    // ======================================

    const productDocument = await product(req);

    editable(productDocument);

    let variantDocument = null;

    let imageGroup = null;

    let existingImages = [];

    // ======================================
    // VARIANT IMAGE VALIDATION
    // ======================================

    if (kind === "variant") {
      variantDocument = await variant(req);

      editableVariant(variantDocument);

      existingImages = variantDocument.variantImages;
    }

    // ======================================
    // ATTRIBUTE IMAGE VALIDATION
    // ======================================
    else if (kind === "attribute") {
      imageGroup = await group(productDocument, req.body);

      validateAttributeGroupCapacity(productDocument, imageGroup);

      existingImages = locate(productDocument, imageGroup)?.images ?? [];
    }

    // ======================================
    // COMMON IMAGE VALIDATION
    // ======================================
    else {
      existingImages = productDocument.productImages;
    }

    // CHECK LIMIT BEFORE UPLOADING

    validateImageCount(existingImages, req.files.length);

    // ======================================
    // PREPARE CLOUDINARY FOLDER
    // ======================================

    const folderData = {
      productCode: productDocument.productCode,

      ...(imageGroup
        ? {
            attributeCode: imageGroup.attributeCode,

            attributeValue: String(imageGroup.attributeValue),
          }
        : {}),

      ...(variantDocument
        ? {
            variantSKU: variantDocument.variantSKU,
          }
        : {}),
    };

    // ======================================
    // UPLOAD IMAGES OUTSIDE TRANSACTION
    // ======================================

    const images = await uploadMultipleImages({
      files: req.files,

      type: kind === "variant" ? "variant" : "product",

      folderType: kind === "common" ? "product" : kind,

      folderData,

      altText: productDocument.productName,
    });

    let transactionCommitted = false;

    let result;

    try {
      // ====================================
      // START DATABASE TRANSACTION
      // ====================================

      result = await transaction(async (session) => {
        const current = await product(req, session);

        editable(current);

        let target = current;

        let existing = [];

        let currentGroup = null;

        let entry = null;

        // ==================================
        // VARIANT IMAGE TARGET
        // ==================================

        if (kind === "variant") {
          target = await variant(req, session);

          editableVariant(target);

          existing = target.variantImages;
        }

        // ==================================
        // ATTRIBUTE IMAGE TARGET
        // ==================================
        else if (kind === "attribute") {
          currentGroup = await group(current, req.body, session);

          validateAttributeGroupCapacity(current, currentGroup);

          entry = locate(current, currentGroup);

          existing = entry?.images ?? [];
        }

        // ==================================
        // COMMON IMAGE TARGET
        // ==================================
        else {
          existing = current.productImages;
        }

        // ==================================
        // RECHECK LIMIT INSIDE TRANSACTION
        // ==================================

        validateImageCount(existing, images.length);

        // ==================================
        // MERGE EXISTING AND NEW IMAGES
        // ==================================

        const merged = ordered([
          ...Array.from(existing).sort((a, b) => a.sortOrder - b.sortOrder),
          ...images,
        ]);

        const uniquePublicIds = new Set(merged.map((image) => image.publicId));

        if (uniquePublicIds.size !== merged.length) {
          fail("Duplicate image detected", 409);
        }

        // ==================================
        // SAVE VARIANT IMAGES
        // ==================================

        if (kind === "variant") {
          target.variantImages = merged;
        }

        // ==================================
        // SAVE ATTRIBUTE IMAGES
        // ==================================
        else if (kind === "attribute") {
          if (entry) {
            entry.images = merged;
          } else {
            current.productAttributeImages.push({
              attributeId: currentGroup.attributeId,

              attributeValue: currentGroup.attributeValue,

              images: merged,
            });
          }

          const priorities = current.productImageAttributePriority.map(String);

          if (!priorities.includes(currentGroup.attributeId)) {
            current.productImageAttributePriority.push(
              currentGroup.attributeId,
            );
          }
        }

        // ==================================
        // SAVE COMMON IMAGES
        // ==================================
        else {
          current.productImages = merged;
        }

        // ==================================
        // SAVE TARGET DOCUMENT
        // ==================================

        target.updatedBy = req.user._id;

        await target.save({
          session,
        });

        // UPDATE PARENT PRODUCT AUDIT DATA

        if (target !== current) {
          current.updatedBy = req.user._id;
          current.increment();

          await current.save({
            session,
          });
        }

        return merged;
      });

      transactionCommitted = true;
    } catch (error) {
      await cleanupFailedUploads(images, error, transactionCommitted);

      throw error;
    }

    // ======================================
    // SEND SUCCESS RESPONSE
    // ======================================

    return ok(res, result, 201);
  });

// ==========================================
// REMOVE PRODUCT IMAGE
// ==========================================

const remove = (kind) =>
  handle(async (req, res) => {
    const publicId = validateDeleteRequest(req, kind);

    const result = await transaction(async (session) => {
      // ==================================
      // FETCH PRODUCT
      // ==================================

      const productDocument = await product(req, session);

      editable(productDocument);

      let target = productDocument;

      let existing = [];

      let entry = null;

      // ==================================
      // VARIANT IMAGE TARGET
      // ==================================

      if (kind === "variant") {
        target = await variant(req, session);

        editableVariant(target);

        existing = target.variantImages;
      }

      // ==================================
      // ATTRIBUTE IMAGE TARGET
      // ==================================
      else if (kind === "attribute") {
        entry = locateGroupForDeletion(productDocument, req.body, publicId);

        existing = entry.images;
      }

      // ==================================
      // COMMON IMAGE TARGET
      // ==================================
      else {
        existing = productDocument.productImages;
      }

      // ==================================
      // VERIFY IMAGE EXISTS
      // ==================================

      if (!existing.some((image) => image.publicId === publicId)) {
        fail("Image not found", 404);
      }

      // ==================================
      // REMOVE IMAGE AND REORDER
      // ==================================

      const remaining = ordered(
        existing
          .filter((image) => image.publicId !== publicId)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      );

      // ==================================
      // REMOVE COMMON PRODUCT IMAGE
      // ==================================

      if (kind === "common") {
        if (
          productDocument.productStatus === "Active" &&
          remaining.length === 0
        ) {
          fail("Active product requires at least one common image", 409);
        }

        productDocument.productImages = remaining;
      }

      // ==================================
      // REMOVE VARIANT IMAGE
      // ==================================
      else if (kind === "variant") {
        target.variantImages = remaining;
      }

      // ==================================
      // REMOVE ATTRIBUTE IMAGE
      // ==================================
      else {
        const attributeId = String(entry.attributeId);

        const attributeValue = entry.attributeValue;

        if (remaining.length > 0) {
          entry.images = remaining;
        } else {
          // REMOVE EMPTY ATTRIBUTE GROUP

          productDocument.productAttributeImages =
            productDocument.productAttributeImages.filter(
              (item) =>
                !(
                  String(item.attributeId) === attributeId &&
                  item.attributeValue === attributeValue
                ),
            );

          // CHECK REMAINING ATTRIBUTE GROUPS

          const hasAttributeImages =
            productDocument.productAttributeImages.some(
              (item) => String(item.attributeId) === attributeId,
            );

          // REMOVE UNUSED ATTRIBUTE PRIORITY

          if (!hasAttributeImages) {
            productDocument.productImageAttributePriority =
              productDocument.productImageAttributePriority.filter(
                (item) => String(item) !== attributeId,
              );
          }
        }
      }

      // ==================================
      // SAVE TARGET DOCUMENT
      // ==================================

      target.updatedBy = req.user._id;

      await target.save({
        session,
      });

      // UPDATE PARENT PRODUCT AUDIT DATA

      if (target !== productDocument) {
        productDocument.updatedBy = req.user._id;
        productDocument.increment();

        await productDocument.save({
          session,
        });
      }

      return remaining;
    });

    // ======================================
    // DEFER CLOUDINARY ASSET DELETION
    // ======================================

    // Historical orders, invoices or other
    // records may still reference this image.

    return ok(res, {
      images: result,

      assetCleanup: "Deferred",
    });
  });

// ==========================================
// COMMON PRODUCT IMAGE CONTROLLERS
// ==========================================

export const addProductImages = add("common");

export const deleteProductImage = remove("common");

// ==========================================
// ATTRIBUTE IMAGE CONTROLLERS
// ==========================================

export const addProductAttributeImages = add("attribute");

export const deleteProductAttributeImage = remove("attribute");

// ==========================================
// VARIANT IMAGE CONTROLLERS
// ==========================================

export const addVariantImages = add("variant");

export const deleteVariantImage = remove("variant");
