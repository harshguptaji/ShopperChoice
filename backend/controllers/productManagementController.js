import Product from "../models/productModel.js";

import ProductVariant from "../models/productVariantModel.js";

import {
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

const pageArgs = (q) => {
  const page = Number(q.page ?? 1),
    limit = Number(q.limit ?? 20);
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  )
    fail("Invalid pagination");
  return { page, limit };
};

export const getAllProducts = handle(async (req, res) => {
  const { page, limit } = pageArgs(req.query);
  const q = req.query,
    f = {};
  if (q.search !== undefined) {
    if (typeof q.search !== "string" || q.search.length > 100)
      fail("Invalid search");
    const r = new RegExp(q.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    f.$or = [{ productName: r }, { productCode: r }, { productSlug: r }];
  }
  for (const [key, allowed] of [
    ["productStatus", ["Draft", "Active", "Inactive", "Archived"]],
    ["productType", ["Simple", "Variable"]],
  ])
    if (q[key] !== undefined) {
      if (!allowed.includes(q[key])) fail(`Invalid ${key}`);
      f[key] = q[key];
    }
  if (q.categoryId) f.productCategory = id(q.categoryId);
  if (q.brandId) f.productBrand = id(q.brandId);
  for (const key of ["productInStock", "productFeatured"])
    if (q[key] !== undefined) {
      if (!["true", "false"].includes(q[key])) fail(`Invalid ${key}`);
      f[key] = q[key] === "true";
    }
  const sorts = {
    latest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    priceLow: { productMinPrice: 1, _id: 1 },
    priceHigh: { productMinPrice: -1, _id: 1 },
  };
  const sort = sorts[q.sort ?? "latest"];
  if (!sort) fail("Invalid sort");
  const [items, total] = await Promise.all([
    Product.find(f)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("productCategory", "categoryName categorySlug")
      .populate("productBrand", "brandName brandSlug")
      .lean(),
    Product.countDocuments(f),
  ]);
  ok(res, {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

export const getProductById = handle(async (req, res) => {
  const p = await product(req);
  const variants = await ProductVariant.find({ productId: p._id }).sort({
    variantSortOrder: 1,
    _id: 1,
  });
  ok(res, { ...p.toObject(), variants: variants.map(safeVariant) });
});

export const editProduct = handle(async (req, res) => {
  const allowed = [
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
  fields(req.body, allowed);
  const result = await transaction(async (s) => {
    const p = await product(req, s);
    editable(p);
    const { mappingMap } = await getProductCategory(
      String(p.productCategory),
      true,
      s,
    );
    for (const k of allowed) {
      if (!Object.hasOwn(req.body, k)) continue;
      let v = req.body[k];
      if (k === "productBrand") v = await validateProductBrand(v, s);
      if (k === "productAttributes")
        v = validateProductAttributes(
          v,
          mappingMap,
          p.productVariantAttributes.map(String),
          p.productStatus === "Active",
        );
      if (
        [
          "productName",
          "productShortDescription",
          "productDescription",
          "productHSNCode",
        ].includes(k) &&
        typeof v !== "string"
      )
        fail(`Invalid ${k}`);
      if (k === "productGST" && (typeof v !== "number" || !Number.isFinite(v)))
        fail("Invalid GST");
      if (k === "productFeatured" && typeof v !== "boolean")
        fail("Invalid featured flag");
      p[k] = v;
    }
    p.updatedBy = req.user._id;
    await p.save({ session: s });
    return p;
  });
  ok(res, result);
});

export const updateProductStatus = handle(async (req, res) => {
  fields(req.body, ["productStatus"]);
  const status = req.body.productStatus;
  if (!["Draft", "Active", "Inactive", "Archived"].includes(status))
    fail("Invalid status");
  const result = await transaction(async (s) => {
    const p = await product(req, s);
    editable(p);
    const vs = await ProductVariant.find({ productId: p._id }).session(s);
    if (status === "Archived" && vs.some((v) => v.variantReservedStock > 0))
      fail("Release reservations before archiving", 409);
    if (status === "Active") {
      const { mappingMap } = await getProductCategory(
        String(p.productCategory),
        true,
        s,
      );
      await validateProductBrand(p.productBrand, s);
      const dims = validateVariantConfiguration(
        p.productType,
        p.productVariantAttributes.map(String),
        mappingMap,
      );
      validateProductAttributes(
        p.productAttributes.map((x) => x.toObject()),
        mappingMap,
        dims,
        true,
      );
      for (const v of vs.filter((v) => v.variantStatus === "Active"))
        validateVariantAttributes(
          v.variantAttributes.map((x) => x.toObject()),
          dims,
          mappingMap,
        );
      if (!p.productImages.length) fail("Common images required");
      p.productPublishedAt ??= new Date();
    }
    p.productStatus = status;
    p.updatedBy = req.user._id;
    return refreshProductSummary(p, s);
  });
  ok(res, result);
});
