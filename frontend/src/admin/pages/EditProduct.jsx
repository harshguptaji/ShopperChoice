import { useState } from "react";

import { Link, useParams } from "react-router";

import { Heading, useRecords, money } from "../components/Common";

import { adminService, uid } from "../services/adminService";

const tabs = [
  "General",
  "Attributes",
  "Variants",
  "Images",
  "Inventory",
  "SEO",
  "Return policy",
];

const field = (label, value, change, type = "text", extra = {}) => (
  <label>
    {label}
    <input
      type={type}
      value={value ?? ""}
      onChange={(e) =>
        change(type === "number" ? Number(e.target.value) : e.target.value)
      }
      {...extra}
    />
  </label>
);

export default function EditProduct() {
  const { id } = useParams();
  const { data, loading, reload } = useRecords("products");
  const p = data.find((x) => x._id === id);
  return loading ? (
    "Loading…"
  ) : p ? (
    <Editor key={id} original={p} reload={reload} />
  ) : (
    <Link to="/admin/products">Product not found</Link>
  );
}

function Editor({ original, reload }) {
  const [p, setP] = useState(() => structuredClone(original)),
    [tab, setTab] = useState("General"),
    [msg, setMsg] = useState(""),
    [adjust, setAdjust] = useState({}),
    [busy, setBusy] = useState(false);
  const { data: attrs } = useRecords("attributes");
  const { data: cats } = useRecords("categories");
  const { data: brands } = useRecords("brands");
  const patch = (k, v) => setP((o) => ({ ...o, [k]: v }));
  const variant = (id, k, v) =>
    setP((o) => ({
      ...o,
      variants: o.variants.map((a) => (a._id === id ? { ...a, [k]: v } : a)),
    }));
  const category = cats.find((c) => c._id === p.productCategory);
  const mapping = (id) =>
    category?.categoryAttributes.find((a) => a.attributeId === id);
  const options = (id) =>
    attrs
      .find((a) => a._id === id)
      ?.attributeOptions.filter(
        (o) =>
          o.isActive &&
          (!mapping(id)?.allowedOptions.length ||
            mapping(id).allowedOptions.includes(o.value)),
      ) || [];

  async function save() {
    setBusy(true);
    setMsg("");
    try {
      if (
        p.productName.trim().length < 3 ||
        p.productGST < 0 ||
        p.productGST > 100
      )
        throw Error("Check name and GST");
      if (p.variants.filter((v) => v.isDefaultVariant).length !== 1)
        throw Error("Select exactly one default variant");
      const all = (await adminService.list("products")).data;
      const skus = new Set(
        all
          .filter((x) => x._id !== p._id)
          .flatMap((x) => x.variants.map((v) => v.variantSKU)),
      );
      const combos = new Set();
      for (const v of p.variants) {
        if (!v.variantSKU.trim() || skus.has(v.variantSKU))
          throw Error("Duplicate or missing SKU");
        skus.add(v.variantSKU);
        if (
          !Number.isSafeInteger(v.variantMRP) ||
          !Number.isSafeInteger(v.variantSellingPrice) ||
          v.variantSellingPrice <= 0 ||
          v.variantSellingPrice > v.variantMRP
        )
          throw Error("Invalid variant price");
        const key = JSON.stringify(
          [...v.variantAttributes].sort((a, b) =>
            a.attributeId.localeCompare(b.attributeId),
          ),
        );
        if (combos.has(key)) throw Error("Duplicate variant combination");
        combos.add(key);
        if (v.variantAttributes.some((a) => a.value === ""))
          throw Error("Select all variant values");
      }
      const active = p.variants.filter((v) => v.variantStatus === "Active");
      if (
        p.productStatus === "Active" &&
        (!active.some((v) => v.isDefaultVariant) || !p.productImages.length)
      )
        throw Error(
          "Active product requires common images and active default variant",
        );
      if (
        p.productStatus === "Archived" &&
        p.variants.some((v) => v.variantReservedStock > 0)
      )
        throw Error("Release reservations before archiving");
      const prices = active.map((v) => v.variantSellingPrice),
        mrps = active.map((v) => v.variantMRP),
        available = active.reduce(
          (s, v) => s + v.variantStock - v.variantReservedStock,
          0,
        );
      await adminService.save("products", p._id, {
        ...p,
        productMinPrice: prices.length ? Math.min(...prices) : 0,
        productMaxPrice: prices.length ? Math.max(...prices) : 0,
        productMinMRP: mrps.length ? Math.min(...mrps) : 0,
        productMaxMRP: mrps.length ? Math.max(...mrps) : 0,
        productTotalStock: p.variants.reduce((s, v) => s + v.variantStock, 0),
        productAvailableStock: available,
        productInStock: available > 0,
        productTotalVariants: p.variants.length,
      });
      await reload();
      setMsg("Saved in mock data.");
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  }

  const addVariant = () =>
    patch("variants", [
      ...p.variants,
      {
        _id: uid(),
        variantSKU: p.productCode + "-" + uid().slice(0, 6).toUpperCase(),
        variantAttributes: p.productVariantAttributes.map((attributeId) => ({
          attributeId,
          value: "",
        })),
        variantMRP: 0,
        variantSellingPrice: 0,
        variantStock: 0,
        variantReservedStock: 0,
        variantLowStockThreshold: 5,
        variantStatus: "Draft",
        variantImages: [],
        isDefaultVariant: false,
      },
    ]);

  return (
    <>
      <Heading title="Edit product" description={p.productCode}>
        <Link className="ad-button" to={"/admin/products/" + idOr(p)}>
          Back to details
        </Link>
      </Heading>
      <div className="ad-card ad-tabs">
        {tabs.map((t) => (
          <button
            key={t}
            className={tab === t ? "ad-primary" : ""}
            onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <section className="ad-card">
        <h2>{tab}</h2>
        {tab === "General" && (
          <div className="ad-edit-grid">
            {field("Product name", p.productName, (v) =>
              patch("productName", v),
            )}
            {field(
              "GST %",
              p.productGST,
              (v) => patch("productGST", v),
              "number",
              { min: 0, max: 100 },
            )}
            {field("HSN", p.productHSNCode, (v) => patch("productHSNCode", v))}
            <label>
              Category
              <input
                readOnly
                value={category?.categoryName || p.productCategory}
              />
            </label>
            <label>
              Brand
              <input
                readOnly
                value={
                  brands.find((b) => b._id === p.productBrand)?.brandName ||
                  "None"
                }
              />
            </label>
            <label>
              Status
              <select
                value={p.productStatus}
                onChange={(e) => patch("productStatus", e.target.value)}>
                {["Draft", "Active", "Inactive", "Archived"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            {field(
              "Tags (comma separated)",
              (p.productTags || []).join(","),
              (v) => patch("productTags", v.split(",")),
            )}
            <label className="ad-check">
              <input
                type="checkbox"
                checked={!!p.productFeatured}
                onChange={(e) => patch("productFeatured", e.target.checked)}
              />
              Featured
            </label>
            {["productShortDescription", "productDescription"].map((k) => (
              <label key={k}>
                {k === "productDescription"
                  ? "Description"
                  : "Short description"}
                <textarea
                  value={p[k] || ""}
                  onChange={(e) => patch(k, e.target.value)}
                />
              </label>
            ))}
          </div>
        )}
        {tab === "Attributes" && (
          <>
            {(category?.categoryAttributes || [])
              .filter(
                (m) => !p.productVariantAttributes.includes(m.attributeId),
              )
              .map((m) => {
                const a = attrs.find((x) => x._id === m.attributeId);
                if (!a) return null;
                const val = p.productAttributes.find(
                  (x) => x.attributeId === m.attributeId,
                )?.value;
                const change = (value) =>
                  patch("productAttributes", [
                    ...p.productAttributes.filter(
                      (x) => x.attributeId !== m.attributeId,
                    ),
                    { attributeId: m.attributeId, value },
                  ]);
                return (
                  <label key={m.attributeId}>
                    {a.attributeName}
                    {m.isRequired ? " *" : ""}
                    {["Select", "Color", "MultiSelect"].includes(
                      a.attributeType,
                    ) ? (
                      <select
                        multiple={a.attributeType === "MultiSelect"}
                        value={
                          val ?? (a.attributeType === "MultiSelect" ? [] : "")
                        }
                        onChange={(e) =>
                          change(
                            a.attributeType === "MultiSelect"
                              ? Array.from(
                                  e.target.selectedOptions,
                                  (o) => o.value,
                                )
                              : e.target.value,
                          )
                        }>
                        {a.attributeType !== "MultiSelect" && (
                          <option value="">Select</option>
                        )}
                        {options(m.attributeId).map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : a.attributeType === "Boolean" ? (
                      <select
                        value={String(val ?? false)}
                        onChange={(e) => change(e.target.value === "true")}>
                        <option>true</option>
                        <option>false</option>
                      </select>
                    ) : (
                      <input
                        type={a.attributeType === "Number" ? "number" : "text"}
                        value={val ?? ""}
                        onChange={(e) =>
                          change(
                            a.attributeType === "Number"
                              ? Number(e.target.value)
                              : e.target.value,
                          )
                        }
                      />
                    )}
                  </label>
                );
              })}
          </>
        )}
        {tab === "Variants" && (
          <>
            {p.productType === "Variable" && (
              <button onClick={addVariant}>+ Add variant</button>
            )}
            {p.variants.map((v) => (
              <div className="ad-subcard" key={v._id}>
                <h3>{v.variantSKU}</h3>
                <div className="ad-edit-grid">
                  {field("SKU", v.variantSKU, (x) =>
                    variant(v._id, "variantSKU", x.toUpperCase()),
                  )}
                  {v.variantAttributes.map((a) => (
                    <label key={a.attributeId}>
                      {
                        attrs.find((x) => x._id === a.attributeId)
                          ?.attributeName
                      }
                      <select
                        value={a.value}
                        disabled={original.variants.some(
                          (x) => x._id === v._id,
                        )}
                        onChange={(e) =>
                          variant(
                            v._id,
                            "variantAttributes",
                            v.variantAttributes.map((b) =>
                              b.attributeId === a.attributeId
                                ? { ...b, value: e.target.value }
                                : b,
                            ),
                          )
                        }>
                        <option value="">Select</option>
                        {options(a.attributeId).map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                  {["variantMRP", "variantSellingPrice"].map((k) =>
                    field(
                      k === "variantMRP" ? "MRP ₹" : "Selling price ₹",
                      v[k] / 100,
                      (x) => variant(v._id, k, Math.round(x * 100)),
                      "number",
                      { min: 0, step: 0.01 },
                    ),
                  )}
                  {field(
                    "Low stock threshold",
                    v.variantLowStockThreshold,
                    (x) => variant(v._id, "variantLowStockThreshold", x),
                    "number",
                    { min: 0, step: 1 },
                  )}
                  <label>
                    Status
                    <select
                      value={v.variantStatus}
                      onChange={(e) =>
                        variant(v._id, "variantStatus", e.target.value)
                      }>
                      {["Draft", "Active", "Inactive", "Archived"].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  {[
                    "weightInGrams",
                    "lengthInCM",
                    "widthInCM",
                    "heightInCM",
                  ].map((k) =>
                    field(
                      k,
                      v.variantShipping?.[k] || 0,
                      (x) =>
                        variant(v._id, "variantShipping", {
                          ...v.variantShipping,
                          [k]: x,
                        }),
                      "number",
                      { min: 0 },
                    ),
                  )}
                  <label className="ad-check">
                    <input
                      type="radio"
                      name="defaultVariant"
                      checked={v.isDefaultVariant}
                      onChange={() =>
                        patch(
                          "variants",
                          p.variants.map((a) => ({
                            ...a,
                            isDefaultVariant: a._id === v._id,
                          })),
                        )
                      }
                    />
                    Default variant
                  </label>
                </div>
              </div>
            ))}
          </>
        )}
        {tab === "Images" && (
          <>
            <Images
              title="Common images"
              images={p.productImages || []}
              change={(v) => patch("productImages", v)}
            />
            {p.productVariantAttributes.map((a) =>
              [
                ...new Set(
                  p.variants.flatMap((v) =>
                    v.variantAttributes
                      .filter((b) => b.attributeId === a)
                      .map((b) => b.value),
                  ),
                ),
              ]
                .filter(Boolean)
                .map((value) => (
                  <Images
                    key={a + value}
                    title={`${attrs.find((x) => x._id === a)?.attributeName}: ${value}`}
                    images={
                      p.productAttributeImages?.find(
                        (g) =>
                          g.attributeId === a && g.attributeValue === value,
                      )?.images || []
                    }
                    change={(images) => {
                      const groups = [
                        ...(p.productAttributeImages || []).filter(
                          (g) =>
                            !(
                              g.attributeId === a && g.attributeValue === value
                            ),
                        ),
                        ...(images.length
                          ? [{ attributeId: a, attributeValue: value, images }]
                          : []),
                      ];
                      setP((o) => ({
                        ...o,
                        productAttributeImages: groups,
                        productImageAttributePriority: [
                          ...new Set(groups.map((g) => g.attributeId)),
                        ],
                      }));
                    }}
                  />
                )),
            )}
            {p.variants.map((v) => (
              <Images
                key={v._id}
                title={v.variantSKU}
                images={v.variantImages || []}
                change={(x) => variant(v._id, "variantImages", x)}
              />
            ))}
          </>
        )}
        {tab === "Inventory" && (
          <>
            {p.variants.map((v) => (
              <div className="ad-subcard" key={v._id}>
                <h3>{v.variantSKU}</h3>
                <p>
                  Physical: {v.variantStock} · Reserved:{" "}
                  {v.variantReservedStock} · Available:{" "}
                  {v.variantStock - v.variantReservedStock}
                </p>
                {field(
                  "Stock adjustment (+/-)",
                  adjust[v._id]?.amount ?? 0,
                  (x) =>
                    setAdjust((o) => ({
                      ...o,
                      [v._id]: { ...o[v._id], amount: x },
                    })),
                  "number",
                )}
                {field("Reason", adjust[v._id]?.reason, (x) =>
                  setAdjust((o) => ({
                    ...o,
                    [v._id]: { ...o[v._id], reason: x },
                  })),
                )}
                <button
                  disabled={!original.variants.some((a) => a._id === v._id)}
                  onClick={async () => {
                    try {
                      const r = await adminService.adjustStock(
                        p._id,
                        v._id,
                        adjust[v._id]?.amount,
                        adjust[v._id]?.reason || "",
                      );
                      variant(v._id, "variantStock", r.data.variantStock);
                      await reload();
                      setMsg("Stock adjusted in mock ledger");
                    } catch (e) {
                      setMsg(e.message);
                    }
                  }}>
                  Apply adjustment now
                </button>
              </div>
            ))}
          </>
        )}
        {tab === "SEO" &&
          ["metaTitle", "metaDescription", "metaKeywords"].map((k) =>
            field(
              k,
              k === "metaKeywords"
                ? (p.productSEO?.[k] || []).join(",")
                : p.productSEO?.[k],
              (v) =>
                patch("productSEO", {
                  ...p.productSEO,
                  [k]: k === "metaKeywords" ? v.split(",") : v,
                }),
            ),
          )}
        {tab === "Return policy" &&
          ["Return", "Replace"].map((s, i) => {
            const k = i ? "isReplaceable" : "isReturnable",
              d = i ? "replacementDays" : "returnDays";
            return (
              <div key={s}>
                <label className="ad-check">
                  <input
                    type="checkbox"
                    checked={!!p.productReturnPolicy?.[k]}
                    onChange={(e) =>
                      patch("productReturnPolicy", {
                        ...p.productReturnPolicy,
                        [k]: e.target.checked,
                        [d]: e.target.checked ? 7 : 0,
                      })
                    }
                  />
                  {s} allowed
                </label>
                {field(
                  s + " days",
                  p.productReturnPolicy?.[d] || 0,
                  (v) =>
                    patch("productReturnPolicy", {
                      ...p.productReturnPolicy,
                      [d]: v,
                    }),
                  "number",
                  { min: 0, max: 365, disabled: !p.productReturnPolicy?.[k] },
                )}
              </div>
            );
          })}
      </section>
      {msg && (
        <p role="status" className="ad-card">
          {msg}
        </p>
      )}
      <button className="ad-primary" disabled={busy} onClick={save}>
        {busy ? "Saving…" : "Save product changes"}
      </button>
    </>
  );
}

const idOr = (p) => p._id;

function Images({ title, images, change }) {
  const normalize = (a) =>
    a.map((x, i) => ({ ...x, isPrimary: i === 0, sortOrder: i }));
  return (
    <div className="ad-subcard">
      <h3>{title}</h3>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple
        onChange={(e) => {
          const files = Array.from(e.target.files).filter(
            (f) => f.size <= 8 * 1024 * 1024,
          );
          change(
            normalize(
              [
                ...images,
                ...files.map((f) => ({
                  publicId: "mock/" + uid(),
                  url: URL.createObjectURL(f),
                  altText: title,
                })),
              ].slice(0, 10),
            ),
          );
          e.target.value = "";
        }}
      />
      <div className="ad-image-grid">
        {images.map((im, i) => (
          <div key={im.publicId}>
            <img src={im.url} alt={im.altText} />
            <button
              onClick={() =>
                change(normalize([im, ...images.filter((x) => x !== im)]))
              }>
              {i === 0 ? "Primary" : "Set primary"}
            </button>
            <button
              onClick={() => change(normalize(images.filter((x) => x !== im)))}>
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
