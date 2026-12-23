// backend/controllers/customerProductController.js
// Customer-facing catalog listing. All monetary values are integer paise.
// MongoDB 5.0+ required for correlated $lookup with localField/foreignField.

import mongoose from "mongoose";
import Product from "../models/productModel.js";
import ProductVariant from "../models/productVariantModel.js";
import Category from "../models/categoryModel.js";
import Brand from "../models/brandModel.js";
import Attribute from "../models/attributeModel.js";
import { resolveProductImages } from "../services/productImageResolverService.js";

// ==========================================
// QUERY VALIDATION
// ==========================================

const fail = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const scalar = (value, name, max = 250) => {
  if (typeof value !== "string" || value.length > max || !value.trim()) {
    fail(`Invalid ${name}`);
  }
  return value.trim();
};

const integer = (value, name, min, max, fallback) => {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value))
    fail(`Invalid ${name}`);
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    fail(`Invalid ${name}`);
  }
  return number;
};

const boolean = (value, name) => {
  if (value === undefined) return undefined;
  if (value === "true") return true;
  if (value === "false") return false;
  fail(`Invalid ${name}; use true or false`);
};

const list = (value, name, normalize) => {
  if (value === undefined) return [];
  const raw = Array.isArray(value) ? value : [value];
  if (raw.length > 30) fail(`Too many ${name} values`);
  const values = raw.flatMap((part) => scalar(part, name, 8000).split(","));
  if (values.length > 30) fail(`Too many ${name} values`);
  return [...new Set(values.map((part) => normalize(part.trim(), name)))];
};

const slug = (value, name) => {
  if (value.length > 250 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
    fail(`Invalid ${name} slug`);
  }
  return value;
};

const objectIdString = (value, name) => {
  if (!/^[0-9a-fA-F]{24}$/.test(value)) fail(`Invalid ${name} ID`);
  return value.toLowerCase();
};

const toObjectId = (value) => new mongoose.Types.ObjectId(value);
const asArray = (value) => ({ $ifNull: [value, []] });
const literal = (value) => ({ $literal: value });

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const OPTION_TYPES = new Set(["Select", "MultiSelect", "Color"]);
const SORTS = new Set([
  "featured",
  "latest",
  "oldest",
  "priceLow",
  "priceHigh",
  "rating",
  "name",
  "discount",
]);

const QUERY_FIELDS = new Set([
  "page",
  "limit",
  "search",
  "category",
  "categoryId",
  "brand",
  "brandId",
  "minPrice",
  "maxPrice",
  "minRating",
  "inStock",
  "featured",
  "attributes",
  "sort",
]);

// attributes is a JSON object keyed by attributeCode.
// Example: {"color":["black","blue"],"size":["m","l"],"ram":{"min":8,"max":16}}
const parseAttributeFilters = async (raw) => {
  if (raw === undefined) return [];
  if (typeof raw !== "string" || raw.length > 12000)
    fail("Invalid attributes filter");

  let filters;
  try {
    filters = JSON.parse(raw);
  } catch {
    fail("attributes must be a valid JSON object");
  }

  if (!filters || typeof filters !== "object" || Array.isArray(filters)) {
    fail("attributes must be a JSON object");
  }

  const entries = Object.entries(filters);
  if (entries.length > 15) fail("Too many attribute filters");
  if (!entries.length) return [];

  for (const [code] of entries) {
    if (!/^[a-z][a-z0-9_]{0,59}$/.test(code)) fail("Invalid attribute code");
  }

  const attributes = await Attribute.find({
    attributeCode: { $in: entries.map(([code]) => code) },
    attributeStatus: "Active",
    isFilterable: true,
  })
    .select("_id attributeCode attributeType attributeOptions")
    .lean();

  const byCode = new Map(
    attributes.map((attribute) => [attribute.attributeCode, attribute]),
  );

  return entries.map(([code, input]) => {
    const attribute = byCode.get(code);
    if (!attribute) fail(`Unknown or non-filterable attribute: ${code}`);
    const type = attribute.attributeType;
    const attributeId = attribute._id;

    // Numeric range, inclusive.
    if (
      type === "Number" &&
      input &&
      typeof input === "object" &&
      !Array.isArray(input)
    ) {
      const keys = Object.keys(input);
      const { min, max } = input;
      if (
        !keys.length ||
        keys.some((key) => !["min", "max"].includes(key)) ||
        (min !== undefined &&
          (typeof min !== "number" || !Number.isFinite(min))) ||
        (max !== undefined &&
          (typeof max !== "number" || !Number.isFinite(max))) ||
        (min !== undefined && max !== undefined && min > max)
      )
        fail(`Invalid numeric range: ${code}`);
      return { attributeId, code, type, min, max, range: true };
    }

    const values = Array.isArray(input) ? input : [input];
    if (!values.length || values.length > 100)
      fail(`Invalid filter values: ${code}`);

    let normalized;
    if (OPTION_TYPES.has(type)) {
      const options = new Map(
        (attribute.attributeOptions || [])
          .filter((option) => option.isActive)
          .map((option) => [option.value.toLowerCase(), option.value]),
      );
      normalized = values.map((value) => {
        if (typeof value !== "string" || value.length > 100)
          fail(`Invalid option: ${code}`);
        const option = options.get(value.trim().toLowerCase());
        if (option === undefined) fail(`Unknown or inactive option: ${code}`);
        return option;
      });
    } else if (type === "Number") {
      if (
        values.some(
          (value) => typeof value !== "number" || !Number.isFinite(value),
        )
      ) {
        fail(`Numeric values required: ${code}`);
      }
      normalized = values;
    } else if (type === "Boolean") {
      if (values.some((value) => typeof value !== "boolean")) {
        fail(`Boolean values required: ${code}`);
      }
      normalized = values;
    } else if (type === "Text") {
      normalized = values.map((value) => scalar(value, code, 500));
    } else {
      fail(`Unsupported attribute type: ${code}`);
    }

    return {
      attributeId,
      code,
      type,
      values: [...new Set(normalized)],
      range: false,
    };
  });
};

export const parseCustomerCatalogQuery = async (query = {}) => {
  for (const key of Object.keys(query)) {
    if (!QUERY_FIELDS.has(key)) fail(`Unsupported query parameter: ${key}`);
  }

  const page = integer(query.page, "page", 1, 100000, 1);
  const limit = integer(query.limit, "limit", 1, 48, 24);
  const minPrice = integer(
    query.minPrice,
    "minPrice",
    0,
    Number.MAX_SAFE_INTEGER,
  );
  const maxPrice = integer(
    query.maxPrice,
    "maxPrice",
    0,
    Number.MAX_SAFE_INTEGER,
  );
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    fail("minPrice cannot exceed maxPrice");
  }

  let minRating;
  if (query.minRating !== undefined) {
    const value = scalar(query.minRating, "minRating", 20);
    if (!/^\d+(?:\.\d+)?$/.test(value) || Number(value) > 5)
      fail("Invalid minRating");
    minRating = Number(value);
  }

  const sort =
    query.sort === undefined ? "latest" : scalar(query.sort, "sort", 20);
  if (!SORTS.has(sort)) fail("Invalid sort");

  const categorySlugs = list(query.category, "category", slug);
  const categoryIds = list(query.categoryId, "categoryId", objectIdString).map(
    toObjectId,
  );
  const brandSlugs = list(query.brand, "brand", slug);
  const brandIds = list(query.brandId, "brandId", objectIdString).map(
    toObjectId,
  );
  if (categorySlugs.length && categoryIds.length)
    fail("Use category or categoryId, not both");
  if (brandSlugs.length && brandIds.length)
    fail("Use brand or brandId, not both");

  return {
    page,
    limit,
    minPrice,
    maxPrice,
    minRating,
    sort,
    categorySlugs,
    categoryIds,
    brandSlugs,
    brandIds,
    search:
      query.search === undefined || query.search === ""
        ? ""
        : scalar(query.search, "search", 100),
    inStock: boolean(query.inStock, "inStock"),
    featured: boolean(query.featured, "featured"),
    attributes: await parseAttributeFilters(query.attributes),
  };
};

// ==========================================
// MATCH ONE ATTRIBUTE AGAINST ONE VARIANT
// ==========================================

// A product-level attribute is shared across all variants.
// A variant dimension must be matched on the SAME variant as all
// other selected dimensions, including price and stock.

const attributeValueExpression = (filter) => {
  const value = "$$entry.value";

  if (filter.range) {
    return {
      $and: [
        { $isNumber: value },
        ...(filter.min === undefined ? [] : [{ $gte: [value, filter.min] }]),
        ...(filter.max === undefined ? [] : [{ $lte: [value, filter.max] }]),
      ],
    };
  }

  const requested = literal(filter.values);

  if (OPTION_TYPES.has(filter.type)) {
    const allowed = asArray("$$mapping.allowedOptions");
    const permitted = {
      $cond: [
        { $eq: [{ $size: allowed }, 0] },
        requested,
        { $setIntersection: [requested, allowed] },
      ],
    };

    if (filter.type === "MultiSelect") {
      return {
        $gt: [
          {
            $size: {
              $setIntersection: [
                { $cond: [{ $isArray: value }, value, []] },
                permitted,
              ],
            },
          },
          0,
        ],
      };
    }

    return { $in: [value, permitted] };
  }

  return { $in: [value, requested] };
};

const attributeExpression = (filter) => ({
  $anyElementTrue: [
    {
      $map: {
        input: {
          $filter: {
            input: asArray("$$categoryMappings"),
            as: "mapping",
            cond: {
              $and: [
                { $eq: ["$$mapping.attributeId", filter.attributeId] },
                { $eq: ["$$mapping.isFilterable", true] },
              ],
            },
          },
        },
        as: "mapping",
        in: {
          $anyElementTrue: [
            {
              $map: {
                input: {
                  $filter: {
                    input: {
                      $cond: [
                        {
                          $in: [filter.attributeId, asArray("$$dimensionIds")],
                        },
                        asArray("$variantAttributes"),
                        asArray("$$commonAttributes"),
                      ],
                    },
                    as: "entry",
                    cond: { $eq: ["$$entry.attributeId", filter.attributeId] },
                  },
                },
                as: "entry",
                in: attributeValueExpression(filter),
              },
            },
          ],
        },
      },
    },
  ],
});

// ==========================================
// PUBLIC PRODUCT AND CATEGORY MATCH
// ==========================================

export const buildPublicProductStages = (filters) => {
  const match = { productStatus: "Active" };

  if (filters.featured !== undefined) match.productFeatured = filters.featured;
  if (filters.minRating !== undefined)
    match.productAvgRating = { $gte: filters.minRating };

  if (filters.search) {
    const regex = new RegExp(escapeRegex(filters.search), "i");
    match.$or = [
      { productName: regex },
      { productSlug: regex },
      { productCode: regex },
      { productShortDescription: regex },
      { productTags: regex },
    ];
  }

  return [
    { $match: match },

    // Fetch live category metadata, not the stale denormalized hierarchy.
    {
      $lookup: {
        from: Category.collection.name,
        localField: "productCategory",
        foreignField: "_id",
        pipeline: [
          { $match: { categoryStatus: "Active" } },
          {
            $project: {
              categoryName: 1,
              categorySlug: 1,
              categoryAncestors: 1,
              categoryAttributes: 1,
            },
          },
        ],
        as: "category",
      },
    },
    { $unwind: "$category" },

    // Every ancestor must still exist and be active.
    {
      $lookup: {
        from: Category.collection.name,
        localField: "category.categoryAncestors",
        foreignField: "_id",
        pipeline: [
          { $match: { categoryStatus: "Active" } },
          { $project: { categorySlug: 1 } },
        ],
        as: "activeAncestors",
      },
    },
    {
      $match: {
        $expr: {
          $eq: [
            { $size: "$activeAncestors" },
            { $size: asArray("$category.categoryAncestors") },
          ],
        },
      },
    },

    ...(filters.categorySlugs.length
      ? [
          {
            $match: {
              $or: [
                { "category.categorySlug": { $in: filters.categorySlugs } },
                {
                  "activeAncestors.categorySlug": {
                    $in: filters.categorySlugs,
                  },
                },
              ],
            },
          },
        ]
      : []),

    ...(filters.categoryIds.length
      ? [
          {
            $match: {
              $or: [
                { "category._id": { $in: filters.categoryIds } },
                { "category.categoryAncestors": { $in: filters.categoryIds } },
              ],
            },
          },
        ]
      : []),

    {
      $lookup: {
        from: Brand.collection.name,
        localField: "productBrand",
        foreignField: "_id",
        pipeline: [
          { $match: { brandStatus: "Active" } },
          { $project: { brandName: 1, brandSlug: 1 } },
        ],
        as: "brand",
      },
    },
    {
      $match: {
        $or: [{ productBrand: null }, { "brand.0": { $exists: true } }],
      },
    },
    { $unwind: { path: "$brand", preserveNullAndEmptyArrays: true } },
    ...(filters.brandSlugs.length
      ? [{ $match: { "brand.brandSlug": { $in: filters.brandSlugs } } }]
      : []),
    ...(filters.brandIds.length
      ? [{ $match: { "brand._id": { $in: filters.brandIds } } }]
      : []),

    // Remove large image arrays and confidential product data before joining variants.
    {
      $project: {
        productName: 1,
        productSlug: 1,
        productCode: 1,
        productShortDescription: 1,
        productType: 1,
        productTags: 1,
        productFeatured: 1,
        productPublishedAt: 1,
        productAvgRating: 1,
        productTotalReviews: 1,
        createdAt: 1,
        productAttributes: 1,
        productVariantAttributes: 1,
        category: 1,
        brand: 1,
      },
    },
  ];
};

// ==========================================
// MATCHING ACTIVE VARIANTS
// ==========================================

// Exported for the upcoming catalog filter/facet controller.
// Used inside a ProductVariant $lookup with the following let variables:
// commonAttributes, dimensionIds and categoryMappings.

export const buildMatchingVariantStages = (filters) => {
  const match = { variantStatus: "Active", variantSellingPrice: { $gt: 0 } };
  if (filters.minPrice !== undefined)
    match.variantSellingPrice.$gte = filters.minPrice;
  if (filters.maxPrice !== undefined)
    match.variantSellingPrice.$lte = filters.maxPrice;

  return [
    { $match: match },
    { $match: { $expr: { $gte: ["$variantMRP", "$variantSellingPrice"] } } },
    ...(filters.attributes.length
      ? [
          {
            $match: {
              $expr: { $and: filters.attributes.map(attributeExpression) },
            },
          },
        ]
      : []),
    {
      $set: {
        availableStock: {
          $max: [
            0,
            {
              $subtract: [
                { $ifNull: ["$variantStock", 0] },
                { $ifNull: ["$variantReservedStock", 0] },
              ],
            },
          ],
        },
        discountPercentage: {
          $cond: [
            { $gt: ["$variantMRP", 0] },
            {
              $floor: {
                $multiply: [
                  {
                    $divide: [
                      { $subtract: ["$variantMRP", "$variantSellingPrice"] },
                      "$variantMRP",
                    ],
                  },
                  100,
                ],
              },
            },
            0,
          ],
        },
      },
    },
    { $set: { inStock: { $gt: ["$availableStock", 0] } } },
    ...(filters.inStock === undefined
      ? []
      : [{ $match: { inStock: filters.inStock } }]),
    {
      $project: {
        productId: 1,
        variantSKU: 1,
        variantName: 1,
        variantAttributes: 1,
        variantMRP: 1,
        variantSellingPrice: 1,
        variantStatus: 1,
        isDefaultVariant: 1,
        variantSortOrder: 1,
        availableStock: 1,
        inStock: 1,
        discountPercentage: 1,
        isLowStock: {
          $and: [
            "$inStock",
            {
              $lte: [
                "$availableStock",
                { $ifNull: ["$variantLowStockThreshold", 5] },
              ],
            },
          ],
        },
      },
    },
  ];
};

const variantSort = (sort) => {
  const tie = {
    isDefaultVariant: -1,
    inStock: -1,
    variantSortOrder: 1,
    _id: 1,
  };
  if (sort === "priceLow") return { variantSellingPrice: 1, ...tie };
  if (sort === "priceHigh") return { variantSellingPrice: -1, ...tie };
  if (sort === "discount") return { discountPercentage: -1, ...tie };
  return tie;
};

const productSort = (sort) => {
  switch (sort) {
    case "priceLow":
      return { "matching.selected.variantSellingPrice": 1, _id: 1 };
    case "priceHigh":
      return { "matching.selected.variantSellingPrice": -1, _id: 1 };
    case "discount":
      return { "matching.selected.discountPercentage": -1, _id: 1 };
    case "rating":
      return { productAvgRating: -1, productTotalReviews: -1, _id: 1 };
    case "name":
      return { productName: 1, _id: 1 };
    case "oldest":
      return { publishedAt: 1, _id: 1 };
    case "featured":
      return { productFeatured: -1, publishedAt: -1, _id: -1 };
    default:
      return { publishedAt: -1, _id: -1 };
  }
};

export const buildPublicCatalogPipeline = (filters) => [
  ...buildPublicProductStages(filters),
  {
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
        { $sort: variantSort(filters.sort) },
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
  },
  // Products with no matching active variant never appear.
  { $unwind: "$matching" },
  {
    $set: {
      publishedAt: { $ifNull: ["$productPublishedAt", "$createdAt"] },
    },
  },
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
    },
  },

  // Count products, not variants. Paginate before loading galleries.
  {
    $facet: {
      items: [
        { $sort: productSort(filters.sort) },
        { $skip: (filters.page - 1) * filters.limit },
        { $limit: filters.limit },
      ],
      metadata: [{ $count: "total" }],
    },
  },
  { $unwind: { path: "$items", preserveNullAndEmptyArrays: true } },

  // Retrieve only the paginated products' images and selected variant images.
  {
    $lookup: {
      from: Product.collection.name,
      localField: "items._id",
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
      localField: "items.matching.selected._id",
      foreignField: "_id",
      pipeline: [
        { $match: { variantStatus: "Active" } },
        { $project: { variantImages: 1, productId: 1 } },
      ],
      as: "variantImageData",
    },
  },
];

// ==========================================
// SAFE RESPONSE MAPPING
// ==========================================

const publicAttributes = (attributes) =>
  (attributes || []).map(({ attributeId, value }) => ({
    attributeId: String(attributeId),
    value,
  }));

export const toProductCard = (row) => {
  const p = row.items;
  const v = p?.matching.selected;
  const productImages = row.productImageData?.[0];
  const variantImages = row.variantImageData?.[0];

  // If a record changed or disappeared while reading, skip the card
  // instead of displaying an image from an unrelated variant.
  if (
    !p ||
    !v ||
    !productImages ||
    !variantImages ||
    String(variantImages.productId) !== String(p._id)
  )
    return null;

  const gallery = resolveProductImages(
    { ...productImages, _id: p._id, productName: p.productName },
    { ...v, variantImages: variantImages.variantImages },
  );

  return {
    _id: String(p._id),
    productName: p.productName,
    productSlug: p.productSlug,
    productCode: p.productCode,
    productShortDescription: p.productShortDescription || "",
    productType: p.productType,
    productTags: p.productTags || [],
    productFeatured: Boolean(p.productFeatured),
    productPublishedAt: p.publishedAt,
    productAvgRating: p.productAvgRating || 0,
    productTotalReviews: p.productTotalReviews || 0,
    productCategory: {
      _id: String(p.category._id),
      categoryName: p.category.categoryName,
      categorySlug: p.category.categorySlug,
    },
    productBrand: p.brand?._id
      ? {
          _id: String(p.brand._id),
          brandName: p.brand.brandName,
          brandSlug: p.brand.brandSlug,
        }
      : null,

    // These ranges include only variants matching the current filters.
    productMinPrice: p.matching.minPrice,
    productMaxPrice: p.matching.maxPrice,
    productMinMRP: p.matching.minMRP,
    productMaxMRP: p.matching.maxMRP,
    matchedVariantCount: p.matching.total,

    // Display price, stock status and gallery all come from this single variant.
    selectedVariant: {
      _id: String(v._id),
      variantSKU: v.variantSKU,
      variantName: v.variantName || "",
      variantAttributes: publicAttributes(v.variantAttributes),
      variantMRP: v.variantMRP,
      variantSellingPrice: v.variantSellingPrice,
      discountPercentage: v.discountPercentage,
      variantAvailableStock: v.availableStock,
      isInStock: v.inStock,
      isLowStock: v.isLowStock,
      isDefaultVariant: Boolean(v.isDefaultVariant),
    },
    productInStock: v.inStock,
    ...gallery,
  };
};

// ==========================================
// GET CUSTOMER PRODUCTS
// GET /api/products
// ==========================================

export const getCustomerProducts = async (req, res) => {
  try {
    const filters = await parseCustomerCatalogQuery(req.query);
    const rows = await Product.aggregate(buildPublicCatalogPipeline(filters))
      .allowDiskUse(true)
      .option({ maxTimeMS: 15000 });

    const total = rows[0]?.metadata?.[0]?.total || 0;
    const items = rows.map(toProductCard).filter(Boolean);
    const totalPages = Math.ceil(total / filters.limit);

    return res.status(200).json({
      success: true,
      data: {
        items,
        pagination: {
          page: filters.page,
          limit: filters.limit,
          total,
          totalPages,
          hasNextPage: filters.page < totalPages,
          hasPreviousPage: filters.page > 1,
        },
      },
    });
  } catch (error) {
    if (error.statusCode === 400) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Customer catalog listing error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Unable to load products" });
  }
};
