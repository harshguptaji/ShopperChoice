import { useEffect, useRef, useState } from "react";

import { useDispatch } from "react-redux";

import { useNavigate, useParams } from "react-router";

import {
  ArrowLeft,
  Save,
  Plus,
  Pencil,
  Layers,
  Star,
  X,
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  LockKeyhole,
  Package,
  IndianRupee,
  Settings,
} from "lucide-react";

import {
  getProductByIdAPI,
  editProductAPI,
  addVariantAPI,
  editVariantAPI,
  updateVariantStatusAPI,
  setDefaultVariantAPI,
} from "../../../features/admin/products/adminProductAPI";

import { clearSelectedProduct } from "../../../features/admin/products/adminProductSlice";

import adminApi from "../../../features/admin/auth/adminAuthAPI";

import "../../styling/Products.css";

// ==========================================
// CONSTANTS
// ==========================================

const VARIANT_TRANSITIONS = {
  Draft: ["Active", "Inactive", "Archived"],
  Active: ["Inactive", "Archived"],
  Inactive: ["Active", "Archived"],
  Archived: [],
};

const getId = (value) => (typeof value === "object" ? value?._id : value);

const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format((value || 0) / 100);

const toRupees = (value) => (Number.isFinite(value) ? String(value / 100) : "");

const toPaise = (value, label) => {
  const text = String(value).trim();

  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    throw new Error(
      `${label} must be a valid amount with up to 2 decimal places`,
    );
  }

  const [whole, decimal = ""] = text.split(".");

  const amount = Number(whole) * 100 + Number(decimal.padEnd(2, "0"));

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error(`${label} must be greater than zero`);
  }

  return amount;
};

const integerValue = (value, label, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  if (String(value).trim() === "") {
    throw new Error(`${label} is required`);
  }

  const number = Number(value);

  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new Error(`Invalid ${label}`);
  }

  return number;
};

const numberValue = (value, label, min = 0) => {
  if (String(value).trim() === "") {
    throw new Error(`${label} is required`);
  }

  const number = Number(value);

  if (!Number.isFinite(number) || number < min) {
    throw new Error(`Invalid ${label}`);
  }

  return number;
};

const splitTags = (value) => {
  const tags = String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const unique = [
    ...new Map(tags.map((tag) => [tag.toLowerCase(), tag])).values(),
  ];

  if (unique.length > 30 || unique.some((tag) => tag.length > 100)) {
    throw new Error("Maximum 30 tags or keywords, each up to 100 characters");
  }

  return unique;
};

const errorMessage = (error) =>
  error?.response?.data?.message || error?.message || "Something went wrong";

// ==========================================
// REUSABLE COMPONENTS
// ==========================================

const Field = ({ label, required, hint, children, full = false }) => (
  <div className={`ad-prod-field ${full ? "ad-prod-field-full" : ""}`}>
    <label>
      {label}
      {required && <span className="ad-prod-required"> *</span>}
    </label>

    {children}

    {hint && <small>{hint}</small>}
  </div>
);

const Section = ({ title, description, action, children }) => (
  <section className="ad-prod-form-section">
    <div className="ad-prod-section-heading">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>

      {action}
    </div>

    <div className="ad-prod-section-body">{children}</div>
  </section>
);

const StatusBadge = ({ status }) => (
  <span
    className={`ad-prod-status ad-prod-status-${String(status).toLowerCase()}`}>
    <span className="ad-prod-status-dot" />
    {status}
  </span>
);

const Modal = ({ title, busy, onClose, children }) => {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="ad-prod-modal ad-prod-modal-wide"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();

        if (!busy) onClose();
      }}>
      <div className="ad-prod-modal-header">
        <h2>{title}</h2>

        <button
          type="button"
          className="ad-prod-icon-btn"
          aria-label="Close"
          disabled={busy}
          onClick={onClose}>
          <X size={20} />
        </button>
      </div>

      {children}
    </dialog>
  );
};

// ==========================================
// DYNAMIC ATTRIBUTE INPUT
// ==========================================

const AttributeInput = ({ attribute, value, onChange, disabled = false }) => {
  const options = attribute.categoryOptions || [];

  const type = attribute.attributeType;

  if (type === "Select" || type === "Color") {
    const missing =
      value !== undefined &&
      value !== "" &&
      !options.some((option) => option.value === value);

    return (
      <select
        disabled={disabled}
        value={value ?? ""}
        onChange={(event) =>
          onChange(event.target.value === "" ? undefined : event.target.value)
        }>
        <option value="">Select {attribute.attributeName}</option>

        {missing && (
          <option value={value} disabled>
            {value} (Unavailable)
          </option>
        )}

        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label || option.value}
          </option>
        ))}
      </select>
    );
  }

  if (type === "MultiSelect") {
    const selected = Array.isArray(value) ? value : [];

    const allOptions = [
      ...options,
      ...selected
        .filter((item) => !options.some((option) => option.value === item))
        .map((item) => ({
          value: item,
          label: `${item} (Unavailable)`,
        })),
    ];

    return (
      <div className="ad-prod-option-grid">
        {allOptions.map((option) => (
          <label className="ad-prod-checkbox" key={option.value}>
            <input
              type="checkbox"
              disabled={disabled}
              checked={selected.includes(option.value)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...selected, option.value]
                    : selected.filter((item) => item !== option.value),
                )
              }
            />

            {option.label || option.value}
          </label>
        ))}
      </div>
    );
  }

  if (type === "Boolean") {
    return (
      <select
        disabled={disabled}
        value={value === undefined ? "" : String(value)}
        onChange={(event) =>
          onChange(
            event.target.value === ""
              ? undefined
              : event.target.value === "true",
          )
        }>
        <option value="">Select value</option>
        <option value="true">Yes</option>
        <option value="false">No</option>
      </select>
    );
  }

  if (type === "Number") {
    return (
      <input
        type="number"
        step="any"
        min={attribute.attributeMin ?? undefined}
        max={attribute.attributeMax ?? undefined}
        disabled={disabled}
        value={value ?? ""}
        placeholder={attribute.attributeUnit || ""}
        onChange={(event) =>
          onChange(
            event.target.value === "" ? undefined : Number(event.target.value),
          )
        }
      />
    );
  }

  return (
    <input
      type="text"
      maxLength={500}
      disabled={disabled}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value)}
    />
  );
};

// ==========================================
// INITIAL PRODUCT FORM
// ==========================================

const buildProductForm = (product) => ({
  productName: product.productName || "",
  productShortDescription: product.productShortDescription || "",
  productDescription: product.productDescription || "",
  productBrand: getId(product.productBrand) || "",
  productTags: (product.productTags || []).join(", "),
  productGST: product.productGST ?? 0,
  productHSNCode: product.productHSNCode || "",
  productFeatured: Boolean(product.productFeatured),

  attributes: Object.fromEntries(
    (product.productAttributes || []).map((item) => [
      String(getId(item.attributeId)),
      item.value,
    ]),
  ),

  isReturnable: product.productReturnPolicy?.isReturnable || false,

  returnDays: product.productReturnPolicy?.returnDays ?? 0,

  isReplaceable: product.productReturnPolicy?.isReplaceable || false,

  replacementDays: product.productReturnPolicy?.replacementDays ?? 0,

  metaTitle: product.productSEO?.metaTitle || "",

  metaDescription: product.productSEO?.metaDescription || "",

  metaKeywords: (product.productSEO?.metaKeywords || []).join(", "),
});

// ==========================================
// INITIAL VARIANT FORM
// ==========================================

const buildVariantForm = (variant = null) => ({
  variantName: variant?.variantName || "",
  variantSKU: variant?.variantSKU || "",
  variantBarcode: variant?.variantBarcode || "",

  variantMRP: toRupees(variant?.variantMRP),

  variantSellingPrice: toRupees(variant?.variantSellingPrice),

  variantCostPrice: "",

  variantLowStockThreshold: variant?.variantLowStockThreshold ?? 5,

  variantSortOrder: variant?.variantSortOrder ?? "",

  weightInGrams: variant?.variantShipping?.weightInGrams ?? 0,

  lengthInCM: variant?.variantShipping?.lengthInCM ?? 0,

  widthInCM: variant?.variantShipping?.widthInCM ?? 0,

  heightInCM: variant?.variantShipping?.heightInCM ?? 0,

  openingStock: 0,

  variantStatus: "Draft",

  attributes: Object.fromEntries(
    (variant?.variantAttributes || []).map((item) => [
      String(getId(item.attributeId)),
      item.value,
    ]),
  ),
});

// ==========================================
// VALIDATE DYNAMIC ATTRIBUTES
// ==========================================

const buildAttributes = (
  attributes,
  values,
  requireAll = false,
  requireMapped = false,
) => {
  const result = [];

  for (const attribute of attributes) {
    const attributeId = String(attribute.attributeId);

    let value = values[attributeId];

    if (typeof value === "string") {
      value = value.trim();
    }

    const missing =
      value === undefined ||
      value === null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0);

    if (missing) {
      if (requireAll || (requireMapped && attribute.isRequired)) {
        throw new Error(`${attribute.attributeName} is required`);
      }

      continue;
    }

    if (["Select", "Color", "MultiSelect"].includes(attribute.attributeType)) {
      const allowed = new Set(
        (attribute.categoryOptions || []).map((option) => option.value),
      );

      const selected = Array.isArray(value) ? value : [value];

      if (selected.some((item) => !allowed.has(item))) {
        throw new Error(
          `${attribute.attributeName} contains an unavailable option`,
        );
      }
    }

    if (attribute.attributeType === "Number") {
      if (
        !Number.isFinite(value) ||
        (attribute.attributeMin != null && value < attribute.attributeMin) ||
        (attribute.attributeMax != null && value > attribute.attributeMax)
      ) {
        throw new Error(`Invalid ${attribute.attributeName}`);
      }
    }

    result.push({
      attributeId,
      value,
    });
  }

  return result;
};

// ==========================================
// FETCH ALL ACTIVE BRANDS
// ==========================================

const fetchBrands = async () => {
  let page = 1;
  const brands = [];

  while (true) {
    const response = await adminApi.get("/brands", {
      params: {
        status: "Active",
        sort: "name",
        limit: 100,
        page,
      },
    });

    brands.push(...(response.data.data || []));

    if (!response.data.pagination?.hasNextPage) {
      break;
    }

    page += 1;
  }

  return brands;
};

// ==========================================
// MAIN COMPONENT
// ==========================================

const OptionAdder = ({ attribute, busy, onAdd }) => {
  const [choice, setChoice] = useState("");
  const [label, setLabel] = useState("");
  const [color, setColor] = useState("#000000");
  return (
    <details className="ad-prod-advanced">
      <summary>Add option</summary>
      {!!attribute.otherGlobalOptions?.length && (
        <>
          <select
            aria-label="Existing global option"
            value={choice}
            onChange={(e) => setChoice(e.target.value)}>
            <option value="">Choose existing option</option>
            {attribute.otherGlobalOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy || !choice}
            className="ad-prod-secondary"
            onClick={() => onAdd(attribute, { value: choice })}>
            Allow option
          </button>
        </>
      )}
      <input
        aria-label="New option label"
        placeholder="New option label"
        maxLength={100}
        value={label}
        onChange={(e) => setLabel(e.target.value)}
      />
      {attribute.attributeType === "Color" && (
        <input
          aria-label="Option colour"
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
        />
      )}
      <button
        type="button"
        disabled={busy || !label.trim()}
        className="ad-prod-secondary"
        onClick={() =>
          onAdd(attribute, { label: label.trim(), colorCode: color })
        }>
        Create and allow
      </button>
      <small>Changes are saved to the catalogue immediately.</small>
    </details>
  );
};

const EditProduct = () => {
  const { id: productId } = useParams();

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const lock = useRef(false);
  const generation = useRef(0);

  const [product, setProduct] = useState(null);
  const [form, setForm] = useState(null);

  const [brands, setBrands] = useState([]);
  const [brandsReady, setBrandsReady] = useState(false);
  const [attributes, setAttributes] = useState([]);

  const [categoryName, setCategoryName] = useState("");

  const [masterReady, setMasterReady] = useState(false);
  const [masterError, setMasterError] = useState("");

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [activeTab, setActiveTab] = useState("general");

  const [modal, setModal] = useState(null);
  const [modalError, setModalError] = useState("");

  const [variantForm, setVariantForm] = useState(buildVariantForm());

  const [nextStatus, setNextStatus] = useState("");

  // ========================================
  // LOAD PRODUCT
  // ========================================

  useEffect(() => {
    const request = ++generation.current;

    setLoading(true);
    setProduct(null);
    setForm(null);
    setError("");
    setSuccess("");
    setMasterError("");
    setMasterReady(false);
    setAttributes([]);
    setBrands([]);
    setBrandsReady(false);
    setDirty(false);
    setModal(null);
    setActiveTab("general");

    const load = async () => {
      try {
        const response = await getProductByIdAPI(productId);

        if (generation.current !== request) return;

        const data = response.data;

        setProduct(data);
        setForm(buildProductForm(data));

        const categoryId = getId(data.productCategory);

        const results = await Promise.allSettled([
          adminApi.get(
            `/categories/${encodeURIComponent(categoryId)}/product-form`,
          ),
          fetchBrands(),
        ]);

        if (generation.current !== request) return;

        const [categoryResult, brandResult] = results;

        if (categoryResult.status === "fulfilled") {
          const categoryData = categoryResult.value.data.data;

          setCategoryName(categoryData.categoryName || categoryId);

          setAttributes(categoryData.attributes || []);
          setMasterReady(true);
        } else {
          setMasterError(
            "Category configuration could not be loaded. Attribute changes and new variants are disabled.",
          );
        }

        if (brandResult.status === "fulfilled") {
          setBrands(brandResult.value);
          setBrandsReady(true);
        } else {
          setMasterError((previous) =>
            [previous, "Brand options could not be loaded."]
              .filter(Boolean)
              .join(" "),
          );
        }
      } catch (err) {
        if (generation.current === request) {
          setError(errorMessage(err));
        }
      } finally {
        if (generation.current === request) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      generation.current += 1;
    };
  }, [productId]);

  // ========================================
  // UNSAVED CHANGES WARNING
  // ========================================

  useEffect(() => {
    if (!dirty && !busy) return;

    const handler = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handler);

    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, busy]);

  const goBack = () => {
    if (busy) return;

    if (dirty && !window.confirm("Discard unsaved product changes?")) {
      return;
    }

    navigate(`/admin/products/${productId}`);
  };

  // ========================================
  // DERIVED DATA
  // ========================================

  const dimensionIds = (product?.productVariantAttributes || []).map((item) =>
    String(getId(item)),
  );

  const commonAttributes = attributes.filter(
    (attribute) => !dimensionIds.includes(String(attribute.attributeId)),
  );

  const variantAttributes = dimensionIds
    .map((id) =>
      attributes.find((attribute) => String(attribute.attributeId) === id),
    )
    .filter(Boolean);

  const canAddVariant =
    masterReady &&
    product?.productType === "Variable" &&
    product?.productStatus !== "Archived" &&
    dimensionIds.length > 0 &&
    variantAttributes.length === dimensionIds.length &&
    (product?.variants || []).length < 200;

  // ========================================
  // UPDATE FORM
  // ========================================

  const updateForm = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));

    setDirty(true);
    setSuccess("");
  };

  const updateAttribute = (attributeId, value) => {
    setForm((previous) => ({
      ...previous,
      attributes: {
        ...previous.attributes,
        [attributeId]: value,
      },
    }));

    setDirty(true);
    setSuccess("");
  };

  const updateVariantForm = (key, value) => {
    setVariantForm((previous) => ({
      ...previous,
      [key]: value,
    }));

    setModalError("");
  };

  // ========================================
  // REFRESH PRODUCT AFTER MUTATION
  // ========================================

  const refreshProduct = async (request, resetForm = false) => {
    const response = await getProductByIdAPI(productId);

    if (generation.current !== request) return;

    setProduct(response.data);

    if (resetForm) {
      setForm(buildProductForm(response.data));
      setDirty(false);
    }
  };

  // ========================================
  // COMMON MUTATION HANDLER
  // ========================================

  const runMutation = async (
    callback,
    message,
    { resetForm = false, fromModal = false } = {},
  ) => {
    if (lock.current || product?.productStatus === "Archived") {
      return;
    }

    lock.current = true;

    const request = generation.current;

    setBusy(true);
    setError("");
    setModalError("");
    setSuccess("");

    try {
      await callback();

      if (generation.current !== request) return;

      dispatch(clearSelectedProduct());

      if (fromModal) {
        setModal(null);
      }

      if (resetForm) {
        setDirty(false);
      }

      setSuccess(message);

      try {
        await refreshProduct(request, resetForm);
      } catch (refreshError) {
        if (generation.current === request) {
          setError(
            "Changes were saved, but refreshing failed. Reopen this page before making further changes.",
          );

          // Prevent further edits using stale data.
          setProduct(null);
        }
      }
    } catch (err) {
      if (generation.current !== request) return;

      if (fromModal) {
        setModalError(errorMessage(err));
      } else {
        setError(errorMessage(err));
      }
    } finally {
      lock.current = false;

      setBusy(false);
    }
  };

  // ========================================
  // SAVE PRODUCT INFORMATION
  // ========================================

  const handleSaveProduct = async (event) => {
    event.preventDefault();

    if (busy || !dirty) return;

    try {
      const name = form.productName.trim();

      if (name.length < 3 || name.length > 200) {
        throw new Error("Product name must contain 3–200 characters");
      }

      const gst = numberValue(form.productGST, "GST");

      if (gst > 100) {
        throw new Error("GST cannot exceed 100%");
      }

      const hsn = form.productHSNCode.trim();

      if (hsn && !/^(\d{4}|\d{6}|\d{8})$/.test(hsn)) {
        throw new Error("HSN code must contain 4, 6 or 8 digits");
      }

      const payload = {
        productName: name,

        productShortDescription: form.productShortDescription.trim(),

        productDescription: form.productDescription.trim(),

        productTags: splitTags(form.productTags),

        productGST: gst,

        productHSNCode: hsn,

        productFeatured: form.productFeatured,

        productReturnPolicy: {
          isReturnable: form.isReturnable,

          returnDays: form.isReturnable
            ? integerValue(form.returnDays, "Return days", 1, 365)
            : 0,

          isReplaceable: form.isReplaceable,

          replacementDays: form.isReplaceable
            ? integerValue(form.replacementDays, "Replacement days", 1, 365)
            : 0,
        },

        productSEO: {
          metaTitle: form.metaTitle.trim(),

          metaDescription: form.metaDescription.trim(),

          metaKeywords: splitTags(form.metaKeywords),
        },
      };

      // Only validate brand when changed.
      if (form.productBrand !== (getId(product.productBrand) || "")) {
        payload.productBrand = form.productBrand || null;
      }

      const originalAttributes = buildProductForm(product).attributes;

      const attributesChanged =
        JSON.stringify(form.attributes) !== JSON.stringify(originalAttributes);

      // Avoid resubmitting unchanged attributes.
      if (attributesChanged) {
        if (!masterReady) {
          throw new Error("Category configuration is unavailable");
        }

        const updatedAttributes = buildAttributes(
          commonAttributes,
          form.attributes,
          false,
          product.productStatus === "Active",
        );

        const knownIds = new Set(
          commonAttributes.map((attribute) => String(attribute.attributeId)),
        );

        // Preserve stored attributes not returned by
        // the active category configuration.
        const unavailableAttributes = (product.productAttributes || [])
          .filter((item) => !knownIds.has(String(getId(item.attributeId))))
          .map((item) => ({
            attributeId: getId(item.attributeId),
            value: item.value,
          }));

        payload.productAttributes = [
          ...updatedAttributes,
          ...unavailableAttributes,
        ];
      }

      await runMutation(
        () => editProductAPI(productId, payload),
        "Product information updated successfully",
        { resetForm: true },
      );
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  // ========================================
  // OPEN VARIANT MODALS
  // ========================================

  const addOption = async (attribute, input) => {
    if (lock.current || !masterReady || product?.productStatus === "Archived")
      return;
    lock.current = true;
    const request = generation.current;
    const categoryId = getId(product.productCategory);
    setBusy(true);
    setError("");
    setModalError("");
    const reload = async () => {
      const response = await adminApi.get(
        `/categories/${categoryId}/product-form`,
      );
      if (generation.current === request)
        setAttributes(response.data.data.attributes || []);
    };
    try {
      let value = input.value || input.label.trim().toLowerCase();
      const existing = [
        ...(attribute.categoryOptions || []),
        ...(attribute.otherGlobalOptions || []),
      ].find((o) => o.value === value);
      if (!existing && !input.value) {
        await adminApi.post(`/attributes/${attribute.attributeId}/options`, {
          options: [
            {
              label: input.label.trim(),
              value,
              ...(attribute.attributeType === "Color"
                ? { colorCode: input.colorCode }
                : {}),
            },
          ],
        });
      }
      await adminApi.post(
        `/categories/${categoryId}/attributes/${attribute.attributeId}/options`,
        { options: [value] },
      );
      await reload();
      if (generation.current === request)
        setSuccess("Catalogue option saved. Select it in the attribute field.");
    } catch (err) {
      if (generation.current === request) {
        const message =
          errorMessage(err) +
          ". A newly created global option may already be saved.";
        if (modal) setModalError(message);
        else setError(message);
        try {
          await reload();
        } catch {
          if (generation.current === request) {
            setMasterReady(false);
            setMasterError(
              "Refresh this page before changing attributes or adding variants.",
            );
          }
        }
      }
    } finally {
      lock.current = false;
      if (generation.current === request) setBusy(false);
    }
  };

  const openVariantModal = (variant = null) => {
    setVariantForm(buildVariantForm(variant));
    setModalError("");

    setModal({
      type: variant ? "edit" : "add",
      variant,
    });
  };

  const openStatusModal = (variant) => {
    setNextStatus("");
    setModalError("");

    setModal({
      type: "status",
      variant,
    });
  };

  const openDefaultModal = (variant) => {
    setModalError("");

    setModal({
      type: "default",
      variant,
    });
  };

  const closeModal = () => {
    if (busy || lock.current) return;

    setModal(null);
    setModalError("");
  };

  // ========================================
  // SAVE VARIANT
  // ========================================

  const handleSaveVariant = async (event) => {
    event.preventDefault();

    if (busy || !modal) return;

    try {
      const mrp = toPaise(variantForm.variantMRP, "MRP");

      const sellingPrice = toPaise(
        variantForm.variantSellingPrice,
        "Selling price",
      );

      if (sellingPrice > mrp) {
        throw new Error("Selling price cannot exceed MRP");
      }

      const payload = {
        variantName: variantForm.variantName.trim(),

        variantBarcode: variantForm.variantBarcode.trim() || null,

        variantMRP: mrp,

        variantSellingPrice: sellingPrice,

        variantLowStockThreshold: integerValue(
          variantForm.variantLowStockThreshold,
          "Low stock threshold",
        ),

        variantShipping: {
          weightInGrams: integerValue(variantForm.weightInGrams, "Weight"),

          lengthInCM: numberValue(variantForm.lengthInCM, "Length"),

          widthInCM: numberValue(variantForm.widthInCM, "Width"),

          heightInCM: numberValue(variantForm.heightInCM, "Height"),
        },
      };

      const sku = variantForm.variantSKU.trim().toUpperCase();

      if (sku) {
        payload.variantSKU = sku;
      } else if (modal.type === "edit") {
        throw new Error("Variant SKU is required");
      }

      if (variantForm.variantSortOrder !== "") {
        payload.variantSortOrder = integerValue(
          variantForm.variantSortOrder,
          "Sort order",
        );
      }

      if (modal.type === "add") {
        if (!canAddVariant) {
          throw new Error("New variants cannot be added to this product");
        }

        payload.variantAttributes = buildAttributes(
          variantAttributes,
          variantForm.attributes,
          true,
        );

        const combinationKey = (items) =>
          JSON.stringify(
            items
              .map((item) => [String(getId(item.attributeId)), item.value])
              .sort((a, b) => a[0].localeCompare(b[0])),
          );
        if (
          (product.variants || []).some(
            (v) =>
              combinationKey(v.variantAttributes || []) ===
              combinationKey(payload.variantAttributes),
          )
        ) {
          throw new Error(
            "This variant combination already exists, including archived variants.",
          );
        }
        payload.variantStock = integerValue(
          variantForm.openingStock,
          "Opening stock",
        );

        payload.variantStatus = variantForm.variantStatus;

        await runMutation(
          () => addVariantAPI(productId, payload),
          "New variant added successfully",
          { fromModal: true },
        );
      } else {
        await runMutation(
          () => editVariantAPI(productId, modal.variant._id, payload),
          "Variant updated successfully",
          { fromModal: true },
        );
      }
    } catch (err) {
      setModalError(errorMessage(err));
    }
  };

  // ========================================
  // UPDATE VARIANT STATUS
  // ========================================

  const handleVariantStatus = async () => {
    const variant = modal?.variant;

    if (!variant || !nextStatus || busy) return;

    const allowed = VARIANT_TRANSITIONS[variant.variantStatus] || [];

    if (!allowed.includes(nextStatus)) {
      setModalError("Invalid status transition");
      return;
    }

    if (
      nextStatus === "Archived" &&
      (variant.variantStock > 0 ||
        variant.variantReservedStock > 0 ||
        variant.isDefaultVariant)
    ) {
      setModalError(
        "A variant must have zero stock, zero reservations and must not be the default before archiving.",
      );

      return;
    }

    if (
      variant.isDefaultVariant &&
      product.productStatus === "Active" &&
      nextStatus !== "Active"
    ) {
      setModalError("Select another active default variant first.");

      return;
    }

    await runMutation(
      () => updateVariantStatusAPI(productId, variant._id, nextStatus),
      "Variant status updated successfully",
      { fromModal: true },
    );
  };

  // ========================================
  // SET DEFAULT VARIANT
  // ========================================

  const handleSetDefault = async () => {
    const variant = modal?.variant;

    if (!variant || variant.variantStatus !== "Active" || busy) {
      return;
    }

    await runMutation(
      () => setDefaultVariantAPI(productId, variant._id),
      "Default variant updated successfully",
      { fromModal: true },
    );
  };

  // ========================================
  // LOADING AND ERROR STATES
  // ========================================

  if (loading) {
    return (
      <div className="ad-prod-page">
        <div className="ad-prod-empty">
          <LoaderCircle size={34} className="ad-prod-spin" />

          <h3>Loading product configuration...</h3>
        </div>
      </div>
    );
  }

  if (!product || !form) {
    return (
      <div className="ad-prod-page">
        <div className="ad-prod-empty">
          <AlertCircle size={32} />

          <h3>Unable to edit product</h3>

          <p>{error || "Product not found"}</p>

          <button type="button" className="ad-prod-secondary" onClick={goBack}>
            <ArrowLeft size={16} />
            Back to Product
          </button>
        </div>
      </div>
    );
  }

  if (product.productStatus === "Archived") {
    return (
      <div className="ad-prod-page">
        <div className="ad-prod-empty">
          <LockKeyhole size={34} />

          <h3>Archived Product</h3>

          <p>Archived products cannot be edited.</p>

          <button type="button" className="ad-prod-secondary" onClick={goBack}>
            Back to Product
          </button>
        </div>
      </div>
    );
  }

  // ========================================
  // MAIN RENDER
  // ========================================

  return (
    <div className="ad-prod-page ad-prod-edit">
      {/* PAGE HEADER */}

      <div className="ad-prod-header">
        <div className="ad-prod-heading">
          <button
            type="button"
            className="ad-prod-secondary"
            disabled={busy}
            onClick={goBack}>
            <ArrowLeft size={17} />
            Product Details
          </button>

          <h1>Edit Product</h1>

          <p>
            {product.productName} · {product.productCode}
          </p>
        </div>

        <StatusBadge status={product.productStatus} />
      </div>

      {/* MESSAGES */}

      {error && (
        <div className="ad-prod-error" role="alert">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="ad-prod-success" role="status">
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      {masterError && (
        <div className="ad-prod-notice">
          <AlertCircle size={18} />
          {masterError}
        </div>
      )}

      {/* TABS */}

      <div className="ad-prod-tabs">
        {[
          ["general", "General Information", Package],
          ["attributes", "Attributes", Layers],
          ["variants", "Variants", IndianRupee],
          ["settings", "SEO & Policies", Settings],
        ].map(([id, label, Icon]) => (
          <button
            type="button"
            key={id}
            className={`ad-prod-tab ${activeTab === id ? "active" : ""}`}
            onClick={() => setActiveTab(id)}>
            <Icon size={17} />
            {label}
          </button>
        ))}
      </div>

      {/* PRODUCT INFORMATION FORM */}

      <form id="edit-product-form" onSubmit={handleSaveProduct}>
        <fieldset disabled={busy} className="ad-prod-fieldset">
          {/* GENERAL INFORMATION */}

          {activeTab === "general" && (
            <>
              <Section title="Product Information">
                <div className="ad-prod-form-grid">
                  <Field label="Product Name" required full>
                    <input
                      value={form.productName}
                      maxLength={200}
                      onChange={(event) =>
                        updateForm("productName", event.target.value)
                      }
                    />
                  </Field>

                  <Field label="Product Code">
                    <input value={product.productCode} readOnly />
                  </Field>

                  <Field label="Product Slug">
                    <input value={product.productSlug} readOnly />
                  </Field>

                  <Field label="Product Type">
                    <input value={product.productType} readOnly />
                  </Field>

                  <Field label="Category">
                    <input
                      value={categoryName || getId(product.productCategory)}
                      readOnly
                    />
                  </Field>

                  <Field label="Brand">
                    <select
                      disabled={!brandsReady}
                      value={form.productBrand}
                      onChange={(event) =>
                        updateForm("productBrand", event.target.value)
                      }>
                      <option value="">No Brand</option>

                      {form.productBrand &&
                        !brands.some(
                          (brand) => brand._id === form.productBrand,
                        ) && (
                          <option value={form.productBrand}>
                            Current brand ({form.productBrand})
                          </option>
                        )}

                      {brands.map((brand) => (
                        <option key={brand._id} value={brand._id}>
                          {brand.brandName}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Product Tags" full>
                    <input
                      value={form.productTags}
                      placeholder="cotton, casual, summer"
                      onChange={(event) =>
                        updateForm("productTags", event.target.value)
                      }
                    />

                    <small>Separate tags using commas.</small>
                  </Field>

                  <label className="ad-prod-checkbox">
                    <input
                      type="checkbox"
                      checked={form.productFeatured}
                      onChange={(event) =>
                        updateForm("productFeatured", event.target.checked)
                      }
                    />
                    Featured Product
                  </label>
                </div>
              </Section>

              <Section title="Product Descriptions">
                <div className="ad-prod-form-grid">
                  <Field label="Short Description" full>
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={form.productShortDescription}
                      onChange={(event) =>
                        updateForm(
                          "productShortDescription",
                          event.target.value,
                        )
                      }
                    />
                  </Field>

                  <Field label="Full Description" full>
                    <textarea
                      rows={8}
                      maxLength={30000}
                      value={form.productDescription}
                      onChange={(event) =>
                        updateForm("productDescription", event.target.value)
                      }
                    />
                  </Field>
                </div>
              </Section>

              <Section title="Tax Information">
                <div className="ad-prod-form-grid">
                  <Field label="GST (%)" required>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={form.productGST}
                      onChange={(event) =>
                        updateForm("productGST", event.target.value)
                      }
                    />
                  </Field>

                  <Field label="HSN Code">
                    <input
                      maxLength={8}
                      value={form.productHSNCode}
                      onChange={(event) =>
                        updateForm("productHSNCode", event.target.value)
                      }
                    />
                  </Field>
                </div>
              </Section>
            </>
          )}

          {/* COMMON ATTRIBUTES */}

          {activeTab === "attributes" && (
            <>
              <Section
                title="Common Product Attributes"
                description="Attributes are configured according to the product category.">
                <div className="ad-prod-form-grid">
                  {commonAttributes.map((attribute) => (
                    <Field
                      key={attribute.attributeId}
                      label={attribute.attributeName}
                      required={attribute.isRequired}>
                      <AttributeInput
                        attribute={attribute}
                        disabled={!masterReady || busy}
                        value={form.attributes[attribute.attributeId]}
                        onChange={(value) =>
                          updateAttribute(attribute.attributeId, value)
                        }
                      />
                      {masterReady &&
                        ["Select", "Color", "MultiSelect"].includes(
                          attribute.attributeType,
                        ) && (
                          <OptionAdder
                            attribute={attribute}
                            busy={busy}
                            onAdd={addOption}
                          />
                        )}
                    </Field>
                  ))}

                  {!commonAttributes.length && (
                    <p>No editable common attributes.</p>
                  )}
                </div>
              </Section>

              <Section
                title="Variant Configuration"
                description="Existing variant dimensions cannot be changed.">
                <div className="ad-prod-tags">
                  {dimensionIds.map((id) => (
                    <span key={id}>
                      <LockKeyhole size={13} />

                      {attributes.find(
                        (attribute) => String(attribute.attributeId) === id,
                      )?.attributeName || id}
                    </span>
                  ))}

                  {!dimensionIds.length && (
                    <p>Simple product — no variant dimensions.</p>
                  )}
                </div>
              </Section>
            </>
          )}

          {/* SEO AND RETURN POLICY */}

          {activeTab === "settings" && (
            <>
              <Section title="Return & Replacement Policy">
                <div className="ad-prod-form-grid">
                  <label className="ad-prod-checkbox">
                    <input
                      type="checkbox"
                      checked={form.isReturnable}
                      onChange={(event) =>
                        updateForm("isReturnable", event.target.checked)
                      }
                    />
                    Allow Returns
                  </label>

                  <Field label="Return Period (Days)">
                    <input
                      type="number"
                      min={1}
                      max={365}
                      disabled={!form.isReturnable}
                      value={form.isReturnable ? form.returnDays : 0}
                      onChange={(event) =>
                        updateForm("returnDays", event.target.value)
                      }
                    />
                  </Field>

                  <label className="ad-prod-checkbox">
                    <input
                      type="checkbox"
                      checked={form.isReplaceable}
                      onChange={(event) =>
                        updateForm("isReplaceable", event.target.checked)
                      }
                    />
                    Allow Replacement
                  </label>

                  <Field label="Replacement Period (Days)">
                    <input
                      type="number"
                      min={1}
                      max={365}
                      disabled={!form.isReplaceable}
                      value={form.isReplaceable ? form.replacementDays : 0}
                      onChange={(event) =>
                        updateForm("replacementDays", event.target.value)
                      }
                    />
                  </Field>
                </div>
              </Section>

              <Section title="SEO Configuration">
                <div className="ad-prod-form-grid">
                  <Field label="Meta Title" full>
                    <input
                      maxLength={160}
                      value={form.metaTitle}
                      onChange={(event) =>
                        updateForm("metaTitle", event.target.value)
                      }
                    />
                  </Field>

                  <Field label="Meta Description" full>
                    <textarea
                      rows={4}
                      maxLength={320}
                      value={form.metaDescription}
                      onChange={(event) =>
                        updateForm("metaDescription", event.target.value)
                      }
                    />
                  </Field>

                  <Field label="Meta Keywords" full>
                    <input
                      value={form.metaKeywords}
                      onChange={(event) =>
                        updateForm("metaKeywords", event.target.value)
                      }
                    />

                    <small>Separate keywords using commas.</small>
                  </Field>
                </div>
              </Section>
            </>
          )}
        </fieldset>
      </form>

      {/* ==================================
          VARIANT MANAGEMENT
      ================================== */}

      {activeTab === "variants" && (
        <Section
          title="Manage Variants"
          description="Each variant maintains its own SKU, pricing, status and inventory."
          action={
            canAddVariant && (
              <button
                type="button"
                className="ad-prod-primary"
                disabled={busy}
                onClick={() => openVariantModal()}>
                <Plus size={17} />
                Add Variant
              </button>
            )
          }>
          <div className="ad-prod-table-wrap">
            <table className="ad-prod-table">
              <thead>
                <tr>
                  <th>Variant</th>
                  <th>SKU</th>
                  <th>MRP</th>
                  <th>Selling Price</th>
                  <th>Available</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {(product.variants || []).map((variant) => {
                  const archived = variant.variantStatus === "Archived";

                  return (
                    <tr key={variant._id}>
                      <td>
                        <div className="ad-prod-cell-stack">
                          <strong>
                            {variant.variantName || variant.variantSKU}
                          </strong>

                          {(variant.variantAttributes || []).map((item) => {
                            const attribute = attributes.find(
                              (entry) =>
                                String(entry.attributeId) ===
                                String(getId(item.attributeId)),
                            );

                            return (
                              <span key={String(getId(item.attributeId))}>
                                {attribute?.attributeName ||
                                  getId(item.attributeId)}
                                : {String(item.value)}
                              </span>
                            );
                          })}

                          {variant.isDefaultVariant && (
                            <span className="ad-prod-featured">
                              <Star size={13} />
                              Default
                            </span>
                          )}
                        </div>
                      </td>

                      <td>{variant.variantSKU}</td>

                      <td>{formatMoney(variant.variantMRP)}</td>

                      <td>{formatMoney(variant.variantSellingPrice)}</td>

                      <td>{variant.variantAvailableStock ?? 0}</td>

                      <td>
                        <StatusBadge status={variant.variantStatus} />
                      </td>

                      <td>
                        {!archived ? (
                          <div className="ad-prod-actions">
                            <button
                              type="button"
                              className="ad-prod-secondary"
                              disabled={busy}
                              onClick={() => openVariantModal(variant)}>
                              <Pencil size={14} />
                              Edit
                            </button>

                            <button
                              type="button"
                              className="ad-prod-secondary"
                              disabled={busy}
                              onClick={() => openStatusModal(variant)}>
                              Status
                            </button>

                            {!variant.isDefaultVariant &&
                              variant.variantStatus === "Active" && (
                                <button
                                  type="button"
                                  className="ad-prod-secondary"
                                  disabled={busy}
                                  onClick={() => openDefaultModal(variant)}>
                                  <Star size={14} />
                                  Set Default
                                </button>
                              )}
                          </div>
                        ) : (
                          <span>Read-only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {!product.variants?.length && (
                  <tr>
                    <td colSpan={7}>No variants found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {/* PRODUCT SAVE FOOTER */}

      <div className="ad-prod-form-footer">
        <span>
          {dirty
            ? "You have unsaved product changes."
            : "All product information is saved."}
        </span>

        <div className="ad-prod-actions">
          <button
            type="button"
            className="ad-prod-secondary"
            disabled={busy}
            onClick={goBack}>
            Cancel
          </button>

          <button
            type="submit"
            form="edit-product-form"
            className="ad-prod-primary"
            disabled={busy || !dirty}>
            {busy ? (
              <LoaderCircle size={17} className="ad-prod-spin" />
            ) : (
              <Save size={17} />
            )}
            Save Product Changes
          </button>
        </div>
      </div>

      {/* ==================================
          ADD / EDIT VARIANT MODAL
      ================================== */}

      {modal && ["add", "edit"].includes(modal.type) && (
        <Modal
          title={modal.type === "add" ? "Add New Variant" : "Edit Variant"}
          busy={busy}
          onClose={closeModal}>
          <form onSubmit={handleSaveVariant}>
            <div className="ad-prod-modal-body">
              <fieldset className="ad-prod-fieldset" disabled={busy}>
                <div className="ad-prod-form-grid">
                  {modal.type === "add" &&
                    variantAttributes.map((attribute) => (
                      <Field
                        key={attribute.attributeId}
                        label={attribute.attributeName}
                        required>
                        <AttributeInput
                          attribute={attribute}
                          value={variantForm.attributes[attribute.attributeId]}
                          onChange={(value) =>
                            setVariantForm((previous) => ({
                              ...previous,
                              attributes: {
                                ...previous.attributes,
                                [attribute.attributeId]: value,
                              },
                            }))
                          }
                        />
                        {masterReady &&
                          ["Select", "Color"].includes(
                            attribute.attributeType,
                          ) && (
                            <OptionAdder
                              attribute={attribute}
                              busy={busy}
                              onAdd={addOption}
                            />
                          )}
                      </Field>
                    ))}

                  {modal.type === "edit" && (
                    <div className="ad-prod-notice ad-prod-field-full">
                      <LockKeyhole size={17} />
                      Existing variant combinations are read-only.
                      {(modal.variant.variantAttributes || []).map((item) => {
                        const attribute = attributes.find(
                          (a) =>
                            String(a.attributeId) ===
                            String(getId(item.attributeId)),
                        );
                        return (
                          <span key={String(getId(item.attributeId))}>
                            {attribute?.attributeName ||
                              getId(item.attributeId)}
                            :{" "}
                            {attribute?.categoryOptions?.find(
                              (o) => o.value === item.value,
                            )?.label || String(item.value)}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <Field label="Variant Name" full>
                    <input
                      maxLength={200}
                      value={variantForm.variantName}
                      onChange={(event) =>
                        updateVariantForm("variantName", event.target.value)
                      }
                    />
                  </Field>

                  <Field
                    label="SKU"
                    hint={
                      modal.type === "add"
                        ? "Leave blank to generate automatically."
                        : undefined
                    }>
                    <input
                      maxLength={100}
                      value={variantForm.variantSKU}
                      onChange={(event) =>
                        updateVariantForm("variantSKU", event.target.value)
                      }
                    />
                  </Field>

                  <Field label="Barcode">
                    <input
                      maxLength={100}
                      value={variantForm.variantBarcode}
                      onChange={(event) =>
                        updateVariantForm("variantBarcode", event.target.value)
                      }
                    />
                  </Field>

                  <Field label="MRP (₹)" required>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={variantForm.variantMRP}
                      onChange={(event) =>
                        updateVariantForm("variantMRP", event.target.value)
                      }
                    />
                  </Field>

                  <Field label="Selling Price (₹)" required>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={variantForm.variantSellingPrice}
                      onChange={(event) =>
                        updateVariantForm(
                          "variantSellingPrice",
                          event.target.value,
                        )
                      }
                    />
                  </Field>

                  <Field label="Low Stock Threshold">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={variantForm.variantLowStockThreshold}
                      onChange={(event) =>
                        updateVariantForm(
                          "variantLowStockThreshold",
                          event.target.value,
                        )
                      }
                    />
                  </Field>

                  <Field label="Sort Order">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={variantForm.variantSortOrder}
                      onChange={(event) =>
                        updateVariantForm(
                          "variantSortOrder",
                          event.target.value,
                        )
                      }
                    />
                  </Field>

                  {modal.type === "add" && (
                    <>
                      <Field label="Opening Stock">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={variantForm.openingStock}
                          onChange={(event) =>
                            updateVariantForm(
                              "openingStock",
                              event.target.value,
                            )
                          }
                        />
                      </Field>

                      <Field label="Initial Status">
                        <select
                          value={variantForm.variantStatus}
                          onChange={(event) =>
                            updateVariantForm(
                              "variantStatus",
                              event.target.value,
                            )
                          }>
                          <option value="Draft">Draft</option>
                          <option value="Active">Active</option>
                          <option value="Inactive">Inactive</option>
                        </select>
                      </Field>
                    </>
                  )}

                  {modal.type === "edit" && (
                    <div className="ad-prod-notice ad-prod-field-full">
                      Stock adjustments must be made through Inventory
                      Management.
                    </div>
                  )}
                </div>

                <h3>Shipping Information</h3>

                <div className="ad-prod-form-grid">
                  {[
                    ["weightInGrams", "Weight (grams)", "1"],
                    ["lengthInCM", "Length (cm)", "any"],
                    ["widthInCM", "Width (cm)", "any"],
                    ["heightInCM", "Height (cm)", "any"],
                  ].map(([key, label, step]) => (
                    <Field key={key} label={label}>
                      <input
                        type="number"
                        min={0}
                        step={step}
                        value={variantForm[key]}
                        onChange={(event) =>
                          updateVariantForm(key, event.target.value)
                        }
                      />
                    </Field>
                  ))}
                </div>
              </fieldset>

              {modalError && (
                <div className="ad-prod-error" role="alert">
                  <AlertCircle size={17} />
                  {modalError}
                </div>
              )}
            </div>

            <div className="ad-prod-modal-footer">
              <button
                type="button"
                className="ad-prod-secondary"
                disabled={busy}
                onClick={closeModal}>
                Cancel
              </button>

              <button type="submit" className="ad-prod-primary" disabled={busy}>
                {busy ? (
                  <LoaderCircle size={17} className="ad-prod-spin" />
                ) : (
                  <Save size={17} />
                )}

                {modal.type === "add" ? "Create Variant" : "Save Variant"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ==================================
          VARIANT STATUS MODAL
      ================================== */}

      {modal?.type === "status" && (
        <Modal title="Change Variant Status" busy={busy} onClose={closeModal}>
          <div className="ad-prod-modal-body">
            <h3>{modal.variant.variantName || modal.variant.variantSKU}</h3>

            <StatusBadge status={modal.variant.variantStatus} />

            <Field label="New Status" required>
              <select
                disabled={busy}
                value={nextStatus}
                onChange={(event) => {
                  setNextStatus(event.target.value);
                  setModalError("");
                }}>
                <option value="">Select status</option>

                {(VARIANT_TRANSITIONS[modal.variant.variantStatus] || []).map(
                  (status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ),
                )}
              </select>
            </Field>

            {nextStatus === "Archived" && (
              <div className="ad-prod-error">
                <AlertCircle size={18} />
                Archiving is permanent. The variant becomes read-only.
              </div>
            )}

            {modalError && (
              <div className="ad-prod-error" role="alert">
                {modalError}
              </div>
            )}
          </div>

          <div className="ad-prod-modal-footer">
            <button
              type="button"
              className="ad-prod-secondary"
              disabled={busy}
              onClick={closeModal}>
              Cancel
            </button>

            <button
              type="button"
              className={
                nextStatus === "Archived" ? "ad-prod-danger" : "ad-prod-primary"
              }
              disabled={busy || !nextStatus}
              onClick={handleVariantStatus}>
              {busy ? "Updating..." : "Confirm Status"}
            </button>
          </div>
        </Modal>
      )}

      {/* ==================================
          DEFAULT VARIANT MODAL
      ================================== */}

      {modal?.type === "default" && (
        <Modal title="Set Default Variant" busy={busy} onClose={closeModal}>
          <div className="ad-prod-modal-body">
            <p>
              Set{" "}
              <strong>
                {modal.variant.variantName || modal.variant.variantSKU}
              </strong>{" "}
              as the default variant?
            </p>

            <div className="ad-prod-notice">
              <Star size={18} />
              The existing default variant will be replaced by this variant.
            </div>

            {modalError && (
              <div className="ad-prod-error" role="alert">
                {modalError}
              </div>
            )}
          </div>

          <div className="ad-prod-modal-footer">
            <button
              type="button"
              className="ad-prod-secondary"
              disabled={busy}
              onClick={closeModal}>
              Cancel
            </button>

            <button
              type="button"
              className="ad-prod-primary"
              disabled={busy}
              onClick={handleSetDefault}>
              {busy ? "Updating..." : "Set Default"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default EditProduct;
