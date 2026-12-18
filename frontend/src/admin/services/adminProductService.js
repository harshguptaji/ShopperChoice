import { adminService, uid } from "./adminService";

// Replace this adapter with the dedicated backend endpoints. Files are never uploaded in mock mode.
export const adminProductService = {
  async form(id) {
    const c = (await adminService.get("categories", id)).data;
    const attrs = (await adminService.list("attributes")).data;
    return {
      success: true,
      data: {
        attributes: c.categoryAttributes
          .map((m) => {
            const a = attrs.find((x) => x._id === m.attributeId);
            const opts = a.attributeOptions.filter((o) => o.isActive);
            return {
              ...a,
              ...m,
              categoryOptions: opts.filter(
                (o) =>
                  !m.allowedOptions.length ||
                  m.allowedOptions.includes(o.value),
              ),
              otherGlobalOptions: opts.filter(
                (o) =>
                  m.allowedOptions.length &&
                  !m.allowedOptions.includes(o.value),
              ),
            };
          })
          .filter((a) => a.attributeStatus === "Active"),
      },
    };
  },
  async addOption(categoryId, a, option) {
    if (!a.attributeOptions.some((o) => o.value === option.value)) {
      await adminService.save("attributes", a.attributeId, {
        attributeOptions: [...a.attributeOptions, option],
      });
    }
    const c = (await adminService.get("categories", categoryId)).data;
    await adminService.save("categories", categoryId, {
      categoryAttributes: c.categoryAttributes.map((m) =>
        m.attributeId === a.attributeId && m.allowedOptions.length
          ? {
              ...m,
              allowedOptions: [...new Set([...m.allowedOptions, option.value])],
            }
          : m,
      ),
    });
  },
  async create(form) {
    const p = JSON.parse(form.get("productData"));
    const existing = (await adminService.list("products")).data;
    const code = p.productCode || "PRD-" + uid().slice(0, 8).toUpperCase();
    const slug =
      p.productSlug ||
      p.productName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    if (existing.some((x) => x.productCode === code || x.productSlug === slug))
      throw Error("Duplicate product code or slug");
    const used = new Set(
      existing.flatMap((x) => x.variants.map((v) => v.variantSKU)),
    );
    const images = (field) =>
      form
        .getAll(field)
        .map((f, i) => ({
          publicId: "mock/" + uid(),
          url: URL.createObjectURL(f),
          altText: p.productName,
          isPrimary: i === 0,
          sortOrder: i,
        }));
    const variants = p.variants.map((v, i) => {
      const sku = (
        v.variantSKU || code + "-" + String(i + 1).padStart(3, "0")
      ).toUpperCase();
      if (used.has(sku)) throw Error("Duplicate SKU: " + sku);
      used.add(sku);
      const { imageField, ...rest } = v;
      return {
        ...rest,
        _id: uid(),
        variantSKU: sku,
        variantReservedStock: 0,
        variantImages: imageField ? images(imageField) : [],
      };
    });
    const { attributeImageGroups, ...rest } = p;
    const active = variants.filter((v) => v.variantStatus === "Active");
    const prices = active.map((v) => v.variantSellingPrice),
      mrps = active.map((v) => v.variantMRP);
    const available = active.reduce((s, v) => s + v.variantStock, 0);
    return adminService.save("products", null, {
      ...rest,
      productCode: code,
      productSlug: slug,
      variants,
      productImages: images("commonImages"),
      productAttributeImages: attributeImageGroups.map((g) => ({
        attributeId: g.attributeId,
        attributeValue: g.attributeValue,
        images: images(g.imageField),
      })),
      productMinPrice: prices.length ? Math.min(...prices) : 0,
      productMaxPrice: prices.length ? Math.max(...prices) : 0,
      productMinMRP: mrps.length ? Math.min(...mrps) : 0,
      productMaxMRP: mrps.length ? Math.max(...mrps) : 0,
      productTotalStock: variants.reduce((s, v) => s + v.variantStock, 0),
      productAvailableStock: available,
      productInStock: available > 0,
      productTotalVariants: variants.length,
    });
  },
};
