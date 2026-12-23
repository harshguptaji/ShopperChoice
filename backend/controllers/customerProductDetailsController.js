// backend/controllers/customerProductDetailsController.js
// Public customer product details and approved review listing.
// All prices are integer paise, consistent with the product listing API.

import Product from "../models/productModel.js";
import ProductVariant from "../models/productVariantModel.js";
import Category from "../models/categoryModel.js";
import Attribute from "../models/attributeModel.js";
import ProductReview from "../models/productReviewModel.js";
import { approvedReviewMatch } from "../services/productReviewService.js";

import {
  buildPublicProductStages,
  buildMatchingVariantStages,
  parseCustomerCatalogQuery,
} from "./customerProductController.js";

import {
  resolveProductImages,
  sanitizeProductImages,
} from "../services/productImageResolverService.js";

// ==========================================
// CONFIGURATION AND VALIDATION
// ==========================================

const MAX_VARIANTS = 500;
const REVIEW_PREVIEW_LIMIT = 5;
const QUERY_TIMEOUT = 10000;

const fail = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const id = (value) => String(value?._id ?? value ?? "").toLowerCase();

const validSlug = (value) => {
  if (
    typeof value !== "string" ||
    value.length > 250 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
  ) {
    fail("Invalid product slug");
  }
  return value;
};

const validVariantId = (value) => {
  if (value === undefined) return null;
  if (typeof value !== "string" || !/^[a-fA-F0-9]{24}$/.test(value)) {
    fail("Invalid variant ID");
  }
  return value.toLowerCase();
};

const validPage = (value, name, fallback, maximum) => {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    fail(`Invalid ${name}`);
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || number > maximum) {
    fail(`Invalid ${name}`);
  }
  return number;
};

const assertQueryFields = (query, allowed) => {
  for (const key of Object.keys(query)) {
    if (!allowed.includes(key)) fail(`Unsupported query parameter: ${key}`);
  }
};

const readError = (res, error) => {
  if ([400, 404, 409, 503].includes(error.statusCode)) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (error.code === 50) {
    return res.status(503).json({
      success: false,
      message: "Product information is temporarily busy. Please retry.",
    });
  }

  console.error("Customer product details error:", error);
  return res.status(500).json({
    success: false,
    message: "Unable to load product information",
  });
};

// ==========================================
// PUBLIC PRODUCT ACCESS
// ==========================================

// Reuse the listing controller's visibility rules.
// Active category, active ancestors, and active brand when present.
// The detail URL is the product slug, not an admin product ID.

export const findPublicProductBySlug = async (
  slug,
  { includeDetails = true } = {},
) => {
  const filters = await parseCustomerCatalogQuery({});
  const stages = buildPublicProductStages(filters);

  // Reuse the final public listing projection and add detail-only fields.
  // No cost, MLM configuration, staff IDs or internal notes are loaded.
  const last = stages.length - 1;

  if (includeDetails) {
    stages[last] = {
      $project: {
        ...stages[last].$project,
        productDescription: 1,
        productImages: 1,
        productAttributeImages: 1,
        productImageAttributePriority: 1,
        productReturnPolicy: 1,
        productSEO: 1,
        productGST: 1,
      },
    };
  }

  const rows = await Product.aggregate([
    { $match: { productSlug: validSlug(slug) } },
    ...stages,
    { $limit: 1 },
  ]).option({ maxTimeMS: QUERY_TIMEOUT });

  if (!rows[0]) fail("Product not found", 404);
  return rows[0];
};

// ==========================================
// ACTIVE VARIANT MATRIX
// ==========================================

const findActiveVariants = async (productId) => {
  const filters = await parseCustomerCatalogQuery({});
  const stages = buildMatchingVariantStages(filters);
  const last = stages.length - 1;

  // Matching stages enforce active status, valid price and current
  // available stock (physical stock minus reserved stock).
  stages[last] = {
    $project: {
      ...stages[last].$project,
      variantImages: 1,
    },
  };

  const variants = await ProductVariant.aggregate([
    { $match: { productId } },
    ...stages,
    {
      $sort: {
        isDefaultVariant: -1,
        inStock: -1,
        variantSortOrder: 1,
        _id: 1,
      },
    },
    { $limit: MAX_VARIANTS + 1 },
  ]).option({ maxTimeMS: QUERY_TIMEOUT });

  if (!variants.length) fail("Product not found", 404);

  // Never silently truncate the matrix because that would incorrectly
  // disable combinations. Very large products need a paged matrix API.
  if (variants.length > MAX_VARIANTS) {
    fail("This product has too many variants to load at once", 503);
  }

  return variants;
};

// ==========================================
// ATTRIBUTE DEFINITIONS AND DISPLAY LABELS
// ==========================================

const loadAttributeDefinitions = async (product, variants) => {
  const attributeIds = new Map();

  const add = (value) => {
    if (value && id(value)) attributeIds.set(id(value), value);
  };

  for (const attribute of product.productAttributes || []) {
    add(attribute.attributeId);
  }
  for (const attributeId of product.productVariantAttributes || []) {
    add(attributeId);
  }
  for (const variant of variants) {
    for (const attribute of variant.variantAttributes || []) {
      add(attribute.attributeId);
    }
  }

  if (!attributeIds.size) return new Map();

  const definitions = await Attribute.find({
    _id: { $in: [...attributeIds.values()] },
    attributeStatus: "Active",
  })
    .select(
      "_id attributeName attributeCode attributeType attributeUnit " +
        "attributeOptions attributeSortOrder",
    )
    .maxTimeMS(QUERY_TIMEOUT)
    .lean();

  return new Map(
    definitions.map((attribute) => [id(attribute._id), attribute]),
  );
};

const attributeMetadata = (definitions, attributeId) => {
  const definition = definitions.get(id(attributeId));

  // Preserve a valid SKU's actual stored value even if legacy attribute
  // metadata is missing. Only live metadata is exposed.
  return {
    attributeId: id(attributeId),
    attributeName: definition?.attributeName || "Option",
    attributeCode: definition?.attributeCode || null,
    attributeType: definition?.attributeType || null,
    attributeUnit: definition?.attributeUnit || "",
    sortOrder: definition?.attributeSortOrder || 0,
  };
};

const optionMetadata = (definitions, attributeId, value) => {
  const definition = definitions.get(id(attributeId));
  const option = (definition?.attributeOptions || []).find(
    (item) => item.isActive === true && item.value === value,
  );

  const fallbackLabel =
    typeof value === "boolean" ? (value ? "Yes" : "No") : String(value ?? "");

  return {
    value,
    label: option?.label || fallbackLabel,
    colorCode: option?.colorCode || null,
    sortOrder: option?.sortOrder || 0,
  };
};

const formatAttribute = (definitions, attribute) => {
  const metadata = attributeMetadata(definitions, attribute.attributeId);
  const values = Array.isArray(attribute.value)
    ? attribute.value
    : [attribute.value];

  const options = values.map((value) =>
    optionMetadata(definitions, attribute.attributeId, value),
  );

  const displayValue = options
    .map((option) =>
      metadata.attributeType === "Number" && metadata.attributeUnit
        ? `${option.label} ${metadata.attributeUnit}`
        : option.label,
    )
    .join(", ");

  return {
    ...metadata,
    value: attribute.value,
    displayValue,
    options,
  };
};

const formatAttributes = (definitions, attributes) =>
  (attributes || []).map((attribute) =>
    formatAttribute(definitions, attribute),
  );

// ==========================================
// GALLERY DEDUPLICATION
// ==========================================

// Variants sharing the same color images should use one gallery.
// Exact variant images still take priority over shared images.
// This allows instant image switching on the frontend with less duplication.

const createGalleryRegistry = () => {
  const lookup = new Map();
  const galleries = [];

  const add = (gallery) => {
    const signature = JSON.stringify({
      images: gallery.images,
      imageSource: gallery.imageSource,
      matchedAttribute: gallery.matchedAttribute,
    });

    if (lookup.has(signature)) return lookup.get(signature);

    const galleryId = `gallery-${galleries.length + 1}`;

    lookup.set(signature, galleryId);
    galleries.push({ galleryId, ...gallery });

    return galleryId;
  };

  return { add, galleries };
};

const formatVariant = (variant, definitions, gallery, galleryId) => ({
  _id: id(variant._id),
  variantSKU: variant.variantSKU,
  variantName: variant.variantName || "",
  variantAttributes: formatAttributes(definitions, variant.variantAttributes),
  variantMRP: variant.variantMRP,
  variantSellingPrice: variant.variantSellingPrice,
  discountPercentage: variant.discountPercentage,
  variantAvailableStock: variant.availableStock,
  isInStock: variant.inStock,
  isLowStock: variant.isLowStock,
  isDefaultVariant: Boolean(variant.isDefaultVariant),
  galleryId,
  primaryImage: gallery.primaryImage,
  imageSource: gallery.imageSource,
  imageCount: gallery.imageCount,
});

// ==========================================
// VARIANT SELECTION
// ==========================================

// Compare values with strict types: false is not "false", and 8 is not "8".
const valueFor = (variant, attributeId) =>
  (variant.variantAttributes || []).find(
    (attribute) => id(attribute.attributeId) === id(attributeId),
  )?.value;

const sameValue = (first, second) => first === second;

const isScalar = (value) =>
  typeof value === "string" ||
  typeof value === "boolean" ||
  (typeof value === "number" && Number.isFinite(value));

const optionKey = (value) => JSON.stringify(value);

const sortOptions = (a, b) => {
  const order = a.sortOrder - b.sortOrder;
  if (order) return order;
  if (typeof a.value === "number" && typeof b.value === "number") {
    return a.value - b.value;
  }
  return a.label.localeCompare(b.label, undefined, { numeric: true });
};

// The original matrix is already ordered using the same preference as
// the listing controller. Prefer an in-stock option for a new choice,
// but preserve the requested/current variant when explicitly selected.

const recommendVariant = (candidates, selected, dimensionIds, currentId) => {
  if (!candidates.length) return null;

  const existing = candidates.find((v) => v._id === selected._id);
  if (existing) return existing;

  const otherDimensions = dimensionIds.filter(
    (attributeId) => id(attributeId) !== id(currentId),
  );

  const overlap = (variant) =>
    otherDimensions.reduce(
      (score, attributeId) =>
        score +
        Number(
          sameValue(
            valueFor(variant, attributeId),
            valueFor(selected, attributeId),
          ),
        ),
      0,
    );

  // 1. Keep other selected attributes wherever possible.
  // 2. Within the best overlap, prefer available stock.
  // 3. Use the stable catalog ordering for ties.
  return candidates.reduce((best, candidate) => {
    if (!best) return candidate;

    const difference = overlap(candidate) - overlap(best);
    if (difference > 0) return candidate;
    if (difference < 0) return best;
    if (candidate.isInStock && !best.isInStock) return candidate;

    return best;
  }, null);
};

export const buildVariantOptions = ({
  dimensionIds,
  variants,
  selected,
  definitions,
}) =>
  dimensionIds.map((attributeId) => {
    const metadata = attributeMetadata(definitions, attributeId);
    const groups = new Map();

    for (const variant of variants) {
      const value = valueFor(variant, attributeId);
      if (!isScalar(value)) continue;

      const key = optionKey(value);

      if (!groups.has(key)) {
        groups.set(key, {
          ...optionMetadata(definitions, attributeId, value),
          variants: [],
        });
      }

      groups.get(key).variants.push(variant);
    }

    const otherDimensions = dimensionIds.filter(
      (other) => id(other) !== id(attributeId),
    );

    const options = [...groups.values()].map((group) => {
      // "Compatible" means the option can preserve every other
      // currently selected attribute on one real active variant.
      const compatible = group.variants.filter((variant) =>
        otherDimensions.every((other) =>
          sameValue(valueFor(variant, other), valueFor(selected, other)),
        ),
      );

      const isSelected = sameValue(
        group.value,
        valueFor(selected, attributeId),
      );

      const recommended = recommendVariant(
        compatible.length ? compatible : group.variants,
        selected,
        dimensionIds,
        attributeId,
      );

      return {
        value: group.value,
        label: group.label,
        colorCode: group.colorCode,
        sortOrder: group.sortOrder,
        selected: isSelected,
        isCompatible: compatible.length > 0,
        isCompatibleInStock: compatible.some((variant) => variant.isInStock),
        isInStock: group.variants.some((variant) => variant.isInStock),
        variantCount: group.variants.length,
        recommendedVariantId: recommended?._id || null,
        primaryImage: recommended?.primaryImage || null,
      };
    });

    return {
      ...metadata,
      selectedValue: valueFor(selected, attributeId) ?? null,
      options: options.sort(sortOptions),
    };
  });

// ==========================================
// CATEGORY BREADCRUMBS
// ==========================================

const getBreadcrumbs = async (product) => {
  const category = product.category;
  const ancestorIds = category.categoryAncestors || [];

  const ancestors = ancestorIds.length
    ? await Category.find({
        _id: { $in: ancestorIds },
        categoryStatus: "Active",
      })
        .select("_id categoryName categorySlug")
        .maxTimeMS(QUERY_TIMEOUT)
        .lean()
    : [];

  const byId = new Map(
    ancestors.map((ancestor) => [id(ancestor._id), ancestor]),
  );

  if (ancestorIds.some((ancestorId) => !byId.has(id(ancestorId)))) {
    fail("Product not found", 404);
  }

  return [
    ...ancestorIds.map((ancestorId) => byId.get(id(ancestorId))),
    category,
  ].map((item) => ({
    _id: id(item._id),
    categoryName: item.categoryName,
    categorySlug: item.categorySlug,
  }));
};

// ==========================================
// APPROVED CUSTOMER REVIEWS (READ ONLY)
// ==========================================

// Do not expose customer userId/orderId, moderation information,
// reviewer contact details, or Cloudinary public IDs.

const publicReviewProjection = {
  reviewRating: 1,
  reviewTitle: 1,
  reviewComment: 1,
  reviewImages: 1,
  isVerifiedPurchase: 1,
  orderId: 1,
  reviewSource: 1,
  createdAt: 1,
};

const formatReview = (review) => ({
  _id: id(review._id),
  reviewRating: review.reviewRating,
  reviewTitle: review.reviewTitle || "",
  reviewComment: review.reviewComment || "",
  reviewImages: sanitizeProductImages(review.reviewImages),
  isVerifiedPurchase: Boolean(review.isVerifiedPurchase && review.orderId),
  reviewSource: ["AdminEntered", "Dummy"].includes(review.reviewSource)
    ? review.reviewSource
    : "Customer",
  createdAt: review.createdAt,
});

const calculateRatingSummary = (groups) => {
  const counts = new Map(
    groups.map((group) => [Number(group._id), group.count]),
  );

  const distribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: counts.get(rating) || 0,
  }));

  const totalReviews = distribution.reduce((sum, item) => sum + item.count, 0);
  const totalRating = distribution.reduce(
    (sum, item) => sum + item.rating * item.count,
    0,
  );

  return {
    averageRating: totalReviews
      ? Number((totalRating / totalReviews).toFixed(2))
      : 0,
    totalReviews,
    distribution,
  };
};

const loadApprovedReviews = async (productId, page, limit, rating = null) => {
  const match = approvedReviewMatch(productId);

  const filterStages =
    rating === null ? [] : [{ $match: { reviewRating: rating } }];

  const [result] = await ProductReview.aggregate([
    { $match: match },
    { $project: publicReviewProjection },
    {
      $facet: {
        distribution: [
          { $group: { _id: "$reviewRating", count: { $sum: 1 } } },
        ],
        count: [...filterStages, { $count: "total" }],
        items: [
          ...filterStages,
          { $sort: { createdAt: -1, _id: -1 } },
          { $skip: (page - 1) * limit },
          { $limit: limit },
        ],
      },
    },
  ]).option({ maxTimeMS: QUERY_TIMEOUT });

  const total = result?.count?.[0]?.total || 0;
  const totalPages = Math.ceil(total / limit);

  return {
    ...calculateRatingSummary(result?.distribution || []),
    items: (result?.items || []).map(formatReview),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
};

// ==========================================
// FORMAT PRODUCT DETAILS
// ==========================================

export const formatCustomerProductDetails = ({
  product,
  rawVariants,
  requestedVariantId,
  definitions,
  breadcrumbs,
  reviews,
}) => {
  const registry = createGalleryRegistry();

  const variants = rawVariants.map((variant) => {
    const gallery = resolveProductImages(product, variant);

    return formatVariant(variant, definitions, gallery, registry.add(gallery));
  });

  if (!variants.length) fail("Product not found", 404);

  // Never silently select a different SKU when a specific variant ID was
  // passed from the filtered listing page.
  const selected = requestedVariantId
    ? variants.find((variant) => variant._id === requestedVariantId)
    : variants[0];

  if (!selected) {
    fail("The requested variant is no longer available for this product", 404);
  }

  const gallery = registry.galleries.find(
    (item) => item.galleryId === selected.galleryId,
  );

  const dimensionIds = (product.productVariantAttributes || []).map(id);
  const returnPolicy = product.productReturnPolicy || {};
  const seo = product.productSEO || {};

  return {
    _id: id(product._id),
    productName: product.productName,
    productSlug: product.productSlug,
    productCode: product.productCode,
    productType: product.productType,
    productShortDescription: product.productShortDescription || "",
    productDescription: product.productDescription || "",
    productTags: product.productTags || [],
    productFeatured: Boolean(product.productFeatured),
    productPublishedAt: product.productPublishedAt || product.createdAt,

    productCategory: {
      _id: id(product.category._id),
      categoryName: product.category.categoryName,
      categorySlug: product.category.categorySlug,
    },
    productBrand: product.brand?._id
      ? {
          _id: id(product.brand._id),
          brandName: product.brand.brandName,
          brandSlug: product.brand.brandSlug,
        }
      : null,

    breadcrumbs,

    // Ranges reflect all active variants of this product.
    productMinPrice: Math.min(...variants.map((v) => v.variantSellingPrice)),
    productMaxPrice: Math.max(...variants.map((v) => v.variantSellingPrice)),
    productMinMRP: Math.min(...variants.map((v) => v.variantMRP)),
    productMaxMRP: Math.max(...variants.map((v) => v.variantMRP)),
    productTotalVariants: variants.length,

    // Product availability is tied to the selected variant (same as
    // the listing controller); anyVariantInStock is the overall state.
    productInStock: selected.isInStock,
    anyVariantInStock: variants.some((v) => v.isInStock),
    currency: "INR",
    priceUnit: "paise",

    // Current SKU price, stock and gallery.
    selectedVariant: selected,
    ...gallery,

    // Common specifications and real selectable SKU combinations.
    productAttributes: formatAttributes(definitions, product.productAttributes),
    productVariantAttributes: dimensionIds,
    variantOptions: buildVariantOptions({
      dimensionIds,
      variants,
      selected,
      definitions,
    }),
    variants,

    // Each variant references an existing gallery by galleryId.
    // The frontend can switch instantly without downloading the same
    // shared color gallery several times.
    imageGalleries: registry.galleries,

    productReturnPolicy: {
      isReturnable: Boolean(returnPolicy.isReturnable),
      returnDays: returnPolicy.returnDays || 0,
      isReplaceable: Boolean(returnPolicy.isReplaceable),
      replacementDays: returnPolicy.replacementDays || 0,
    },

    productGST: product.productGST,
    productSEO: {
      metaTitle: seo.metaTitle || product.productName,
      metaDescription:
        seo.metaDescription || product.productShortDescription || "",
      metaKeywords: seo.metaKeywords || [],
    },

    // Live approved review statistics. The product-list cache should
    // be synchronized whenever reviews are approved, hidden or changed.
    productAvgRating: reviews.averageRating,
    productTotalReviews: reviews.totalReviews,
    reviews,
  };
};

// ==========================================
// GET CUSTOMER PRODUCT DETAILS
// GET /api/products/:slug?variantId=<variantId>
// ==========================================

export const getCustomerProductDetails = async (req, res) => {
  try {
    assertQueryFields(req.query, ["variantId"]);
    const requestedVariantId = validVariantId(req.query.variantId);

    const product = await findPublicProductBySlug(req.params.slug);
    const variants = await findActiveVariants(product._id);

    if (
      requestedVariantId &&
      !variants.some((variant) => id(variant._id) === requestedVariantId)
    ) {
      fail(
        "The requested variant is no longer available for this product",
        404,
      );
    }

    const [definitions, breadcrumbs, reviews] = await Promise.all([
      loadAttributeDefinitions(product, variants),
      getBreadcrumbs(product),
      loadApprovedReviews(product._id, 1, REVIEW_PREVIEW_LIMIT),
    ]);

    return res.status(200).json({
      success: true,
      data: formatCustomerProductDetails({
        product,
        rawVariants: variants,
        requestedVariantId,
        definitions,
        breadcrumbs,
        reviews,
      }),
    });
  } catch (error) {
    return readError(res, error);
  }
};

// ==========================================
// GET CUSTOMER APPROVED PRODUCT REVIEWS
// GET /api/products/:slug/reviews?page=1&limit=10&rating=5
// ==========================================

export const getCustomerProductReviews = async (req, res) => {
  try {
    assertQueryFields(req.query, ["page", "limit", "rating"]);

    const page = validPage(req.query.page, "page", 1, 100000);
    const limit = validPage(req.query.limit, "limit", 10, 50);
    const rating =
      req.query.rating === undefined
        ? null
        : validPage(req.query.rating, "rating", null, 5);

    const product = await findPublicProductBySlug(req.params.slug, {
      includeDetails: false,
    });

    // Use the same public availability rule as the listing/detail APIs.
    // No large matrix is needed only to read reviews.
    const publicVariant = await ProductVariant.findOne({
      productId: product._id,
      variantStatus: "Active",
      variantSellingPrice: { $gt: 0 },
      $expr: { $gte: ["$variantMRP", "$variantSellingPrice"] },
    })
      .select("_id")
      .maxTimeMS(QUERY_TIMEOUT)
      .lean();

    if (!publicVariant) fail("Product not found", 404);

    return res.status(200).json({
      success: true,
      data: await loadApprovedReviews(product._id, page, limit, rating),
    });
  } catch (error) {
    return readError(res, error);
  }
};
