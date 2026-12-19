// backend/controllers/customerRelatedProductController.js
// Public related product recommendations.
// All prices are in integer paise. No admin controller changes required.

import mongoose from "mongoose";
import Product from "../models/productModel.js";
import ProductVariant from "../models/productVariantModel.js";

import {
  parseCustomerCatalogQuery,
  buildPublicProductStages,
  buildMatchingVariantStages,
} from "./customerProductController.js";

import { findPublicProductBySlug } from "./customerProductDetailsController.js";

import { resolveProductImages } from "../services/productImageResolverService.js";

// ==========================================
// CONFIGURATION AND VALIDATION
// ==========================================

const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 24;
const QUERY_TIMEOUT = 10000;

const fail = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const id = (value) => String(value?._id ?? value ?? "").toLowerCase();

const asArray = (value) => ({ $ifNull: [value, []] });
const literal = (value) => ({ $literal: value });

const parseRelatedQuery = (query = {}) => {
  for (const key of Object.keys(query)) {
    if (!["limit", "variantId"].includes(key)) {
      fail(`Unsupported query parameter: ${key}`);
    }
  }

  let limit = DEFAULT_LIMIT;

  if (query.limit !== undefined) {
    if (typeof query.limit !== "string" || !/^\d+$/.test(query.limit)) {
      fail("Invalid limit");
    }

    limit = Number(query.limit);

    if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
      fail(`Limit must be between 1 and ${MAX_LIMIT}`);
    }
  }

  let variantId = null;

  if (query.variantId !== undefined) {
    if (
      typeof query.variantId !== "string" ||
      !/^[a-fA-F0-9]{24}$/.test(query.variantId)
    ) {
      fail("Invalid variant ID");
    }

    variantId = new mongoose.Types.ObjectId(query.variantId);
  }

  return { limit, variantId };
};

// ==========================================
// CURRENT PRODUCT VARIANT
// ==========================================

// Preserve the selected variant from the details page, if supplied.
// Otherwise use the same default-variant preference as the listing.

const findSourceVariant = async (product, requestedVariantId, filters) => {
  const match = { productId: product._id };

  if (requestedVariantId) {
    match._id = requestedVariantId;
  }

  const [variant] = await ProductVariant.aggregate([
    { $match: match },
    ...buildMatchingVariantStages(filters),
    {
      $sort: {
        isDefaultVariant: -1,
        inStock: -1,
        variantSortOrder: 1,
        _id: 1,
      },
    },
    { $limit: 1 },
  ]).option({ maxTimeMS: QUERY_TIMEOUT });

  if (!variant) {
    if (requestedVariantId) {
      fail("The requested variant is not available for this product", 404);
    }

    fail("Product not found", 404);
  }

  return variant;
};

// ==========================================
// RELATED VARIANT RELEVANCE
// ==========================================

const validScalar = (value) =>
  typeof value === "string" ||
  typeof value === "boolean" ||
  (typeof value === "number" && Number.isFinite(value));

// Prefer a variant sharing the selected color/size/other dimensions.
// This is a similarity preference, NOT a mandatory filter.
// Every candidate variant remains a real active SKU.

const attributeSimilarity = (sourceVariant) => {
  const sourceAttributes = (sourceVariant.variantAttributes || [])
    .filter((entry) => entry.attributeId && validScalar(entry.value))
    .map((entry) => ({
      attributeId: entry.attributeId,
      value: entry.value,
    }));

  return {
    $size: {
      $filter: {
        input: literal(sourceAttributes),
        as: "sourceAttribute",
        cond: {
          $anyElementTrue: [
            {
              $map: {
                input: asArray("$variantAttributes"),
                as: "candidateAttribute",
                in: {
                  $and: [
                    {
                      $eq: [
                        "$$candidateAttribute.attributeId",
                        "$$sourceAttribute.attributeId",
                      ],
                    },
                    {
                      $eq: [
                        "$$candidateAttribute.value",
                        "$$sourceAttribute.value",
                      ],
                    },
                  ],
                },
              },
            },
          ],
        },
      },
    },
  };
};

const matchingVariantLookup = (filters, sourceVariant) => ({
  $lookup: {
    from: ProductVariant.collection.name,
    localField: "_id",
    foreignField: "productId",
    let: {
      commonAttributes: "$productAttributes",
      dimensionIds: "$productVariantAttributes",
      categoryMappings: "$category.categoryAttributes",
    },
    pipeline: [
      ...buildMatchingVariantStages(filters),
      {
        $set: {
          relatedAttributeMatches: attributeSimilarity(sourceVariant),
          priceDistance: {
            $abs: {
              $subtract: [
                "$variantSellingPrice",
                sourceVariant.variantSellingPrice,
              ],
            },
          },
        },
      },
      {
        $sort: {
          // Prefer stock that can be purchased, then a similar variant.
          inStock: -1,
          relatedAttributeMatches: -1,
          priceDistance: 1,
          isDefaultVariant: -1,
          variantSortOrder: 1,
          _id: 1,
        },
      },
      {
        $group: {
          _id: null,
          selected: { $first: "$$ROOT" },
          total: { $sum: 1 },
          minPrice: { $min: "$variantSellingPrice" },
          maxPrice: { $max: "$variantSellingPrice" },
          minMRP: { $min: "$variantMRP" },
          maxMRP: { $max: "$variantMRP" },
        },
      },
    ],
    as: "matching",
  },
});

// ==========================================
// PRODUCT RECOMMENDATION PIPELINE
// ==========================================

export const buildRelatedProductsPipeline = ({
  source,
  sourceVariant,
  filters,
  limit,
}) => {
  const ancestorIds = source.category.categoryAncestors || [];
  const immediateParentId = ancestorIds[ancestorIds.length - 1];

  // Same category + its nearest parent subtree.
  // A root category only recommends products inside its own subtree.
  // Unrelated departments are not used to fill empty recommendation slots.
  const categoryId = immediateParentId || source.category._id;

  const scopedFilters = {
    ...filters,
    categoryIds: [categoryId],
    categorySlugs: [],
  };

  const sourceTags = (source.productTags || []).filter(
    (tag) => typeof tag === "string",
  );

  return [
    // Never recommend the product already being viewed.
    { $match: { _id: { $ne: source._id } } },

    ...buildPublicProductStages(scopedFilters),

    // Category match is based on live category ancestry, as in the
    // product listing controller, not stale product ancestor fields.
    {
      $set: {
        categoryRank: {
          $switch: {
            branches: [
              {
                case: { $eq: ["$category._id", source.category._id] },
                then: 2,
              },
              {
                case: {
                  $in: [
                    source.category._id,
                    asArray("$category.categoryAncestors"),
                  ],
                },
                then: 1,
              },
            ],
            default: 0,
          },
        },
        sameBrand: source.brand?._id
          ? { $eq: ["$brand._id", source.brand._id] }
          : false,
        sharedTagCount: {
          $size: {
            $setIntersection: [asArray("$productTags"), literal(sourceTags)],
          },
        },
        publishedAt: { $ifNull: ["$productPublishedAt", "$createdAt"] },
      },
    },

    matchingVariantLookup(scopedFilters, sourceVariant),

    // Remove products without an active, valid-price variant.
    { $unwind: "$matching" },

    // Strip large category metadata before sorting.
    {
      $project: {
        productName: 1,
        productSlug: 1,
        productCode: 1,
        productShortDescription: 1,
        productType: 1,
        productTags: 1,
        productFeatured: 1,
        productAvgRating: 1,
        productTotalReviews: 1,
        publishedAt: 1,
        matching: 1,
        "category._id": 1,
        "category.categoryName": 1,
        "category.categorySlug": 1,
        brand: 1,
        categoryRank: 1,
        sameBrand: 1,
        sharedTagCount: 1,
      },
    },

    // A deterministic recommendation order:
    // 1. Same direct category before nearby categories.
    // 2. In-stock products within that category rank.
    // 3. Similar attributes, brand, tags and current selling price.
    // 4. Rating, newest publication, and a stable ID tie-breaker.
    {
      $sort: {
        categoryRank: -1,
        "matching.selected.inStock": -1,
        "matching.selected.relatedAttributeMatches": -1,
        sameBrand: -1,
        sharedTagCount: -1,
        "matching.selected.priceDistance": 1,
        productAvgRating: -1,
        productTotalReviews: -1,
        publishedAt: -1,
        _id: 1,
      },
    },
    { $limit: limit },

    // Load image arrays only for the final recommendations.
    {
      $lookup: {
        from: Product.collection.name,
        localField: "_id",
        foreignField: "_id",
        pipeline: [
          { $match: { productStatus: "Active" } },
          {
            $project: {
              productImages: 1,
              productAttributeImages: 1,
              productImageAttributePriority: 1,
            },
          },
        ],
        as: "productImageData",
      },
    },
    {
      $lookup: {
        from: ProductVariant.collection.name,
        localField: "matching.selected._id",
        foreignField: "_id",
        pipeline: [
          { $match: { variantStatus: "Active" } },
          { $project: { variantImages: 1, productId: 1 } },
        ],
        as: "variantImageData",
      },
    },
  ];
};

// ==========================================
// PUBLIC PRODUCT CARD
// ==========================================

// Same public card shape as the listing controller. Do not expose
// variantCostPrice, physical/reserved stock, MLM data, staff IDs,
// Cloudinary public IDs, or internal recommendation scores.

export const formatRelatedProductCard = (product) => {
  const variant = product.matching?.selected;
  const productImages = product.productImageData?.[0];
  const variantImages = product.variantImageData?.[0];

  if (
    !variant ||
    !productImages ||
    !variantImages ||
    id(variant.productId) !== id(product._id) ||
    id(variantImages.productId) !== id(product._id)
  ) {
    return null;
  }

  const gallery = resolveProductImages(
    {
      ...productImages,
      _id: product._id,
      productName: product.productName,
    },
    {
      ...variant,
      variantImages: variantImages.variantImages,
    },
  );

  return {
    _id: id(product._id),
    productName: product.productName,
    productSlug: product.productSlug,
    productCode: product.productCode,
    productShortDescription: product.productShortDescription || "",
    productType: product.productType,
    productTags: product.productTags || [],
    productFeatured: Boolean(product.productFeatured),
    productPublishedAt: product.publishedAt,
    productAvgRating: product.productAvgRating || 0,
    productTotalReviews: product.productTotalReviews || 0,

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

    productMinPrice: product.matching.minPrice,
    productMaxPrice: product.matching.maxPrice,
    productMinMRP: product.matching.minMRP,
    productMaxMRP: product.matching.maxMRP,
    matchedVariantCount: product.matching.total,

    selectedVariant: {
      _id: id(variant._id),
      variantSKU: variant.variantSKU,
      variantName: variant.variantName || "",
      variantAttributes: (variant.variantAttributes || []).map((attribute) => ({
        attributeId: id(attribute.attributeId),
        value: attribute.value,
      })),
      variantMRP: variant.variantMRP,
      variantSellingPrice: variant.variantSellingPrice,
      discountPercentage: variant.discountPercentage,
      variantAvailableStock: variant.availableStock,
      isInStock: variant.inStock,
      isLowStock: variant.isLowStock,
      isDefaultVariant: Boolean(variant.isDefaultVariant),
    },

    productInStock: variant.inStock,

    // The recommended variant supplies the exact same gallery, price,
    // availability, SKU and ID. Preserve its ID in the details-page URL.
    ...gallery,
  };
};

// ==========================================
// GET RELATED CUSTOMER PRODUCTS
// GET /api/products/:slug/related?limit=8&variantId=<variantId>
// ==========================================

export const getCustomerRelatedProducts = async (req, res) => {
  try {
    const { limit, variantId } = parseRelatedQuery(req.query);

    const [source, filters] = await Promise.all([
      findPublicProductBySlug(req.params.slug, { includeDetails: false }),
      parseCustomerCatalogQuery({}),
    ]);

    const sourceVariant = await findSourceVariant(source, variantId, filters);

    const rows = await Product.aggregate(
      buildRelatedProductsPipeline({
        source,
        sourceVariant,
        filters,
        limit,
      }),
    )
      .allowDiskUse(true)
      .option({ maxTimeMS: QUERY_TIMEOUT });

    const items = rows
      .filter((product) => id(product._id) !== id(source._id))
      .map(formatRelatedProductCard)
      .filter(Boolean);

    return res.status(200).json({
      success: true,
      data: {
        sourceProductId: id(source._id),
        sourceVariantId: id(sourceVariant._id),
        items,
        total: items.length,
        limit,
      },
    });
  } catch (error) {
    if ([400, 404].includes(error.statusCode)) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    if (error.code === 50 || error.statusCode === 503) {
      return res.status(503).json({
        success: false,
        message: "Related products are temporarily busy. Please retry.",
      });
    }

    console.error("Customer related products error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load related products",
    });
  }
};
