import mongoose from "mongoose";
import { randomBytes } from "node:crypto";

import Product from "../models/productModel.js";
import ProductVariant from "../models/productVariantModel.js";
import InventoryTransaction from "../models/inventoryTransactionModel.js";

import {
  uploadMultipleImages,
  cleanupImage,
} from "../services/imageService.js";

import {
  productError,
  isObject,
  normalizeId,
  getProductCategory,
  validateProductBrand,
  validateProductAttributes,
  validateVariantConfiguration,
  validateVariantAttributes,
  validateAttributeValue,
} from "../services/productValidationService.js";

const MAX_VARIANTS = 200;

const COST_ROLES = ["Admin", "SubAdmin", "Financial"];

const PRODUCT_FIELDS = [
  "productName",
  "productSlug",
  "productCode",
  "productShortDescription",
  "productDescription",
  "productCategory",
  "productBrand",
  "productTags",
  "productType",
  "productAttributes",
  "productVariantAttributes",
  "productGST",
  "productHSNCode",
  "productFeatured",
  "productReturnPolicy",
  "productSEO",
  "productStatus",
  "attributeImageGroups",
  "productImageAttributePriority",
  "variants",
];

const VARIANT_FIELDS = [
  "variantSKU",
  "variantBarcode",
  "variantName",
  "variantAttributes",
  "variantMRP",
  "variantSellingPrice",
  "variantCostPrice",
  "variantStock",
  "variantLowStockThreshold",
  "variantShipping",
  "variantSortOrder",
  "variantStatus",
  "isDefaultVariant",
  "imageField",
];

// ==========================================
// COMMON HELPERS
// ==========================================

const validateFields = (data, allowedFields) => {
  if (!isObject(data)) {
    productError("Invalid request object");
  }

  for (const key of Object.keys(data)) {
    if (!allowedFields.includes(key)) {
      productError(`Unsupported field: ${key}`);
    }
  }
};

const textValue = (value, field, max, min = 0) => {
  if (typeof value !== "string") {
    productError(`${field} must be a string`);
  }

  const result = value.trim();

  if (result.length < min || result.length > max) {
    productError(`${field} must contain ${min}-${max} characters`);
  }

  return result;
};

const integerValue = (value, field, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    productError(`Invalid ${field}`);
  }

  return value;
};

const numberValue = (value, field, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < min ||
    value > max
  ) {
    productError(`Invalid ${field}`);
  }

  return value;
};

const booleanValue = (value, field) => {
  if (typeof value !== "boolean") {
    productError(`${field} must be boolean`);
  }

  return value;
};

const generateSlug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const generateProductCode = () =>
  `PRD-${randomBytes(8).toString("hex").toUpperCase()}`;

const generateSKU = (productCode, index) =>
  `${productCode}-${String(index + 1).padStart(3, "0")}`;

const normalizeCode = (value, field, max) => {
  const code = textValue(value, field, max, 3).toUpperCase();

  if (!/^[A-Z0-9_-]+$/.test(code)) {
    productError(`Invalid ${field} format`);
  }

  return code;
};

const combinationKey = (attributes) => {
  if (!attributes.length) {
    return "default";
  }

  return JSON.stringify(
    attributes
      .map((item) => [String(item.attributeId), item.value])
      .sort((a, b) => a[0].localeCompare(b[0])),
  );
};

const imageReference = (image) => ({
  publicId: image.publicId,
  url: image.url,
  altText: image.altText || "",
  isPrimary: image.isPrimary,
  sortOrder: image.sortOrder,
});

const parseProductData = (req) => {
  const data = req.productData;

  if (!isObject(data)) {
    productError("Valid productData is required");
  }

  validateFields(data, PRODUCT_FIELDS);

  return data;
};

// ==========================================
// PRODUCT DETAILS VALIDATION
// ==========================================

const normalizeTags = (tags = []) => {
  if (!Array.isArray(tags) || tags.length > 30) {
    productError("Maximum 30 tags allowed");
  }

  const normalized = tags.map((tag) => textValue(tag, "Tag", 100, 1));
  if (
    new Set(normalized.map((tag) => tag.toLowerCase())).size !==
    normalized.length
  ) {
    productError("Duplicate tags or keywords");
  }
  return normalized;
};

const normalizeSEO = (seo = {}) => {
  validateFields(seo, ["metaTitle", "metaDescription", "metaKeywords"]);

  return {
    metaTitle: textValue(seo.metaTitle ?? "", "Meta title", 160),

    metaDescription: textValue(
      seo.metaDescription ?? "",
      "Meta description",
      320,
    ),

    metaKeywords: normalizeTags(seo.metaKeywords ?? []),
  };
};

const normalizeReturnPolicy = (policy = {}) => {
  validateFields(policy, [
    "isReturnable",
    "returnDays",
    "isReplaceable",
    "replacementDays",
  ]);

  const isReturnable = booleanValue(
    policy.isReturnable ?? false,
    "isReturnable",
  );

  const isReplaceable = booleanValue(
    policy.isReplaceable ?? false,
    "isReplaceable",
  );

  const returnDays = integerValue(
    policy.returnDays ?? 0,
    "Return days",
    0,
    365,
  );

  const replacementDays = integerValue(
    policy.replacementDays ?? 0,
    "Replacement days",
    0,
    365,
  );

  if (isReturnable && returnDays === 0) {
    productError("Return days must be greater than zero");
  }

  if (isReplaceable && replacementDays === 0) {
    productError("Replacement days must be greater than zero");
  }

  return {
    isReturnable,
    returnDays: isReturnable ? returnDays : 0,
    isReplaceable,
    replacementDays: isReplaceable ? replacementDays : 0,
  };
};

const normalizeShipping = (shipping = {}) => {
  validateFields(shipping, [
    "weightInGrams",
    "lengthInCM",
    "widthInCM",
    "heightInCM",
  ]);

  return {
    weightInGrams: integerValue(shipping.weightInGrams ?? 0, "Weight"),

    lengthInCM: numberValue(shipping.lengthInCM ?? 0, "Length"),

    widthInCM: numberValue(shipping.widthInCM ?? 0, "Width"),

    heightInCM: numberValue(shipping.heightInCM ?? 0, "Height"),
  };
};

// ==========================================
// VARIANT VALIDATION
// ==========================================

const normalizeVariants = ({
  variants,
  productType,
  productCode,
  dimensions,
  mappingMap,
  productStatus,
  canManageCost,
  adminId,
}) => {
  if (
    !Array.isArray(variants) ||
    variants.length < 1 ||
    variants.length > MAX_VARIANTS
  ) {
    productError(`Product requires 1-${MAX_VARIANTS} variants`);
  }

  if (productType === "Simple" && variants.length !== 1) {
    productError("Simple product requires exactly one variant");
  }

  const combinations = new Set();
  const skuSet = new Set();
  const barcodeSet = new Set();

  const result = variants.map((variant, index) => {
    validateFields(variant, VARIANT_FIELDS);

    const attributes = validateVariantAttributes(
      variant.variantAttributes ?? [],
      dimensions,
      mappingMap,
    );

    const key = combinationKey(attributes);

    if (combinations.has(key)) {
      productError("Duplicate variant combination");
    }

    combinations.add(key);

    const sku = normalizeCode(
      variant.variantSKU === undefined ||
        variant.variantSKU === null ||
        (typeof variant.variantSKU === "string" && !variant.variantSKU.trim())
        ? generateSKU(productCode, index)
        : variant.variantSKU,
      "Variant SKU",
      100,
    );

    if (skuSet.has(sku)) {
      productError(`Duplicate SKU: ${sku}`);
    }

    skuSet.add(sku);

    const barcode =
      variant.variantBarcode == null ||
      (typeof variant.variantBarcode === "string" &&
        !variant.variantBarcode.trim())
        ? undefined
        : textValue(variant.variantBarcode, "Barcode", 100, 1);

    if (barcode !== undefined) {
      if (barcodeSet.has(barcode)) {
        productError(`Duplicate barcode: ${barcode}`);
      }

      barcodeSet.add(barcode);
    }

    const mrp = integerValue(variant.variantMRP, "Variant MRP", 1);

    const price = integerValue(variant.variantSellingPrice, "Selling price", 1);

    if (price > mrp) {
      productError(`${sku}: Selling price cannot exceed MRP`);
    }

    let costPrice = null;

    if (variant.variantCostPrice != null) {
      if (!canManageCost) {
        productError("You are not authorized to set purchase cost", 403);
      }

      costPrice = integerValue(variant.variantCostPrice, "Purchase cost");
    }

    const status =
      variant.variantStatus ??
      (productStatus === "Active" ? "Active" : "Draft");

    if (!["Draft", "Active", "Inactive"].includes(status)) {
      productError("Invalid variant status");
    }

    const defaultVariant = booleanValue(
      variant.isDefaultVariant ?? false,
      "isDefaultVariant",
    );

    const imageField = variant.imageField ?? null;

    if (
      imageField !== null &&
      (typeof imageField !== "string" ||
        !/^variantImages_[a-zA-Z0-9_-]{1,80}$/.test(imageField))
    ) {
      productError("Invalid variant image field");
    }

    return {
      imageField,

      document: {
        _id: new mongoose.Types.ObjectId(),

        variantSKU: sku,
        variantBarcode: barcode,

        variantName: textValue(variant.variantName ?? "", "Variant name", 200),

        variantCombinationKey: key,

        variantAttributes: attributes,

        variantMRP: mrp,
        variantSellingPrice: price,
        variantCostPrice: costPrice,

        variantStock: integerValue(variant.variantStock ?? 0, "Stock"),

        variantReservedStock: 0,

        variantLowStockThreshold: integerValue(
          variant.variantLowStockThreshold ?? 5,
          "Low-stock threshold",
        ),

        variantShipping: normalizeShipping(variant.variantShipping ?? {}),

        variantImages: [],

        variantStatus: status,
        variantSortOrder: integerValue(
          variant.variantSortOrder ?? index,
          "Variant sort order",
        ),

        isDefaultVariant: defaultVariant,

        createdBy: adminId,
      },
    };
  });

  let defaults = result.filter((item) => item.document.isDefaultVariant);

  if (defaults.length > 1) {
    productError("Only one default variant is allowed");
  }

  // Automatically choose a default if none was selected.
  if (!defaults.length) {
    const preferred =
      result.find((item) => item.document.variantStatus === "Active") ||
      result[0];

    preferred.document.isDefaultVariant = true;
    defaults = [preferred];
  }

  if (
    productStatus === "Active" &&
    defaults[0].document.variantStatus !== "Active"
  ) {
    productError("Default variant must be active");
  }

  return result;
};

// ==========================================
// PRODUCT SUMMARY
// ==========================================

const calculateSummary = (variants) => {
  const active = variants.filter(
    (variant) => variant.variantStatus === "Active",
  );

  const totalStock = variants.reduce(
    (total, variant) => total + variant.variantStock,
    0,
  );

  const availableStock = active.reduce(
    (total, variant) =>
      total + variant.variantStock - variant.variantReservedStock,
    0,
  );

  if (
    !Number.isSafeInteger(totalStock) ||
    !Number.isSafeInteger(availableStock)
  ) {
    productError("Combined stock exceeds supported range");
  }

  return {
    productMinMRP: active.length
      ? Math.min(...active.map((v) => v.variantMRP))
      : 0,

    productMaxMRP: active.length
      ? Math.max(...active.map((v) => v.variantMRP))
      : 0,

    productMinPrice: active.length
      ? Math.min(...active.map((v) => v.variantSellingPrice))
      : 0,

    productMaxPrice: active.length
      ? Math.max(...active.map((v) => v.variantSellingPrice))
      : 0,

    productMaxDiscount: active.length
      ? Number(
          Math.max(
            ...active.map(
              (v) =>
                ((v.variantMRP - v.variantSellingPrice) / v.variantMRP) * 100,
            ),
          ).toFixed(2),
        )
      : 0,

    productTotalStock: totalStock,
    productAvailableStock: availableStock,
    productTotalVariants: variants.length,
    productInStock: availableStock > 0,
  };
};

// ==========================================
// IMAGE GROUP VALIDATION
// ==========================================

const normalizeAttributeImageGroups = ({
  groups,
  dimensions,
  mappingMap,
  variants,
}) => {
  if (!Array.isArray(groups) || groups.length > 100) {
    productError("Invalid attribute image groups");
  }

  const used = new Set();

  return groups.map((group) => {
    validateFields(group, ["attributeId", "attributeValue", "imageField"]);

    const id = normalizeId(group.attributeId);

    if (!dimensions.includes(id)) {
      productError("Image group must belong to a variant attribute");
    }

    const config = mappingMap.get(id);

    const value = validateAttributeValue(
      group.attributeValue,
      config.attribute,
      config.mapping,
    );

    const key = JSON.stringify([id, value]);

    if (used.has(key)) {
      productError("Duplicate attribute image group");
    }

    used.add(key);

    const variantExists = variants.some((variant) =>
      variant.document.variantAttributes.some(
        (item) => String(item.attributeId) === id && item.value === value,
      ),
    );

    if (!variantExists) {
      productError("Image group does not belong to any enabled variant");
    }

    if (
      typeof group.imageField !== "string" ||
      !/^attributeImages_[a-zA-Z0-9_-]{1,80}$/.test(group.imageField)
    ) {
      productError("Invalid attribute image field");
    }

    return {
      attributeId: id,
      attributeValue: value,
      attributeCode: config.attribute.attributeCode,
      imageField: group.imageField,
    };
  });
};

const validateImageFields = (
  imageGroups,
  attributeGroups,
  variants,
  productStatus,
) => {
  const expected = new Set(["commonImages"]);
  for (const [field, files] of Object.entries(imageGroups)) {
    if (!Array.isArray(files) || files.length > 10) {
      productError(`Invalid image count for ${field}`);
    }
  }

  if (productStatus === "Active" && !imageGroups.commonImages?.length) {
    productError("Active product requires common images");
  }

  const registerField = (field) => {
    if (expected.has(field)) {
      productError(`Duplicate image reference: ${field}`);
    }

    if (!imageGroups[field]?.length) {
      productError(`Missing image files for ${field}`);
    }

    expected.add(field);
  };

  for (const group of attributeGroups) {
    registerField(group.imageField);
  }

  for (const variant of variants) {
    if (variant.imageField) {
      registerField(variant.imageField);
    }
  }

  for (const field of Object.keys(imageGroups)) {
    if (!expected.has(field)) {
      productError(`Unreferenced image field: ${field}`);
    }
  }
};

// ==========================================
// DUPLICATE VALIDATION
// ==========================================

const checkDuplicates = async (
  productCode,
  productSlug,
  variants,
  session = null,
) => {
  const productExists = await Product.exists({
    $or: [{ productCode }, { productSlug }],
  }).session(session);

  if (productExists) {
    productError("Product code or slug already exists", 409);
  }

  const skus = variants.map((item) => item.document.variantSKU);

  const barcodes = variants
    .map((item) => item.document.variantBarcode)
    .filter((value) => value !== undefined);

  const conditions = [{ variantSKU: { $in: skus } }];

  if (barcodes.length) {
    conditions.push({
      variantBarcode: { $in: barcodes },
    });
  }

  const variantExists = await ProductVariant.exists({
    $or: conditions,
  }).session(session);

  if (variantExists) {
    productError("Variant SKU or barcode already exists", 409);
  }
};

// ==========================================
// CREATE PRODUCT
// ==========================================

export const createProduct = async (req, res) => {
  let session = null;

  const uploadedPublicIds = [];

  let transactionStarted = false;
  let committed = false;
  let productId = null;

  try {
    const adminId = req.user._id;

    const canManageCost = req.user.userRole.some((role) =>
      COST_ROLES.includes(role),
    );

    const data = parseProductData(req);

    const productName = textValue(data.productName, "Product name", 200, 3);

    const productType = data.productType ?? "Simple";
    const productStatus = data.productStatus ?? "Draft";

    if (!["Simple", "Variable"].includes(productType)) {
      productError("Invalid product type");
    }

    if (!["Draft", "Active"].includes(productStatus)) {
      productError("New product must be Draft or Active");
    }

    const productCode = normalizeCode(
      data.productCode == null ||
        (typeof data.productCode === "string" && !data.productCode.trim())
        ? generateProductCode()
        : data.productCode,
      "Product code",
      60,
    );

    const productSlug = textValue(
      data.productSlug ?? generateSlug(productName),
      "Product slug",
      250,
      1,
    ).toLowerCase();

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(productSlug)) {
      productError("Invalid product slug");
    }

    const productGST = numberValue(data.productGST, "GST", 0, 100);

    const productHSNCode = textValue(data.productHSNCode ?? "", "HSN code", 8);

    if (productHSNCode && !/^(?:\d{4}|\d{6}|\d{8})$/.test(productHSNCode)) {
      productError("Invalid HSN code");
    }

    // 1. Validate category and brand.

    const { category, mappingMap } = await getProductCategory(
      data.productCategory,
    );

    const brandId = await validateProductBrand(data.productBrand);

    // 2. Validate common and variant attributes.

    const dimensions = validateVariantConfiguration(
      productType,
      data.productVariantAttributes ?? [],
      mappingMap,
    );

    const commonAttributes = validateProductAttributes(
      data.productAttributes ?? [],
      mappingMap,
      dimensions,
      productStatus === "Active",
    );

    // 3. Validate only enabled variants.

    const variants = normalizeVariants({
      variants: data.variants,
      productType,
      productCode,
      dimensions,
      mappingMap,
      productStatus,
      canManageCost,
      adminId,
    });

    const variantDocuments = variants.map((item) => item.document);

    const summary = calculateSummary(variantDocuments);

    if (productStatus === "Active" && summary.productMinPrice <= 0) {
      productError("At least one active variant is required");
    }

    // 4. Validate image groups.

    const attributeGroups = normalizeAttributeImageGroups({
      groups: data.attributeImageGroups ?? [],
      dimensions,
      mappingMap,
      variants,
    });

    const groupAttributeIds = [
      ...new Set(attributeGroups.map((item) => item.attributeId)),
    ];

    const rawPriority = data.productImageAttributePriority ?? groupAttributeIds;

    if (!Array.isArray(rawPriority)) {
      productError("Invalid image attribute priority");
    }

    const imagePriority = rawPriority.map(normalizeId);

    if (
      imagePriority.length !== groupAttributeIds.length ||
      new Set(imagePriority).size !== imagePriority.length ||
      imagePriority.some((id) => !groupAttributeIds.includes(id))
    ) {
      productError("Invalid image attribute priority");
    }

    const imageGroups = req.productImageGroups || {};

    validateImageFields(imageGroups, attributeGroups, variants, productStatus);

    // 5. Check duplicates before uploading.

    await checkDuplicates(productCode, productSlug, variants);

    productId = new mongoose.Types.ObjectId();

    const productDocument = {
      _id: productId,

      productName,
      productSlug,
      productCode,

      productShortDescription: textValue(
        data.productShortDescription ?? "",
        "Short description",
        500,
      ),

      productDescription: textValue(
        data.productDescription ?? "",
        "Product description",
        30000,
      ),

      productCategory: category._id,

      productCategoryAncestors: category.categoryAncestors || [],

      productBrand: brandId,

      productTags: normalizeTags(data.productTags ?? []),

      productType,

      productAttributes: commonAttributes,

      productVariantAttributes: dimensions,

      productImages: [],
      productAttributeImages: [],

      productImageAttributePriority: imagePriority,

      productGST,
      productHSNCode,

      productFeatured: booleanValue(
        data.productFeatured ?? false,
        "productFeatured",
      ),

      productReturnPolicy: normalizeReturnPolicy(
        data.productReturnPolicy ?? {},
      ),

      productSEO: normalizeSEO(data.productSEO ?? {}),

      productStatus,

      productPublishedAt: productStatus === "Active" ? new Date() : null,

      ...summary,

      createdBy: adminId,
    };

    // Validate variants before external uploads.

    for (const variant of variantDocuments) {
      variant.productId = productId;

      await new ProductVariant(variant).validate();
    }

    // Validate product fields before external uploads using temporary image
    // references. These are never persisted or returned to the client.
    const placeholder = (field) =>
      (imageGroups[field] || []).map((_, index) => ({
        publicId: `validation-only/${field}/${index}`,
        url: `https://example.invalid/${field}/${index}`,
        altText: productName,
        isPrimary: index === 0,
        sortOrder: index,
      }));
    await new Product({
      ...productDocument,
      productImages: placeholder("commonImages"),
      productAttributeImages: attributeGroups.map((group) => ({
        attributeId: group.attributeId,
        attributeValue: group.attributeValue,
        images: placeholder(group.imageField),
      })),
    }).validate();

    // 6. Compress and upload images.

    const uploadGroup = async ({ field, type, folderType, folderData }) => {
      const files = imageGroups[field] || [];

      if (!files.length) {
        return [];
      }

      const images = await uploadMultipleImages({
        files,
        type,
        folderType,
        folderData,
        altText: productName,
      });

      for (const image of images) {
        uploadedPublicIds.push(image.publicId);
      }

      return images.map(imageReference);
    };

    // Common product images.

    productDocument.productImages = await uploadGroup({
      field: "commonImages",
      type: "product",
      folderType: "product",
      folderData: {
        productCode,
      },
    });

    // Shared attribute images.

    for (const group of attributeGroups) {
      const images = await uploadGroup({
        field: group.imageField,
        type: "product",
        folderType: "attribute",
        folderData: {
          productCode,
          attributeCode: group.attributeCode,
          attributeValue: String(group.attributeValue),
        },
      });

      productDocument.productAttributeImages.push({
        attributeId: group.attributeId,
        attributeValue: group.attributeValue,
        images,
      });
    }

    // Individual variant images.

    for (const variant of variants) {
      if (!variant.imageField) {
        continue;
      }

      variant.document.variantImages = await uploadGroup({
        field: variant.imageField,
        type: "variant",
        folderType: "variant",
        folderData: {
          productCode,
          variantSKU: variant.document.variantSKU,
        },
      });
    }

    await new Product(productDocument).validate();

    // 7. Create opening inventory records.

    const openingInventory = variantDocuments
      .filter((variant) => variant.variantStock > 0)
      .map((variant) => ({
        productId,

        variantId: variant._id,

        transactionType: "OpeningStock",

        quantity: variant.variantStock,

        stockChange: variant.variantStock,

        reservedStockChange: 0,

        previousStock: 0,

        newStock: variant.variantStock,

        previousReservedStock: 0,

        newReservedStock: 0,

        transactionReason: "Initial product creation",

        idempotencyKey: `opening-stock:${variant._id}`,

        performedBy: adminId,

        performedByType: "Staff",
      }));

    // 8. Save everything inside one transaction.

    session = await mongoose.startSession();

    transactionStarted = true;

    await session.withTransaction(
      async () => {
        // Revalidate master data after image uploads.

        const latest = await getProductCategory(
          data.productCategory,
          true,
          session,
        );

        await validateProductBrand(data.productBrand, session);

        const latestDimensions = validateVariantConfiguration(
          productType,
          dimensions,
          latest.mappingMap,
        );

        validateProductAttributes(
          commonAttributes,
          latest.mappingMap,
          latestDimensions,
          productStatus === "Active",
        );

        for (const variant of variantDocuments) {
          validateVariantAttributes(
            variant.variantAttributes,
            latestDimensions,
            latest.mappingMap,
          );
        }

        normalizeAttributeImageGroups({
          groups: data.attributeImageGroups ?? [],
          dimensions: latestDimensions,
          mappingMap: latest.mappingMap,
          variants,
        });

        productDocument.productCategoryAncestors =
          latest.category.categoryAncestors || [];

        await checkDuplicates(productCode, productSlug, variants, session);

        await Product.create([productDocument], { session });

        await ProductVariant.insertMany(variantDocuments, {
          session,
          ordered: true,
        });

        if (openingInventory.length) {
          await InventoryTransaction.insertMany(openingInventory, {
            session,
            ordered: true,
          });
        }
      },
      {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        readPreference: "primary",
      },
    );

    committed = true;

    // 9. Return created product.

    const safeVariants = variantDocuments.map((variant) => {
      const result = { ...variant };

      delete result.variantCostPrice;

      return {
        ...result,

        variantAvailableStock:
          variant.variantStock - variant.variantReservedStock,

        variantDiscount: Number(
          (
            ((variant.variantMRP - variant.variantSellingPrice) /
              variant.variantMRP) *
            100
          ).toFixed(2),
        ),
      };
    });

    if (res.headersSent || res.destroyed) return;

    return res.status(201).json({
      success: true,
      message: "Product created successfully",

      data: {
        ...productDocument,

        variants: safeVariants,
      },
    });
  } catch (error) {
    // Cloudinary is outside the MongoDB transaction.
    // Never delete images if the commit outcome is uncertain.

    const unknownCommit =
      error.hasErrorLabel?.("UnknownTransactionCommitResult") === true;

    let safeToCleanup = !transactionStarted;

    if (transactionStarted && !committed && !unknownCommit) {
      const confirmedFailure =
        error.statusCode ||
        error.code === 11000 ||
        error.name === "ValidationError" ||
        error.name === "CastError" ||
        error.name === "VersionError";

      safeToCleanup = Boolean(confirmedFailure);
    }

    if (!committed && safeToCleanup) {
      const results = await Promise.allSettled(
        uploadedPublicIds.map((id) => cleanupImage(id)),
      );
      results.forEach((result, index) => {
        if (result.status === "rejected" || result.value === false) {
          console.error(
            "Product image cleanup pending",
            uploadedPublicIds[index],
          );
        }
      });
    } else if (!committed && uploadedPublicIds.length) {
      console.error("Product creation requires reconciliation", {
        productId: String(productId),
        publicIds: uploadedPublicIds,
      });
    }

    if (res.headersSent || res.destroyed) return;

    if (unknownCommit) {
      return res.status(503).json({
        success: false,
        code: "PRODUCT_CREATION_OUTCOME_UNKNOWN",
        message:
          "Product creation outcome is uncertain. Check existing products before retrying.",
      });
    }

    if (
      Number.isInteger(error.statusCode) &&
      error.statusCode >= 400 &&
      error.statusCode <= 599
    ) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    if (error.code === 11000 || error.name === "VersionError") {
      return res.status(409).json({
        success: false,
        message:
          "Duplicate product code, slug, SKU or barcode, or concurrent update",
      });
    }

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (
      error.hasErrorLabel?.("TransientTransactionError") ||
      error.code === 112
    ) {
      return res.status(409).json({
        success: false,
        code: "PRODUCT_CREATION_CONFLICT",
        message:
          "A concurrent database operation interrupted product creation. Please check existing products and retry.",
      });
    }

    console.error("Create product error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create product",
    });
  } finally {
    if (session) {
      try {
        await session.endSession();
      } catch (error) {
        console.error("Product creation session cleanup failed", error);
      }
    }
  }
};
