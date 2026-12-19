// backend/controllers/customerProductFilterController.js
// Public dynamic catalog filters.
// Compatible with customerProductController.js from Step 8.
// MongoDB 5.0+ (uses $setWindowFields).
// All prices are in integer paise.

import Product from "../models/productModel.js";
import ProductVariant from "../models/productVariantModel.js";
import Category from "../models/categoryModel.js";
import Attribute from "../models/attributeModel.js";

import {
  parseCustomerCatalogQuery,
  buildPublicProductStages,
  buildMatchingVariantStages,
} from "./customerProductController.js";

// ==========================================
// CONFIGURATION
// ==========================================

const MAX_CATEGORY_OPTIONS = 500;
const MAX_BRAND_OPTIONS = 500;
const MAX_ATTRIBUTE_GROUPS = 100;
const MAX_OPTIONS_PER_ATTRIBUTE = 100;
const QUERY_BUDGET_MS = 25000;
const MAX_QUERY_TIME_MS = 10000;
const QUERY_CONCURRENCY = 3;

const RATING_LEVELS = [5, 4, 3, 2, 1];
const asArray = (path) => ({ $ifNull: [path, []] });
const literal = (value) => ({ $literal: value });
const id = (value) => String(value?._id ?? value);
const optionKey = (value) => JSON.stringify(value);

// ==========================================
// MATCH THE SAME VARIANTS AS THE LISTING API
// ==========================================

const matchingVariantLookup = (filters, summarize = false) => ({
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
      ...(summarize
        ? [{
            $group: {
              _id: null,
              minPrice: { $min: "$variantSellingPrice" },
              maxPrice: { $max: "$variantSellingPrice" },
              hasInStock: {
                $max: { $cond: ["$inStock", 1, 0] },
              },
              hasOutOfStock: {
                $max: { $cond: ["$inStock", 0, 1] },
              },
            },
          }]
        : [{
            $project: { _id: 0, variantAttributes: 1 },
          }]),
    ],
    as: "matchedVariants",
  },
});

// ==========================================
// SUMMARY FACETS
// ==========================================

const summaryGroup = () => ({
  $group: {
    _id: null,
    total: { $sum: 1 },
    minPrice: { $min: "$matchedVariants.minPrice" },
    maxPrice: { $max: "$matchedVariants.maxPrice" },
    inStock: { $sum: "$matchedVariants.hasInStock" },
    outOfStock: { $sum: "$matchedVariants.hasOutOfStock" },
    ...Object.fromEntries(
      RATING_LEVELS.map((rating) => [
        `rating${rating}`,
        {
          $sum: {
            $cond: [
              { $gte: [{ $ifNull: ["$productAvgRating", 0] }, rating] },
              1,
              0,
            ],
          },
        },
      ]),
    ),
  },
});

// Count each product once for its own category and each ancestor.
// Parent category counts include all matching descendant products.

const categoryFacet = () => [
  {
    $project: {
      categoryIds: {
        $setUnion: [
          ["$category._id"],
          asArray("$category.categoryAncestors"),
        ],
      },
    },
  },
  { $unwind: "$categoryIds" },
  { $group: { _id: "$categoryIds", count: { $sum: 1 } } },
  {
    $lookup: {
      from: Category.collection.name,
      localField: "_id",
      foreignField: "_id",
      pipeline: [
        { $match: { categoryStatus: "Active" } },
        {
          $project: {
            categoryName: 1,
            categorySlug: 1,
            parentCategory: 1,
            categoryAncestors: 1,
            categorySortOrder: 1,
          },
        },
      ],
      as: "category",
    },
  },
  { $unwind: "$category" },
  {
    $sort: {
      "category.categorySortOrder": 1,
      "category.categoryName": 1,
      _id: 1,
    },
  },
  { $limit: MAX_CATEGORY_OPTIONS + 1 },
];

const brandFacet = () => [
  { $match: { "brand._id": { $exists: true } } },
  {
    $group: {
      _id: "$brand._id",
      brandName: { $first: "$brand.brandName" },
      brandSlug: { $first: "$brand.brandSlug" },
      count: { $sum: 1 },
    },
  },
  { $sort: { brandName: 1, _id: 1 } },
  { $limit: MAX_BRAND_OPTIONS + 1 },
];

export const buildCustomerFilterSummaryPipeline = (
  filters,
  { categories = false, brands = false } = {},
) => [
  ...buildPublicProductStages(filters),
  matchingVariantLookup(filters, true),
  { $unwind: "$matchedVariants" },
  {
    $project: {
      productAvgRating: 1,
      "category._id": 1,
      "category.categoryAncestors": 1,
      brand: 1,
      matchedVariants: 1,
    },
  },
  {
    $facet: {
      summary: [summaryGroup()],
      ...(categories ? { categories: categoryFacet() } : {}),
      ...(brands ? { brands: brandFacet() } : {}),
    },
  },
];

// ==========================================
// DYNAMIC ATTRIBUTE FACETS
// ==========================================

// Use the actual common attributes or matching variant attributes,
// according to the product's configured variant dimensions.

const valueEntries = {
  $concatArrays: [
    {
      $filter: {
        input: asArray("$productAttributes"),
        as: "attribute",
        cond: {
          $not: [{
            $in: [
              "$$attribute.attributeId",
              asArray("$productVariantAttributes"),
            ],
          }],
        },
      },
    },
    {
      $filter: {
        input: asArray("$matchedVariants.variantAttributes"),
        as: "attribute",
        cond: {
          $in: [
            "$$attribute.attributeId",
            asArray("$productVariantAttributes"),
          ],
        },
      },
    },
  ],
};

const matchingCategoryMapping = {
  $arrayElemAt: [
    {
      $filter: {
        input: asArray("$category.categoryAttributes"),
        as: "mapping",
        cond: {
          $and: [
            { $eq: ["$$mapping.attributeId", "$entry.attributeId"] },
            { $eq: ["$$mapping.isFilterable", true] },
          ],
        },
      },
    },
    0,
  ],
};

const optionTypes = ["Select", "MultiSelect", "Color"];

const globalAttributeStages = () => [
  {
    $lookup: {
      from: Attribute.collection.name,
      localField: "_id.attributeId",
      foreignField: "_id",
      pipeline: [
        { $match: { attributeStatus: "Active", isFilterable: true } },
        {
          $project: {
            attributeName: 1,
            attributeCode: 1,
            attributeType: 1,
            attributeUnit: 1,
            attributeSortOrder: 1,
            attributeOptions: 1,
          },
        },
      ],
      as: "attribute",
    },
  },
  { $unwind: "$attribute" },
  {
    $set: {
      option: {
        $arrayElemAt: [
          {
            $filter: {
              input: asArray("$attribute.attributeOptions"),
              as: "option",
              cond: {
                $and: [
                  { $eq: ["$$option.isActive", true] },
                  { $eq: ["$$option.value", "$_id.value"] },
                ],
              },
            },
          },
          0,
        ],
      },
    },
  },

  // Only emit values that the listing controller can accept:
  // active select/color options, valid multiselect values, and typed values.

  {
    $match: {
      $expr: {
        $switch: {
          branches: [
            {
              case: { $in: ["$attribute.attributeType", optionTypes] },
              then: {
                $and: [
                  { $eq: [{ $type: "$_id.value" }, "string"] },
                  {
                    $eq: [
                      "$_id.wasArray",
                      { $eq: ["$attribute.attributeType", "MultiSelect"] },
                    ],
                  },
                  { $ne: [{ $type: "$option" }, "missing"] },
                ],
              },
            },
            {
              case: { $eq: ["$attribute.attributeType", "Number"] },
              then: {
                $and: [
                  { $eq: ["$_id.wasArray", false] },
                  { $isNumber: "$_id.value" },
                ],
              },
            },
            {
              case: { $eq: ["$attribute.attributeType", "Boolean"] },
              then: {
                $and: [
                  { $eq: ["$_id.wasArray", false] },
                  { $eq: [{ $type: "$_id.value" }, "bool"] },
                ],
              },
            },
            {
              case: { $eq: ["$attribute.attributeType", "Text"] },
              then: {
                $and: [
                  { $eq: ["$_id.wasArray", false] },
                  { $eq: [{ $type: "$_id.value" }, "string"] },
                ],
              },
            },
          ],
          default: false,
        },
      },
    },
  },
  {
    $project: {
      count: 1,
      "attribute.attributeName": 1,
      "attribute.attributeCode": 1,
      "attribute.attributeType": 1,
      "attribute.attributeUnit": 1,
      "attribute.attributeSortOrder": 1,
      label: {
        $ifNull: [
          "$option.label",
          { $toString: "$_id.value" },
        ],
      },
      colorCode: { $ifNull: ["$option.colorCode", null] },
      sortOrder: { $ifNull: ["$option.sortOrder", 0] },
    },
  },
];

// For the currently selected facet, prioritize selected values in the
// returned options if more than MAX_OPTIONS_PER_ATTRIBUTE values exist.

const selectedValueExpression = (selectedFilter) => {
  if (!selectedFilter || selectedFilter.range) return false;
  return {
    $in: ["$_id.value", literal(selectedFilter.values)],
  };
};

export const buildCustomerAttributeFacetPipeline = (
  filters,
  { onlyAttribute = null, excludeAttributeIds = [], selectedFilter = null } = {},
) => [
  ...buildPublicProductStages(filters),

  // For a self-excluding facet we can skip products which do not map
  // that filterable attribute at all.
  ...(onlyAttribute ? [{
    $match: {
      "category.categoryAttributes": {
        $elemMatch: {
          attributeId: onlyAttribute,
          isFilterable: true,
        },
      },
    },
  }] : []),

  matchingVariantLookup(filters),
  { $unwind: "$matchedVariants" },
  { $set: { entry: valueEntries } },
  { $unwind: "$entry" },

  ...(onlyAttribute
    ? [{ $match: { "entry.attributeId": onlyAttribute } }]
    : excludeAttributeIds.length
      ? [{
          $match: {
            "entry.attributeId": { $nin: excludeAttributeIds },
          },
        }]
      : []),

  { $set: { mapping: matchingCategoryMapping } },
  { $match: { "mapping.isFilterable": true } },

  {
    $set: {
      wasArray: { $isArray: "$entry.value" },
      value: {
        $cond: [
          { $isArray: "$entry.value" },
          "$entry.value",
          ["$entry.value"],
        ],
      },
    },
  },
  { $unwind: "$value" },

  // Empty allowedOptions means all active global options.
  {
    $match: {
      $expr: {
        $or: [
          { $eq: [{ $size: asArray("$mapping.allowedOptions") }, 0] },
          { $in: ["$value", asArray("$mapping.allowedOptions")] },
        ],
      },
    },
  },

  // Deduplicate each product + attribute + value first.
  // A T-shirt with several blue SKUs still counts as ONE blue product.
  {
    $group: {
      _id: {
        productId: "$_id",
        attributeId: "$entry.attributeId",
        value: "$value",
        wasArray: "$wasArray",
      },
    },
  },
  {
    $group: {
      _id: {
        attributeId: "$_id.attributeId",
        value: "$_id.value",
        wasArray: "$_id.wasArray",
      },
      count: { $sum: 1 },
    },
  },

  ...globalAttributeStages(),

  { $set: { selected: selectedValueExpression(selectedFilter) } },

  // Calculate the complete numeric range before capping option lists.
  // A full partition count also tells the UI whether options were capped.
  {
    $setWindowFields: {
      partitionBy: "$_id.attributeId",
      sortBy: {
        selected: -1,
        count: -1,
        sortOrder: 1,
        "_id.value": 1,
      },
      output: {
        // A cumulative count provides a unique position while allowing
        // multiple sort fields. Avoid the single-sort-field restriction
        // of $documentNumber on affected MongoDB server versions.
        position: {
          $sum: 1,
          window: { documents: ["unbounded", "current"] },
        },
        optionCount: {
          $sum: 1,
          window: { documents: ["unbounded", "unbounded"] },
        },
        minValue: {
          $min: "$_id.value",
          window: { documents: ["unbounded", "unbounded"] },
        },
        maxValue: {
          $max: "$_id.value",
          window: { documents: ["unbounded", "unbounded"] },
        },
      },
    },
  },
  { $match: { position: { $lte: MAX_OPTIONS_PER_ATTRIBUTE } } },
  {
    $sort: {
      "_id.attributeId": 1,
      sortOrder: 1,
      label: 1,
      "_id.value": 1,
    },
  },
  {
    $group: {
      _id: "$_id.attributeId",
      attribute: { $first: "$attribute" },
      optionCount: { $first: "$optionCount" },
      minValue: { $first: "$minValue" },
      maxValue: { $first: "$maxValue" },
      options: {
        $push: {
          value: "$_id.value",
          label: "$label",
          colorCode: "$colorCode",
          sortOrder: "$sortOrder",
          count: "$count",
        },
      },
    },
  },
  {
    $sort: {
      "attribute.attributeSortOrder": 1,
      "attribute.attributeName": 1,
      _id: 1,
    },
  },
  { $limit: MAX_ATTRIBUTE_GROUPS + 1 },
];

// ==========================================
// FACET SCOPES
// ==========================================

// Self-excluding facets:
// color options ignore color only, but still honor size/price/brand etc.
// Brand options ignore brand only. Price range ignores current price bounds.
// Categories remain scoped to the currently selected category/subtree.

const without = (filters, changes) => ({ ...filters, ...changes });

const hasBrand = (f) => f.brandIds.length > 0 || f.brandSlugs.length > 0;
const hasPrice = (f) => f.minPrice !== undefined || f.maxPrice !== undefined;

const buildJobs = (filters) => {
  const jobs = [
    {
      key: "base",
      pipeline: buildCustomerFilterSummaryPipeline(filters, {
        categories: true,
        brands: !hasBrand(filters),
      }),
    },
    {
      key: "unselectedAttributes",
      pipeline: buildCustomerAttributeFacetPipeline(filters, {
        excludeAttributeIds: filters.attributes.map((item) => item.attributeId),
      }),
    },
  ];

  if (hasBrand(filters)) {
    jobs.push({
      key: "brands",
      pipeline: buildCustomerFilterSummaryPipeline(
        without(filters, { brandIds: [], brandSlugs: [] }),
        { brands: true },
      ),
    });
  }

  if (hasPrice(filters)) {
    jobs.push({
      key: "price",
      pipeline: buildCustomerFilterSummaryPipeline(
        without(filters, { minPrice: undefined, maxPrice: undefined }),
      ),
    });
  }

  if (filters.inStock !== undefined) {
    jobs.push({
      key: "stock",
      pipeline: buildCustomerFilterSummaryPipeline(
        without(filters, { inStock: undefined }),
      ),
    });
  }

  if (filters.minRating !== undefined) {
    jobs.push({
      key: "rating",
      pipeline: buildCustomerFilterSummaryPipeline(
        without(filters, { minRating: undefined }),
      ),
    });
  }

  for (const filter of filters.attributes) {
    jobs.push({
      key: `attribute:${filter.code}`,
      pipeline: buildCustomerAttributeFacetPipeline(
        without(filters, {
          attributes: filters.attributes.filter(
            (other) => other.code !== filter.code,
          ),
        }),
        {
          onlyAttribute: filter.attributeId,
          selectedFilter: filter,
        },
      ),
    });
  }

  return jobs;
};

// Bound parallel DB workload and each aggregation's execution time.
const runJobs = async (jobs, deadline) => {
  const results = new Map();
  let next = 0;
  let failure = null;

  const worker = async () => {
    while (!failure && next < jobs.length) {
      const job = jobs[next++];
      const remaining = deadline - Date.now();

      if (remaining <= 0) {
        failure = Object.assign(new Error("Catalog query timed out"), {
          statusCode: 503,
        });
        return;
      }

      try {
        const rows = await Product.aggregate(job.pipeline)
          .allowDiskUse(true)
          .option({ maxTimeMS: Math.min(remaining, MAX_QUERY_TIME_MS) });
        results.set(job.key, rows);
      } catch (error) {
        if (!failure) {
          console.error(
            "Customer product filter query failed:",
            job.key,
            error.code,
            error.message,
          );
          failure = error;
        }
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(QUERY_CONCURRENCY, jobs.length) }, worker),
  );

  if (failure) throw failure;
  return results;
};

// ==========================================
// SAFE CUSTOMER RESPONSE
// ==========================================

const emptySummary = {
  total: 0,
  minPrice: null,
  maxPrice: null,
  inStock: 0,
  outOfStock: 0,
};

const summaryOf = (result) =>
  result?.[0]?.summary?.[0] || emptySummary;

const formatSelectedAttributes = (filters) =>
  Object.fromEntries(
    filters.attributes.map((attribute) => [
      attribute.code,
      attribute.range
        ? {
            ...(attribute.min === undefined ? {} : { min: attribute.min }),
            ...(attribute.max === undefined ? {} : { max: attribute.max }),
          }
        : attribute.values,
    ]),
  );

const formatAttribute = (row, applied) => {
  const selection = applied[row.attribute.attributeCode];
  const selectedValues = Array.isArray(selection)
    ? new Set(selection.map(optionKey))
    : new Set();

  return {
    attributeId: id(row._id),
    attributeName: row.attribute.attributeName,
    attributeCode: row.attribute.attributeCode,
    attributeType: row.attribute.attributeType,
    attributeUnit: row.attribute.attributeUnit || "",
    sortOrder: row.attribute.attributeSortOrder || 0,
    options: row.options.map((option) => ({
      value: option.value,
      label: option.label,
      colorCode: option.colorCode,
      sortOrder: option.sortOrder,
      count: option.count,
      selected: selectedValues.has(optionKey(option.value)),
    })),
    optionCount: row.optionCount,
    hasMoreOptions: row.optionCount > row.options.length,
    ...(row.attribute.attributeType === "Number"
      ? { min: row.minValue, max: row.maxValue }
      : {}),
    selected: selection ?? null,
  };
};

export const formatCustomerFilterResponse = (filters, results) => {
  const base = results.get("base")?.[0] || {};
  const baseSummary = summaryOf(results.get("base"));
  const price = summaryOf(results.get("price") || results.get("base"));
  const stock = summaryOf(results.get("stock") || results.get("base"));
  const rating = summaryOf(results.get("rating") || results.get("base"));
  const categoryRows = base.categories || [];
  const brandRows = (results.get("brands")?.[0] || base).brands || [];

  const selectedCategoryIds = new Set(filters.categoryIds.map(id));
  const selectedCategorySlugs = new Set(filters.categorySlugs);
  const selectedBrandIds = new Set(filters.brandIds.map(id));
  const selectedBrandSlugs = new Set(filters.brandSlugs);
  const appliedAttributes = formatSelectedAttributes(filters);

  const unselectedRows = results.get("unselectedAttributes") || [];
  const selectedRows = filters.attributes.flatMap(
    (filter) => results.get(`attribute:${filter.code}`) || [],
  );

  // Give applied attribute groups precedence over the 100-group display cap.
  const allAttributes = [
    ...selectedRows,
    ...unselectedRows,
  ];
  const attributes = allAttributes
    .slice(0, MAX_ATTRIBUTE_GROUPS)
    .map((row) => formatAttribute(row, appliedAttributes))
    .sort((a, b) =>
      a.sortOrder - b.sortOrder ||
      a.attributeName.localeCompare(b.attributeName) ||
      a.attributeId.localeCompare(b.attributeId),
    );

  return {
    totalProducts: baseSummary.total,
    currency: "INR",
    priceUnit: "paise",

    categories: categoryRows.slice(0, MAX_CATEGORY_OPTIONS).map((row) => ({
      _id: id(row._id),
      categoryName: row.category.categoryName,
      categorySlug: row.category.categorySlug,
      parentCategory: row.category.parentCategory
        ? id(row.category.parentCategory)
        : null,
      categoryAncestors: (row.category.categoryAncestors || []).map(id),
      count: row.count,
      selected:
        selectedCategoryIds.has(id(row._id)) ||
        selectedCategorySlugs.has(row.category.categorySlug),
    })),

    brands: brandRows.slice(0, MAX_BRAND_OPTIONS).map((row) => ({
      _id: id(row._id),
      brandName: row.brandName,
      brandSlug: row.brandSlug,
      count: row.count,
      selected:
        selectedBrandIds.has(id(row._id)) ||
        selectedBrandSlugs.has(row.brandSlug),
    })),

    priceRange: {
      min: price.minPrice,
      max: price.maxPrice,
      selectedMin: filters.minPrice ?? null,
      selectedMax: filters.maxPrice ?? null,
    },

    availability: [
      {
        value: true,
        label: "In stock",
        count: stock.inStock,
        selected: filters.inStock === true,
      },
      {
        value: false,
        label: "Out of stock",
        count: stock.outOfStock,
        selected: filters.inStock === false,
      },
    ],

    ratings: RATING_LEVELS.map((value) => ({
      value,
      label: `${value} stars & above`,
      count: rating[`rating${value}`] || 0,
      selected: filters.minRating === value,
    })),

    attributes,

    // Always preserve the customer's choices, even when a combination
    // produces zero results and an applied facet has no returned options.
    appliedFilters: {
      category: filters.categorySlugs,
      categoryId: filters.categoryIds.map(id),
      brand: filters.brandSlugs,
      brandId: filters.brandIds.map(id),
      search: filters.search,
      minPrice: filters.minPrice ?? null,
      maxPrice: filters.maxPrice ?? null,
      minRating: filters.minRating ?? null,
      inStock: filters.inStock ?? null,
      featured: filters.featured ?? null,
      attributes: appliedAttributes,
      sort: filters.sort,
    },

    limits: {
      categoriesTruncated: categoryRows.length > MAX_CATEGORY_OPTIONS,
      brandsTruncated: brandRows.length > MAX_BRAND_OPTIONS,
      attributesTruncated: allAttributes.length > MAX_ATTRIBUTE_GROUPS,
      maxOptionsPerAttribute: MAX_OPTIONS_PER_ATTRIBUTE,
    },
  };
};

// ==========================================
// GET CUSTOMER PRODUCT FILTERS
// GET /api/products/filters
// ==========================================

export const getCustomerProductFilters = async (req, res) => {
  try {
    const deadline = Date.now() + QUERY_BUDGET_MS;
    const filters = await parseCustomerCatalogQuery(req.query);
    const results = await runJobs(buildJobs(filters), deadline);

    return res.status(200).json({
      success: true,
      data: formatCustomerFilterResponse(filters, results),
    });
  } catch (error) {
    if (error.statusCode === 400) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (error.statusCode === 503 || error.code === 50) {
      return res.status(503).json({
        success: false,
        message: "Product filters are temporarily busy. Please retry.",
      });
    }

    console.error("Customer product filter error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load product filters",
    });
  }
};
