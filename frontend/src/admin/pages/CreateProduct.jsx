import { useState, useEffect } from "react";

import { Link, useNavigate } from "react-router";

import { Heading, useRecords } from "../components/Common";

import { adminProductService as api } from "../services/adminProductService";

import "../styling/ProductWizard.css";

const steps = [
  "Basic details",
  "Attributes",
  "Variants",
  "Images",
  "Settings",
  "Review",
];

const initial = {
  productName: "",
  productCategory: "",
  productBrand: "",
  productType: "Variable",
  productShortDescription: "",
  productDescription: "",
  productGST: "5",
  productHSNCode: "",
  productCode: "",
  productFeatured: false,
};

const fresh = {
  variantSKU: "",
  mrp: "",
  price: "",
  variantStock: "0",
  variantLowStockThreshold: "5",
  enabled: true,
  variantStatus: "Active",
  weightInGrams: "0",
  lengthInCM: "0",
  widthInCM: "0",
  heightInCM: "0",
};

const key = (a) => JSON.stringify(a.map((x) => [x.attributeId, x.value]));

function Field({ label, value, onChange, type = "text", ...props }) {
  return (
    <label>
      {label}
      <input
        type={type}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      />
    </label>
  );
}

function Files({ label, files = [], onChange }) {
  return (
    <div className="pw-files">
      <strong>{label}</strong>
      <input
        aria-label={label}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple
        onChange={(e) => {
          onChange([...files, ...e.target.files].slice(0, 10));
          e.target.value = "";
        }}
      />
      {files.map((f, i) => (
        <div className="ad-line" key={i}>
          <span>{f.name}</span>
          <button
            type="button"
            onClick={() => onChange(files.filter((_, j) => j !== i))}>
            Remove
          </button>
        </div>
      ))}
    </div>
  );
}

export default function CreateProduct() {
  const navigate = useNavigate(),
    { data: categories } = useRecords("categories"),
    { data: brands } = useRecords("brands");
  const [p, P] = useState(initial),
    [step, S] = useState(0),
    [attrs, A] = useState([]),
    [common, C] = useState({}),
    [dims, D] = useState({}),
    [rows, R] = useState([]),
    [def, F] = useState(""),
    [bulk, B] = useState({ mrp: "1499", price: "999", variantStock: "0" }),
    [files, I] = useState({}),
    [seo, E] = useState({
      metaTitle: "",
      metaDescription: "",
      metaKeywords: "",
    }),
    [policy, Q] = useState({
      isReturnable: false,
      returnDays: "0",
      isReplaceable: false,
      replacementDays: "0",
    }),
    [status, T] = useState("Draft"),
    [error, X] = useState(""),
    [busy, U] = useState(false),
    [loading, L] = useState(false),
    [priority, H] = useState([]);
  const patch = (k, v) => P((o) => ({ ...o, [k]: v }));
  const fileSet = (k, v) => I((o) => ({ ...o, [k]: v }));

  // Reload category mappings; changing category deliberately resets dependent selections.

  useEffect(() => {
    let live = true;
    A([]);
    C({});
    D({});
    R([]);
    F("");
    I({});
    H([]);
    if (!p.productCategory) {
      L(false);
      return;
    }
    L(true);
    api
      .form(p.productCategory)
      .then((r) => {
        if (live) A(r.data.attributes);
      })
      .catch((e) => live && X(e.message))
      .finally(() => live && L(false));
    return () => {
      live = false;
    };
  }, [p.productCategory]);

  const dimensionAttrs = attrs.filter(
    (a) => p.productType === "Variable" && a.isVariantAttribute,
  );
  const commonAttrs = attrs.filter((a) => !dimensionAttrs.includes(a));
  const enabled = rows.filter((r) => r.enabled);
  const groups = dimensionAttrs.flatMap((a) =>
    [
      ...new Set(
        enabled.flatMap((r) =>
          r.attributes
            .filter((x) => x.attributeId === a.attributeId)
            .map((x) => x.value),
        ),
      ),
    ].map((value) => ({
      attributeId: a.attributeId,
      attributeValue: value,
      label: a.attributeName + ": " + value,
      field:
        "attributeImages_" +
        a.attributeId +
        "_" +
        String(value).replace(/[^a-zA-Z0-9_-]/g, "_"),
    })),
  );

  const editRow = (id, k, v) =>
    R((old) => old.map((r) => (r.id === id ? { ...r, [k]: v } : r)));

  function generate() {
    let combos = [[]];
    for (const a of dimensionAttrs) {
      const values = dims[a.attributeId] || [];
      if (!values.length) throw Error("Select " + a.attributeName);
      if (combos.length * values.length > 200)
        throw Error("Maximum 200 variants");
      combos = combos.flatMap((c) =>
        values.map((value) => [...c, { attributeId: a.attributeId, value }]),
      );
    }
    if (p.productType === "Variable" && !dimensionAttrs.length)
      throw Error("Category has no variant attributes");
    const next = combos.map((attributes, i) => {
      const id = key(attributes);
      return (
        rows.find((r) => r.id === id) || {
          ...fresh,
          id,
          attributes,
          field: "variantImages_" + crypto.randomUUID().replaceAll("-", ""),
        }
      );
    });
    R(next);
    if (!next.some((r) => r.id === def && r.enabled)) F(next[0].id);
  }

  function typed(a, v) {
    if (a.attributeType === "Number") {
      if (v === "" || !Number.isFinite(Number(v)))
        throw Error("Invalid " + a.attributeName);
      const n = Number(v);
      if (
        (a.attributeMin != null && n < a.attributeMin) ||
        (a.attributeMax != null && n > a.attributeMax)
      )
        throw Error("Out of range: " + a.attributeName);
      return n;
    }
    return v;
  }

  function validate(n) {
    if (n === 0) {
      if (
        p.productName.trim().length < 3 ||
        !p.productCategory ||
        loading ||
        p.productGST === "" ||
        Number(p.productGST) < 0 ||
        Number(p.productGST) > 100 ||
        !/^$|^\d{4}$|^\d{6}$|^\d{8}$/.test(p.productHSNCode)
      )
        throw Error("Check product name, category, GST and HSN");
    }
    if (n === 1) {
      for (const a of commonAttrs) {
        const v = common[a.attributeId];
        if (
          a.isRequired &&
          (v == null || v === "" || (Array.isArray(v) && !v.length))
        )
          throw Error("Required: " + a.attributeName);
        if (v != null && v !== "") typed(a, v);
      }
      generate();
    }
    if (n === 2) {
      if (!enabled.length || !enabled.some((r) => r.id === def))
        throw Error("Select an enabled default variant");
      const skus = new Set();
      for (const r of enabled) {
        if (
          !r.mrp ||
          !r.price ||
          Number(r.price) <= 0 ||
          Number(r.price) > Number(r.mrp) ||
          !Number.isSafeInteger(Math.round(Number(r.mrp) * 100)) ||
          !Number.isSafeInteger(Number(r.variantStock)) ||
          Number(r.variantStock) < 0 ||
          !Number.isSafeInteger(Number(r.variantLowStockThreshold)) ||
          Number(r.variantLowStockThreshold) < 0
        )
          throw Error("Check variant prices and stock");
        if (r.variantSKU) {
          const s = r.variantSKU.trim().toUpperCase();
          if (skus.has(s)) throw Error("Duplicate SKU");
          skus.add(s);
        }
      }
    }
  }

  function next() {
    try {
      validate(step);
      X("");
      S((s) => s + 1);
    } catch (e) {
      X(e.message);
    }
  }

  async function add(a, option) {
    try {
      U(true);
      await api.addOption(p.productCategory, a, option);
      A((await api.form(p.productCategory)).data.attributes);
      X("");
    } catch (e) {
      X(e.message);
    } finally {
      U(false);
    }
  }

  async function save() {
    try {
      U(true);
      X("");
      validate(0);
      validate(2);
      if (
        status === "Active" &&
        (!files.commonImages?.length ||
          !enabled.some((r) => r.id === def && r.variantStatus === "Active"))
      )
        throw Error(
          "Publishing requires common images and an active default variant",
        );
      const fd = new FormData();
      const usedGroups = groups.filter((g) => files[g.field]?.length);
      const ids = [...new Set(usedGroups.map((g) => g.attributeId))];
      const order = [
        ...priority.filter((x) => ids.includes(x)),
        ...ids.filter((x) => !priority.includes(x)),
      ];
      const payload = {
        ...p,
        productName: p.productName.trim(),
        productGST: Number(p.productGST),
        productBrand: p.productBrand || null,
        productStatus: status,
        productAttributes: commonAttrs
          .filter(
            (a) =>
              common[a.attributeId] != null && common[a.attributeId] !== "",
          )
          .map((a) => ({
            attributeId: a.attributeId,
            value: typed(a, common[a.attributeId]),
          })),
        productVariantAttributes: dimensionAttrs.map((a) => a.attributeId),
        productSEO: {
          ...seo,
          metaKeywords: seo.metaKeywords
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        },
        productReturnPolicy: {
          ...policy,
          returnDays: policy.isReturnable ? Number(policy.returnDays) : 0,
          replacementDays: policy.isReplaceable
            ? Number(policy.replacementDays)
            : 0,
        },
        attributeImageGroups: usedGroups.map((g) => ({
          attributeId: g.attributeId,
          attributeValue: g.attributeValue,
          imageField: g.field,
        })),
        productImageAttributePriority: order,
        variants: enabled.map((r) => ({
          ...(r.variantSKU.trim() ? { variantSKU: r.variantSKU.trim() } : {}),
          variantAttributes: r.attributes,
          variantMRP: Math.round(Number(r.mrp) * 100),
          variantSellingPrice: Math.round(Number(r.price) * 100),
          variantStock: Number(r.variantStock),
          variantLowStockThreshold: Number(r.variantLowStockThreshold),
          variantStatus: status === "Draft" ? "Draft" : r.variantStatus,
          isDefaultVariant: r.id === def,
          variantShipping: Object.fromEntries(
            ["weightInGrams", "lengthInCM", "widthInCM", "heightInCM"].map(
              (k) => [k, Number(r[k])],
            ),
          ),
          ...(files[r.field]?.length ? { imageField: r.field } : {}),
        })),
      };
      if (!payload.productCode) delete payload.productCode;
      const fields = [
        "commonImages",
        ...usedGroups.map((g) => g.field),
        ...enabled.map((r) => r.field),
      ];
      const all = fields.flatMap((k) => files[k] || []);
      if (
        all.length > 40 ||
        all.reduce((s, f) => s + f.size, 0) > 80 * 1024 * 1024 ||
        all.some((f) => f.size > 8 * 1024 * 1024)
      )
        throw Error("Image limits: 40 files, 80 MB total, 8 MB each");
      fd.append("productData", JSON.stringify(payload));
      fields.forEach((k) => (files[k] || []).forEach((f) => fd.append(k, f)));
      const result = await api.create(fd);
      navigate("/admin/products/" + result.data._id);
    } catch (e) {
      X(e.message);
    } finally {
      U(false);
    }
  }

  return (
    <>
      <Heading
        title="Create product"
        description="Configure a simple or variable product.">
        <Link className="ad-button" to="/admin/products">
          Cancel
        </Link>
      </Heading>
      <div className="pw-steps">
        {steps.map((s, i) => (
          <button
            key={s}
            disabled={i > step}
            className={i === step ? "ad-primary" : ""}
            onClick={() => S(i)}>
            {i + 1}. {s}
          </button>
        ))}
      </div>
      <section className="ad-card pw">
        <h2>{steps[step]}</h2>
        {step === 0 && (
          <>
            <Field
              label="Product name"
              value={p.productName}
              onChange={(v) => patch("productName", v)}
            />
            <div className="pw-grid">
              <label>
                Category
                <select
                  value={p.productCategory}
                  onChange={(e) => patch("productCategory", e.target.value)}>
                  <option value="">Select category</option>
                  {categories
                    .filter((c) => c.categoryStatus === "Active")
                    .map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.categoryName}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Brand
                <select
                  value={p.productBrand}
                  onChange={(e) => patch("productBrand", e.target.value)}>
                  <option value="">No brand</option>
                  {brands
                    .filter((b) => b.brandStatus === "Active")
                    .map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.brandName}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Product type
                <select
                  value={p.productType}
                  onChange={(e) => patch("productType", e.target.value)}>
                  <option>Simple</option>
                  <option>Variable</option>
                </select>
              </label>
              <Field
                label="Product code (optional)"
                value={p.productCode}
                onChange={(v) => patch("productCode", v)}
              />
              <Field
                label="GST %"
                type="number"
                value={p.productGST}
                onChange={(v) => patch("productGST", v)}
              />
              <Field
                label="HSN"
                value={p.productHSNCode}
                onChange={(v) => patch("productHSNCode", v)}
              />
            </div>
            {["productShortDescription", "productDescription"].map((k) => (
              <label key={k}>
                {k === "productDescription"
                  ? "Description"
                  : "Short description"}
                <textarea
                  value={p[k]}
                  onChange={(e) => patch(k, e.target.value)}
                />
              </label>
            ))}
          </>
        )}
        {step === 1 && (
          <>
            {loading
              ? "Loading…"
              : attrs.map((a) => (
                  <Attribute
                    key={a.attributeId}
                    a={a}
                    dimension={dimensionAttrs.includes(a)}
                    value={
                      dimensionAttrs.includes(a)
                        ? dims[a.attributeId] || []
                        : common[a.attributeId]
                    }
                    change={(v) =>
                      dimensionAttrs.includes(a)
                        ? D((o) => ({ ...o, [a.attributeId]: v }))
                        : C((o) => ({ ...o, [a.attributeId]: v }))
                    }
                    add={(o) => add(a, o)}
                    busy={busy}
                  />
                ))}
          </>
        )}
        {step === 2 && (
          <>
            <div className="pw-grid">
              {Object.keys(bulk).map((k) => (
                <Field
                  key={k}
                  label={
                    {
                      mrp: "Bulk MRP ₹",
                      price: "Bulk selling price ₹",
                      variantStock: "Bulk stock",
                    }[k]
                  }
                  type="number"
                  value={bulk[k]}
                  onChange={(v) => B((o) => ({ ...o, [k]: v }))}
                />
              ))}
            </div>
            <button
              onClick={() =>
                R((old) => old.map((r) => (r.enabled ? { ...r, ...bulk } : r)))
              }>
              Apply to enabled variants
            </button>
            {rows.map((r) => (
              <section className="pw-variant" key={r.id}>
                <h3>
                  {r.attributes.map((a) => String(a.value)).join(" / ") ||
                    "Default variant"}
                </h3>
                <label className="ad-check">
                  <input
                    type="checkbox"
                    checked={r.enabled}
                    onChange={(e) => editRow(r.id, "enabled", e.target.checked)}
                  />
                  Include variant
                </label>
                {r.enabled && (
                  <>
                    <label className="ad-check">
                      <input
                        type="radio"
                        name="defaultVariant"
                        checked={def === r.id}
                        onChange={() => F(r.id)}
                      />
                      Default variant
                    </label>
                    <div className="pw-grid">
                      {Object.keys(fresh)
                        .filter(
                          (k) => !["enabled", "variantStatus"].includes(k),
                        )
                        .map((k) => (
                          <Field
                            key={k}
                            label={
                              {
                                variantSKU: "SKU (optional)",
                                mrp: "MRP ₹",
                                price: "Selling price ₹",
                                variantStock: "Opening stock",
                                variantLowStockThreshold: "Low stock threshold",
                                weightInGrams: "Weight (g)",
                                lengthInCM: "Length (cm)",
                                widthInCM: "Width (cm)",
                                heightInCM: "Height (cm)",
                              }[k]
                            }
                            type={k === "variantSKU" ? "text" : "number"}
                            value={r[k]}
                            onChange={(v) => editRow(r.id, k, v)}
                          />
                        ))}
                    </div>
                    <label>
                      Status
                      <select
                        value={r.variantStatus}
                        onChange={(e) =>
                          editRow(r.id, "variantStatus", e.target.value)
                        }>
                        <option>Active</option>
                        <option>Inactive</option>
                        <option>Draft</option>
                      </select>
                    </label>
                  </>
                )}
              </section>
            ))}
          </>
        )}
        {step === 3 && (
          <>
            <Files
              label="Common product images"
              files={files.commonImages}
              onChange={(v) => fileSet("commonImages", v)}
            />
            {groups.map((g) => (
              <Files
                key={g.field}
                label={g.label + " shared images"}
                files={files[g.field]}
                onChange={(v) => fileSet(g.field, v)}
              />
            ))}
            {enabled.map((r) => (
              <Files
                key={r.field}
                label={
                  (r.attributes.map((a) => a.value).join(" / ") || "Default") +
                  " SKU images"
                }
                files={files[r.field]}
                onChange={(v) => fileSet(r.field, v)}
              />
            ))}
            <label>
              Preferred shared image attribute
              <select
                value={priority[0] || ""}
                onChange={(e) => H(e.target.value ? [e.target.value] : [])}>
                <option value="">Automatic</option>
                {dimensionAttrs.map((a) => (
                  <option key={a.attributeId} value={a.attributeId}>
                    {a.attributeName}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {step === 4 && (
          <>
            <label className="ad-check">
              <input
                type="checkbox"
                checked={p.productFeatured}
                onChange={(e) => patch("productFeatured", e.target.checked)}
              />
              Featured product
            </label>
            {Object.keys(seo).map((k) => (
              <Field
                key={k}
                label={k}
                value={seo[k]}
                onChange={(v) => E((o) => ({ ...o, [k]: v }))}
              />
            ))}
            {["Return", "Replacement"].map((s, i) => {
              const flag = i ? "isReplaceable" : "isReturnable",
                days = i ? "replacementDays" : "returnDays";
              return (
                <div key={s}>
                  <label className="ad-check">
                    <input
                      type="checkbox"
                      checked={policy[flag]}
                      onChange={(e) =>
                        Q((o) => ({ ...o, [flag]: e.target.checked }))
                      }
                    />
                    {s} allowed
                  </label>
                  {policy[flag] && (
                    <Field
                      label={s + " days"}
                      type="number"
                      value={policy[days]}
                      onChange={(v) => Q((o) => ({ ...o, [days]: v }))}
                    />
                  )}
                </div>
              );
            })}
          </>
        )}
        {step === 5 && (
          <>
            <h3>{p.productName}</h3>
            <p>
              {p.productType} · {enabled.length} enabled variants ·{" "}
              {enabled.reduce((s, r) => s + Number(r.variantStock), 0)} units
            </p>
            {enabled.map((r) => (
              <div className="ad-line" key={r.id}>
                <span>
                  {r.attributes.map((a) => a.value).join(" / ") || "Default"}
                </span>
                <strong>
                  ₹{r.price} · {r.variantStock} units
                </strong>
              </div>
            ))}
            <label>
              Product status
              <select value={status} onChange={(e) => T(e.target.value)}>
                <option>Draft</option>
                <option>Active</option>
              </select>
            </label>
            <p className="ad-muted">
              Mock mode: no database or Cloudinary upload.
            </p>
          </>
        )}
        {error && (
          <p role="alert" className="ad-error">
            {error}
          </p>
        )}
        <div className="pw-footer">
          <button
            disabled={!step || busy}
            onClick={() => {
              X("");
              S((s) => s - 1);
            }}>
            Previous
          </button>
          <button
            className="ad-primary"
            disabled={busy || loading}
            onClick={step === 5 ? save : next}>
            {busy ? "Please wait…" : step === 5 ? "Save product" : "Next"}
          </button>
        </div>
      </section>
    </>
  );
}

function Attribute({ a, dimension, value, change, add, busy }) {
  const [label, L] = useState(""),
    [color, C] = useState("#808080");
  const multiple = dimension || a.attributeType === "MultiSelect",
    opts = a.categoryOptions || [];
  const toggle = (v) =>
    change(
      (value || []).includes(v)
        ? value.filter((x) => x !== v)
        : [...(value || []), v],
    );
  return (
    <section className="pw-variant">
      <h3>
        {a.attributeName} {a.isRequired ? "*" : ""}
      </h3>
      <p className="ad-muted">
        {dimension ? "Variant dimension" : "Common attribute"}
      </p>
      {["Select", "MultiSelect", "Color"].includes(a.attributeType) ? (
        <>
          {multiple ? (
            <div className="pw-options">
              {opts.map((o) => (
                <label className="ad-check" key={o.value}>
                  <input
                    type="checkbox"
                    checked={(value || []).includes(o.value)}
                    onChange={() => toggle(o.value)}
                  />
                  {o.label}
                </label>
              ))}
            </div>
          ) : (
            <select
              value={value ?? ""}
              onChange={(e) => change(e.target.value)}>
              <option value="">Select</option>
              {opts.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          )}
          {a.otherGlobalOptions.map((o) => (
            <button key={o.value} disabled={busy} onClick={() => add(o)}>
              Add {o.label} to category
            </button>
          ))}
          <div className="pw-grid">
            <Field label="New option" value={label} onChange={L} />
            {a.attributeType === "Color" && (
              <Field label="Color" type="color" value={color} onChange={C} />
            )}
          </div>
          <button
            disabled={!label.trim() || busy}
            onClick={() => {
              add({
                label: label.trim(),
                value: label.trim().toLowerCase().replace(/\s+/g, "_"),
                isActive: true,
                colorCode: a.attributeType === "Color" ? color : null,
                sortOrder: 0,
              });
              L("");
            }}>
            Create master option
          </button>
          <p className="ad-muted">
            Master options are saved immediately, even if product creation is
            cancelled.
          </p>
        </>
      ) : a.attributeType === "Boolean" ? (
        <select
          value={dimension ? "" : value == null ? "" : String(value)}
          onChange={(e) =>
            dimension
              ? toggle(e.target.value === "true")
              : change(e.target.value === "true")
          }>
          <option value="">Select</option>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      ) : (
        <Field
          label={
            dimension ? "Numeric options (comma separated)" : a.attributeName
          }
          value={dimension ? (value || []).join(",") : value}
          onChange={(v) =>
            dimension
              ? change(
                  v
                    .split(",")
                    .filter(
                      (x) => x.trim() !== "" && Number.isFinite(Number(x)),
                    )
                    .map(Number),
                )
              : change(v)
          }
        />
      )}{" "}
      {dimension && a.attributeType === "Boolean" && (
        <p>Selected: {(value || []).map(String).join(", ")}</p>
      )}
    </section>
  );
}
