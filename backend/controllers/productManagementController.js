import Product from "../models/productModel.js";
import ProductVariant from "../models/productVariantModel.js";

import {
  isObject,
  getProductCategory,
  validateProductBrand,
  validateProductAttributes,
  validateVariantConfiguration,
  validateVariantAttributes,
} from "../services/productValidationService.js";

import {
  handle,
  ok,
  fail,
  id,
  fields,
  transaction,
  product,
  editable,
  refreshProductSummary,
  safeVariant,
} from "../services/productSummaryService.js";

// ==========================================
// PRODUCT CONFIGURATION
// ==========================================

const PRODUCT_STATUSES = ["Draft", "Active", "Inactive", "Archived"];

const ALLOWED_STATUS_TRANSITIONS = {
  Draft: ["Active", "Inactive", "Archived"],
  Active: ["Inactive", "Archived"],
  Inactive: ["Active", "Archived"],
  Archived: [],
};

const PRODUCT_TYPES = ["Simple", "Variable"];

const PRODUCT_SORTS = {
  latest: {
    createdAt: -1,
    _id: -1,
  },

  oldest: {
    createdAt: 1,
    _id: 1,
  },

  priceLow: {
    productMinPrice: 1,
    _id: 1,
  },

  priceHigh: {
    productMinPrice: -1,
    _id: 1,
  },

  name: {
    productName: 1,
    _id: 1,
  },

  stockLow: {
    productAvailableStock: 1,
    _id: 1,
  },

  stockHigh: {
    productAvailableStock: -1,
    _id: 1,
  },
};

// ==========================================
// EDITABLE PRODUCT FIELDS
// ==========================================

const EDITABLE_FIELDS = [
  "productName",
  "productShortDescription",
  "productDescription",
  "productBrand",
  "productTags",
  "productAttributes",
  "productGST",
  "productHSNCode",
  "productFeatured",
  "productReturnPolicy",
  "productSEO",
];

// ==========================================
// PRODUCT LIST PROJECTION
// ==========================================

const PRODUCT_LIST_FIELDS = [
  "_id",
  "productName",
  "productSlug",
  "productCode",
  "productShortDescription",
  "productCategory",
  "productBrand",
  "productType",
  "productImages",
  "productMinMRP",
  "productMaxMRP",
  "productMinPrice",
  "productMaxPrice",
  "productMaxDiscount",
  "productTotalStock",
  "productAvailableStock",
  "productTotalVariants",
  "productInStock",
  "productAvgRating",
  "productTotalReviews",
  "productStatus",
  "productFeatured",
  "productPublishedAt",
  "createdAt",
  "updatedAt",
].join(" ");

// ==========================================
// VALIDATE PAGINATION
// ==========================================

const pageArgs = (query) => {
  const parseInteger = (value, defaultValue, maximum, name) => {
    if (value === undefined) {
      return defaultValue;
    }

    if (typeof value !== "string" || !/^\d+$/.test(value)) {
      fail(`Invalid ${name}`);
    }

    const parsed = Number(value);

    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
      fail(`Invalid ${name}`);
    }

    return parsed;
  };

  return {
    page: parseInteger(query.page, 1, 100000, "page"),

    limit: parseInteger(query.limit, 20, 100, "limit"),
  };
};

// ==========================================
// ESCAPE SEARCH REGEX
// ==========================================

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ==========================================
// VALIDATE STRING
// ==========================================

const validateString = (value, name, maxLength, minLength = 0) => {
  if (typeof value !== "string") {
    fail(`${name} must be a string`);
  }

  const normalized = value.trim();

  if (normalized.length < minLength || normalized.length > maxLength) {
    fail(
      `${name} must contain between ${minLength} and ${maxLength} characters`,
    );
  }

  return normalized;
};

// ==========================================
// VALIDATE BOOLEAN
// ==========================================

const validateBoolean = (value, name) => {
  if (typeof value !== "boolean") {
    fail(`${name} must be boolean`);
  }

  return value;
};

// ==========================================
// VALIDATE STRING ARRAY
// ==========================================

const validateStringArray = (value, name, maxItems = 30, maxLength = 100) => {
  if (!Array.isArray(value) || value.length > maxItems) {
    fail(`${name} must contain a maximum of ${maxItems} values`);
  }

  const normalized = value.map((item) =>
    validateString(item, name, maxLength, 1),
  );

  const uniqueValues = new Set(normalized.map((item) => item.toLowerCase()));

  if (uniqueValues.size !== normalized.length) {
    fail(`Duplicate values in ${name}`);
  }

  return normalized;
};

// ==========================================
// VALIDATE GST
// ==========================================

const validateGST = (value) => {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  ) {
    fail("GST must be a number between 0 and 100");
  }

  return value;
};

// ==========================================
// VALIDATE HSN CODE
// ==========================================

const validateHSNCode = (value) => {
  if (typeof value !== "string") {
    fail("HSN code must be a string");
  }

  const normalized = value.trim();

  if (normalized !== "" && !/^(?:\d{4}|\d{6}|\d{8})$/.test(normalized)) {
    fail("HSN code must contain 4, 6 or 8 digits");
  }

  return normalized;
};

// ==========================================
// CONVERT NESTED DOCUMENT TO PLAIN OBJECT
// ==========================================

const safeProduct = (document) => {
  const result = document.toObject();
  delete result.__v;
  return result;
};

const toPlainObject = (value) => {
  if (value && typeof value.toObject === "function") {
    return value.toObject();
  }

  return value || {};
};

// ==========================================
// VALIDATE AND MERGE SEO
// ==========================================

const validateSEO = (value, existingSEO) => {
  if (!isObject(value)) {
    fail("Invalid product SEO");
  }

  const allowed = ["metaTitle", "metaDescription", "metaKeywords"];

  fields(value, allowed);

  const result = {
    ...toPlainObject(existingSEO),
  };

  if (Object.hasOwn(value, "metaTitle")) {
    result.metaTitle = validateString(value.metaTitle, "Meta title", 160);
  }

  if (Object.hasOwn(value, "metaDescription")) {
    result.metaDescription = validateString(
      value.metaDescription,
      "Meta description",
      320,
    );
  }

  if (Object.hasOwn(value, "metaKeywords")) {
    result.metaKeywords = validateStringArray(
      value.metaKeywords,
      "Meta keywords",
      30,
      100,
    );
  }

  return result;
};

// ==========================================
// VALIDATE AND MERGE RETURN POLICY
// ==========================================

const validateReturnPolicy = (value, productDocument) => {
  if (!isObject(value)) fail("Invalid product return policy");
  fields(value, ["isReturnable", "returnDays", "isReplaceable", "replacementDays"]);
  const merged = { ...toPlainObject(productDocument.productReturnPolicy), ...value };
  const isReturnable = validateBoolean(merged.isReturnable ?? false, "isReturnable");
  const isReplaceable = validateBoolean(merged.isReplaceable ?? false, "isReplaceable");
  const days = (key, enabled) => {
    const n = merged[key] === undefined ? 0 : merged[key];
    if (!Number.isSafeInteger(n) || n < 0 || n > 365) fail(`Invalid ${key}`);
    if (enabled && n === 0) fail(`${key} must be greater than zero`);
    return enabled ? n : 0;
  };
  return {
    isReturnable,
    returnDays: days("returnDays", isReturnable),
    isReplaceable,
    replacementDays: days("replacementDays", isReplaceable),
  };
};

// ==========================================
// GET ALL PRODUCTS
// ==========================================

export const getAllProducts = handle(async (req, res) => {
  const query = req.query;

  const { page, limit } = pageArgs(query);

  const filter = {};

  // ======================================
  // PRODUCT SEARCH
  // ======================================

  if (query.search !== undefined) {
    if (typeof query.search !== "string" || query.search.length > 100) {
      fail("Invalid search");
    }

    const search = query.search.trim();

    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");

      filter.$or = [
        { productName: regex },
        { productCode: regex },
        { productSlug: regex },
      ];
    }
  }

  // ======================================
  // PRODUCT STATUS FILTER
  // ======================================

  if (query.productStatus !== undefined) {
    if (!PRODUCT_STATUSES.includes(query.productStatus)) {
      fail("Invalid product status");
    }

    filter.productStatus = query.productStatus;
  }

  // ======================================
  // PRODUCT TYPE FILTER
  // ======================================

  if (query.productType !== undefined) {
    if (!PRODUCT_TYPES.includes(query.productType)) {
      fail("Invalid product type");
    }

    filter.productType = query.productType;
  }

  // ======================================
  // CATEGORY FILTER
  // ======================================

  if (query.categoryId !== undefined) {
    if (typeof query.categoryId !== "string") {
      fail("Invalid category ID");
    }

    filter.productCategory = id(query.categoryId);
  }

  // ======================================
  // BRAND FILTER
  // ======================================

  if (query.brandId !== undefined) {
    if (typeof query.brandId !== "string") {
      fail("Invalid brand ID");
    }

    filter.productBrand = id(query.brandId);
  }

  // ======================================
  // STOCK AND FEATURED FILTERS
  // ======================================

  for (const key of ["productInStock", "productFeatured"]) {
    if (query[key] === undefined) {
      continue;
    }

    if (!["true", "false"].includes(query[key])) {
      fail(`Invalid ${key}`);
    }

    filter[key] = query[key] === "true";
  }

  // ======================================
  // SORTING
  // ======================================

  const sortKey = query.sort ?? "latest";

  if (typeof sortKey !== "string" || !Object.hasOwn(PRODUCT_SORTS, sortKey)) {
    fail("Invalid sort");
  }

  const sort = PRODUCT_SORTS[sortKey];

  // ======================================
  // FETCH PRODUCTS AND TOTAL COUNT
  // ======================================

  const [items, total] = await Promise.all([
    Product.find(filter)
      .select(PRODUCT_LIST_FIELDS)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("productCategory", "categoryName categorySlug")
      .populate("productBrand", "brandName brandSlug")
      .lean(),

    Product.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit);

  // ======================================
  // SEND RESPONSE
  // ======================================

  return ok(res, {
    items,

    pagination: {
      page,
      limit,
      total,
      totalPages,

      hasNextPage: page < totalPages,

      hasPreviousPage: page > 1,
    },
  });
});

// ==========================================
// GET PRODUCT BY ID
// ==========================================

export const getProductById = handle(async (req, res) => {
  const productDocument = await product(req);

  // FETCH ALL VARIANTS
  // INCLUDE ARCHIVED VARIANTS FOR ADMIN

  const variants = await ProductVariant.find({
    productId: productDocument._id,
  })
    .select("-variantCostPrice -__v")
    .sort({
      variantSortOrder: 1,
      _id: 1,
    });

  const result = safeProduct(productDocument);

  return ok(res, {
    ...result,

    variants: variants.map(safeVariant),
  });
});

// ==========================================
// EDIT PRODUCT INFORMATION
// ==========================================

export const editProduct = handle(async (req, res) => {
  // VALIDATE REQUEST FIELDS

  fields(req.body, EDITABLE_FIELDS);

  if (Object.keys(req.body).length === 0) {
    fail("No product changes provided");
  }

  // ======================================
  // START DATABASE TRANSACTION
  // ======================================

  const result = await transaction(async (session) => {
    const productDocument = await product(req, session);

    // PREVENT ARCHIVED PRODUCT EDITING

    editable(productDocument);

    const body = req.body;

    // ==================================
    // PRODUCT NAME
    // ==================================

    if (Object.hasOwn(body, "productName")) {
      productDocument.productName = validateString(
        body.productName,
        "Product name",
        200,
        3,
      );
    }

    // ==================================
    // SHORT DESCRIPTION
    // ==================================

    if (Object.hasOwn(body, "productShortDescription")) {
      productDocument.productShortDescription = validateString(
        body.productShortDescription,
        "Short description",
        500,
      );
    }

    // ==================================
    // PRODUCT DESCRIPTION
    // ==================================

    if (Object.hasOwn(body, "productDescription")) {
      productDocument.productDescription = validateString(
        body.productDescription,
        "Product description",
        30000,
      );
    }

    // ==================================
    // PRODUCT BRAND
    // ==================================

    if (Object.hasOwn(body, "productBrand")) {
      productDocument.productBrand = await validateProductBrand(
        body.productBrand,
        session,
      );
    }

    // ==================================
    // PRODUCT TAGS
    // ==================================

    if (Object.hasOwn(body, "productTags")) {
      productDocument.productTags = validateStringArray(
        body.productTags,
        "Product tags",
        30,
        100,
      );
    }

    // ==================================
    // COMMON PRODUCT ATTRIBUTES
    // ==================================

    if (Object.hasOwn(body, "productAttributes")) {
      const { mappingMap } = await getProductCategory(
        String(productDocument.productCategory),
        productDocument.productStatus === "Active",
        session,
      );

      const dimensions = validateVariantConfiguration(
        productDocument.productType,

        productDocument.productVariantAttributes.map(String),

        mappingMap,
      );

      productDocument.productAttributes = validateProductAttributes(
        body.productAttributes,
        mappingMap,
        dimensions,

        productDocument.productStatus === "Active",
      );
    }

    // ==================================
    // PRODUCT GST
    // ==================================

    if (Object.hasOwn(body, "productGST")) {
      productDocument.productGST = validateGST(body.productGST);
    }

    // ==================================
    // PRODUCT HSN CODE
    // ==================================

    if (Object.hasOwn(body, "productHSNCode")) {
      productDocument.productHSNCode = validateHSNCode(body.productHSNCode);
    }

    // ==================================
    // FEATURED PRODUCT
    // ==================================

    if (Object.hasOwn(body, "productFeatured")) {
      productDocument.productFeatured = validateBoolean(
        body.productFeatured,
        "Product featured",
      );
    }

    // ==================================
    // PRODUCT RETURN POLICY
    // ==================================

    if (Object.hasOwn(body, "productReturnPolicy")) {
      productDocument.productReturnPolicy = validateReturnPolicy(
        body.productReturnPolicy,
        productDocument,
      );
    }

    // ==================================
    // PRODUCT SEO
    // ==================================

    if (Object.hasOwn(body, "productSEO")) {
      productDocument.productSEO = validateSEO(
        body.productSEO,
        productDocument.productSEO,
      );
    }

    // ==================================
    // UPDATE AUDIT INFORMATION
    // ==================================

    productDocument.updatedBy = req.user._id;

    // ==================================
    // SAVE PRODUCT
    // ==================================

    await productDocument.save({
      session,
    });

    return productDocument;
  });

  return ok(res, safeProduct(result));
});

// ==========================================
// UPDATE PRODUCT STATUS
// ==========================================

export const updateProductStatus = handle(async (req, res) => {
  fields(req.body, ["productStatus"]);

  const status = req.body.productStatus;

  if (!PRODUCT_STATUSES.includes(status)) {
    fail("Invalid product status");
  }

  // ======================================
  // START DATABASE TRANSACTION
  // ======================================

  const result = await transaction(async (session) => {
    const productDocument = await product(req, session);

    // ==================================
    // HANDLE IDENTICAL STATUS REQUEST
    // ==================================

    if (productDocument.productStatus === status) {
      return productDocument;
    }

    // ==================================
    // PREVENT ARCHIVED PRODUCT UPDATES
    // ==================================

    editable(productDocument);

    if (
      !ALLOWED_STATUS_TRANSITIONS[productDocument.productStatus]?.includes(
        status,
      )
    ) {
      fail(
        `Cannot change product status from ${productDocument.productStatus} to ${status}`,
        409,
      );
    }

    // ==================================
    // FETCH ALL PRODUCT VARIANTS
    // ==================================

    const variants = await ProductVariant.find({
      productId: productDocument._id,
    }).session(session);

    // ==================================
    // ARCHIVE VALIDATION
    // ==================================

    if (status === "Archived") {
      const hasReservations = variants.some(
        (variant) => variant.variantReservedStock > 0,
      );

      if (hasReservations) {
        fail("Release reservations before archiving", 409);
      }

      if (variants.some((variant) => variant.variantStock > 0)) {
        fail("Clear existing inventory before archiving", 409);
      }
    }

    // ==================================
    // ACTIVE PRODUCT VALIDATION
    // ==================================

    if (status === "Active") {
      // VALIDATE CATEGORY

      const { mappingMap } = await getProductCategory(
        String(productDocument.productCategory),
        true,
        session,
      );

      // VALIDATE BRAND

      await validateProductBrand(productDocument.productBrand, session);

      // VALIDATE VARIANT CONFIGURATION

      const dimensions = validateVariantConfiguration(
        productDocument.productType,

        productDocument.productVariantAttributes.map(String),

        mappingMap,
      );

      // VALIDATE REQUIRED COMMON ATTRIBUTES

      validateProductAttributes(
        productDocument.productAttributes.map((item) => toPlainObject(item)),

        mappingMap,

        dimensions,

        true,
      );

      // FETCH ACTIVE VARIANTS

      const activeVariants = variants.filter(
        (variant) => variant.variantStatus === "Active",
      );

      if (activeVariants.length === 0) {
        fail("Active product requires at least one active variant");
      }

      // VALIDATE DEFAULT VARIANT

      const defaultVariants = variants.filter(
        (variant) => variant.isDefaultVariant,
      );

      if (defaultVariants.length !== 1) {
        fail("Product requires exactly one default variant");
      }

      if (defaultVariants[0].variantStatus !== "Active") {
        fail("Default variant must be active");
      }

      // VALIDATE ALL NON-ARCHIVED VARIANT ATTRIBUTES

      for (const variant of variants.filter((item) => item.variantStatus !== "Archived")) {
        validateVariantAttributes(
          variant.variantAttributes.map((item) => toPlainObject(item)),

          dimensions,

          mappingMap,
        );
      }

      // VALIDATE COMMON PRODUCT IMAGES

      if (!productDocument.productImages?.length) {
        fail("Common product images are required");
      }

      // SET FIRST PUBLICATION DATE

      productDocument.productPublishedAt ??= new Date();
    }

    // ==================================
    // UPDATE PRODUCT STATUS
    // ==================================

    productDocument.productStatus = status;

    productDocument.updatedBy = req.user._id;

    // ==================================
    // REFRESH PRODUCT SUMMARY
    // ==================================

    return refreshProductSummary(productDocument, session);
  });

  return ok(res, safeProduct(result));
});
