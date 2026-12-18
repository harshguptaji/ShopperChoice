
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Upload,
  Package,
  Layers,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import {
  createProduct,
  clearCreatedProduct,
} from "../../../features/admin/products/adminProductSlice";

import adminApi from "../../../features/admin/auth/adminAuthAPI";

import "../../styling/Products.css";

// ==========================================
// INITIAL PRODUCT DATA
// ==========================================

const INITIAL_PRODUCT = {
  productName: "",
  productCode: "",
  productSlug: "",
  productShortDescription: "",
  productDescription: "",
  productCategory: "",
  productBrand: "",
  productType: "Simple",
  productGST: "0",
  productHSNCode: "",
  productFeatured: false,
  productTags: "",
};

const INITIAL_SEO = {
  metaTitle: "",
  metaDescription: "",
  metaKeywords: "",
};

const INITIAL_POLICY = {
  isReturnable: false,
  returnDays: "0",
  isReplaceable: false,
  replacementDays: "0",
};

const INITIAL_SHIPPING = {
  weightInGrams: "0",
  lengthInCM: "0",
  widthInCM: "0",
  heightInCM: "0",
};

const INITIAL_MLM = {
  isEligible: false,
  businessVolume: "0",
  pointValue: "0",
};

// ==========================================
// HELPERS
// ==========================================

const createVariant = (attributes = [], name = "") => ({
  key: crypto.randomUUID(),
  variantName: name,
  variantSKU: "",
  variantBarcode: "",
  variantAttributes: attributes,
  variantMRP: "",
  variantSellingPrice: "",
  variantCostPrice: "",
  variantStock: "0",
  variantLowStockThreshold: "5",
  variantShipping: { ...INITIAL_SHIPPING },
  variantStatus: "Active",
  images: [],
});

const toPaise = (value, label, allowZero = false) => {
  const text = String(value).trim();

  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
    throw new Error(`Enter a valid ${label}`);
  }

  const [whole, decimal = ""] = text.split(".");

  const amount =
    Number(whole) * 100 +
    Number(decimal.padEnd(2, "0"));

  if (
    !Number.isSafeInteger(amount) ||
    amount < (allowZero ? 0 : 1)
  ) {
    throw new Error(`Invalid ${label}`);
  }

  return amount;
};

const toNumber = (
  value,
  label,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  integer = false,
) => {
  if (String(value).trim() === "") {
    throw new Error(`${label} is required`);
  }

  const result = Number(value);

  if (
    !Number.isFinite(result) ||
    result < min ||
    result > max ||
    (integer && !Number.isSafeInteger(result))
  ) {
    throw new Error(`Invalid ${label}`);
  }

  return result;
};

const splitValues = (value) => {
  const unique = new Map();

  value.split(",").forEach((item) => {
    const text = item.trim();

    if (text) {
      unique.set(text.toLowerCase(), text);
    }
  });

  return [...unique.values()];
};

const combinationKey = (attributes) =>
  JSON.stringify(
    attributes
      .map((item) => [item.attributeId, item.value])
      .sort((a, b) => a[0].localeCompare(b[0])),
  );

const isOptionAttribute = (attribute) =>
  ["Select", "MultiSelect", "Color"].includes(
    attribute.attributeType,
  );

const getErrorMessage = (error) =>
  error.response?.data?.message ||
  error.message ||
  "Something went wrong";

// ==========================================
// LOAD ALL MASTER RECORDS
// ==========================================

const loadMasterRecords = async (endpoint) => {
  const records = [];

  let page = 1;
  let totalPages = 1;

  do {
    const response = await adminApi.get(endpoint, {
      params: {
        page,
        limit: 100,
        status: "Active",
        sort: "name",
      },
    });

    records.push(...(response.data.data || []));

    totalPages =
      response.data.pagination?.totalPages || 1;

    page += 1;
  } while (page <= totalPages);

  return records;
};

// ==========================================
// REUSABLE FORM FIELD
// ==========================================

const Field = ({ label, children, hint }) => (
  <div className="ad-prod-field">
    <label>{label}</label>
    {children}
    {hint && <small>{hint}</small>}
  </div>
);

// ==========================================
// REUSABLE SECTION
// ==========================================

const Section = ({ title, description, children }) => (
  <section className="ad-prod-form-section">
    <div className="ad-prod-section-heading">
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>

    <div className="ad-prod-section-body">
      {children}
    </div>
  </section>
);

// ==========================================
// IMAGE PREVIEW
// ==========================================

const ImagePreview = ({ file, onRemove }) => {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);

    setUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <div className="ad-prod-image-preview">
      {url && <img src={url} alt={file.name} />}

      <button
        type="button"
        aria-label={`Remove ${file.name}`}
        onClick={onRemove}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
};

// ==========================================
// IMAGE PICKER
// ==========================================

const ImagePicker = ({ images, onChange }) => {
  const [error, setError] = useState("");

  const handleFiles = (event) => {
    setError("");

    const files = Array.from(event.target.files || []);

    event.target.value = "";

    if (images.length + files.length > 10) {
      setError("Maximum 10 images per group");
      return;
    }

    for (const file of files) {
      if (
        ![
          "image/jpeg",
          "image/png",
          "image/webp",
          "image/avif",
        ].includes(file.type)
      ) {
        setError("Only JPEG, PNG, WebP and AVIF allowed");
        return;
      }

      if (file.size > 8 * 1024 * 1024) {
        setError("Each image must be below 8 MB");
        return;
      }
    }

    onChange([...images, ...files]);
  };

  return (
    <div className="ad-prod-image-picker">
      <div className="ad-prod-image-grid">
        {images.map((file, index) => (
          <ImagePreview
            key={`${file.name}-${file.lastModified}-${index}`}
            file={file}
            onRemove={() =>
              onChange(
                images.filter((_, i) => i !== index),
              )
            }
          />
        ))}

        {images.length < 10 && (
          <label className="ad-prod-upload-box">
            <Upload size={23} />
            <strong>Upload Images</strong>
            <small>{images.length}/10 images</small>

            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleFiles}
            />
          </label>
        )}
      </div>

      {error && (
        <p className="ad-prod-inline-error">
          {error}
        </p>
      )}
    </div>
  );
};

// ==========================================
// DYNAMIC ATTRIBUTE INPUT
// ==========================================

const AttributeInput = ({
  attribute,
  value,
  onChange,
}) => {
  const options = attribute.categoryOptions || [];

  if (attribute.attributeType === "MultiSelect") {
    return (
      <div className="ad-prod-option-list">
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="checkbox"
              checked={(value || []).includes(option.value)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...(value || []), option.value]
                    : (value || []).filter(
                        (item) => item !== option.value,
                      ),
                )
              }
            />
            {option.label}
          </label>
        ))}
      </div>
    );
  }

  if (isOptionAttribute(attribute)) {
    return (
      <select
        value={value ?? ""}
        onChange={(event) =>
          onChange(event.target.value)
        }
      >
        <option value="">Select option</option>

        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    );
  }

  if (attribute.attributeType === "Boolean") {
    return (
      <select
        value={
          value === undefined || value === ""
            ? ""
            : String(value)
        }
        onChange={(event) =>
          onChange(
            event.target.value === ""
              ? ""
              : event.target.value === "true",
          )
        }
      >
        <option value="">Select</option>
        <option value="true">Yes</option>
        <option value="false">No</option>
      </select>
    );
  }

  return (
    <input
      type={
        attribute.attributeType === "Number"
          ? "number"
          : "text"
      }
      step="any"
      min={attribute.attributeMin ?? undefined}
      max={attribute.attributeMax ?? undefined}
      maxLength={500}
      value={value ?? ""}
      onChange={(event) =>
        onChange(
          attribute.attributeType === "Number" &&
            event.target.value !== ""
            ? Number(event.target.value)
            : event.target.value,
        )
      }
    />
  );
};

// ==========================================
// MAIN COMPONENT
// ==========================================

const OptionAdder = ({attribute,busy,onAdd}) => {
  const [choice,setChoice]=useState("");
  const [label,setLabel]=useState("");
  const [color,setColor]=useState("#000000");
  return <details className="ad-prod-advanced"><summary>Add option</summary>
    {!!attribute.otherGlobalOptions?.length && <><select aria-label="Existing global option" value={choice} onChange={e=>setChoice(e.target.value)}><option value="">Choose existing option</option>{attribute.otherGlobalOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select><button type="button" disabled={busy||!choice} className="ad-prod-secondary" onClick={()=>onAdd(attribute,{value:choice})}>Allow option</button></>}
    <input aria-label="New option label" placeholder="New option label" maxLength={100} value={label} onChange={e=>setLabel(e.target.value)}/>
    {attribute.attributeType==="Color" && <input aria-label="Option colour" type="color" value={color} onChange={e=>setColor(e.target.value)}/>}
    <button type="button" disabled={busy||!label.trim()} className="ad-prod-secondary" onClick={()=>onAdd(attribute,{label:label.trim(),colorCode:color})}>Create and allow</button>
    <small>Changes are saved to the catalogue immediately.</small>
  </details>;
};

const CreateProduct = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const submitLock = useRef(false);

  const { isCreating } = useSelector(
    (state) => state.adminProduct,
  );

  const admin = useSelector(
    (state) => state.adminAuth?.admin,
  );

  const canManageCost = (
    admin?.userRole || []
  ).some((role) =>
    ["Admin", "SubAdmin", "Financial"].includes(role),
  );

  // ========================================
  // LOCAL STATE
  // ========================================

  const [product, setProduct] = useState({
    ...INITIAL_PRODUCT,
  });

  const [seo, setSeo] = useState({
    ...INITIAL_SEO,
  });

  const [policy, setPolicy] = useState({
    ...INITIAL_POLICY,
  });

  const [mlm, setMlm] = useState({
    ...INITIAL_MLM,
  });

  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  const [attributes, setAttributes] = useState([]);
  const [attributeValues, setAttributeValues] =
    useState({});

  const [dimensions, setDimensions] = useState([]);
  const [dimensionValues, setDimensionValues] =
    useState({});

  const [variants, setVariants] = useState(() => [
    createVariant([], "Default Variant"),
  ]);

  const [defaultVariantKey, setDefaultVariantKey] =
    useState("");

  const [commonImages, setCommonImages] = useState([]);

  const [attributeImages, setAttributeImages] =
    useState({});

  const [sharedImageChoices, setSharedImageChoices] = useState({});

  const [bulk, setBulk] = useState({
    variantMRP: "",
    variantSellingPrice: "",
    variantStock: "",
    variantCostPrice: "",
  });

  const [isMasterLoading, setIsMasterLoading] =
    useState(true);

  const [isAttributeLoading, setIsAttributeLoading] =
    useState(false);

  const [masterError, setMasterError] = useState("");
  const [attributeError, setAttributeError] =
    useState("");

  const [error, setError] = useState("");
  const [step, setStep] = useState(0);
  const [optionBusy, setOptionBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);

  const [reloadKey, setReloadKey] = useState(0);

  // ========================================
  // FETCH CATEGORIES AND BRANDS
  // ========================================

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setIsMasterLoading(true);
      setMasterError("");

      try {
        const [categoryList, brandList] =
          await Promise.all([
            loadMasterRecords("/categories"),
            loadMasterRecords("/brands"),
          ]);

        if (!cancelled) {
          setCategories(categoryList);
          setBrands(brandList);
        }
      } catch (error) {
        if (!cancelled) {
          setMasterError(getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setIsMasterLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // ========================================
  // FETCH CATEGORY-SPECIFIC ATTRIBUTES
  // ========================================

  useEffect(() => {
    let cancelled = false;

    setAttributes([]);
    setAttributeError("");

    if (!product.productCategory) {
      setIsAttributeLoading(false);
      return;
    }

    const load = async () => {
      setIsAttributeLoading(true);

      try {
        const response = await adminApi.get(
          `/categories/${encodeURIComponent(
            product.productCategory,
          )}/product-form`,
        );

        if (!cancelled) {
          setAttributes(
            response.data.data?.attributes || [],
          );
        }
      } catch (error) {
        if (!cancelled) {
          setAttributeError(getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setIsAttributeLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [product.productCategory, reloadKey]);

  // ========================================
  // PRODUCT FIELD HANDLERS
  // ========================================

  const updateProduct = (key, value) => {
    setProduct((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const resetVariantConfiguration = (type) => {
    setDimensions([]);
    setDimensionValues({});
    setAttributeImages({});
    setSharedImageChoices({});
    setDefaultVariantKey("");

    setVariants(
      type === "Simple"
        ? [createVariant([], "Default Variant")]
        : [],
    );
  };

  const changeCategory = (categoryId) => {
    if (
      product.productCategory &&
      !window.confirm(
        "Changing category will reset attributes and variant configuration. Continue?",
      )
    ) {
      return;
    }

    updateProduct("productCategory", categoryId);
    setAttributes([]);
    setAttributeValues({});
    resetVariantConfiguration(product.productType);
  };

  const changeProductType = (type) => {
    if (type === product.productType) return;

    if (
      !window.confirm(
        "Changing product type will reset variant configuration. Continue?",
      )
    ) {
      return;
    }

    updateProduct("productType", type);
    resetVariantConfiguration(type);
  };

  // ========================================
  // VARIANT DIMENSIONS
  // ========================================

  const toggleDimension = (attributeId) => {
    if (dimensions.includes(attributeId)) {
      setDimensions((previous) =>
        previous.filter((id) => id !== attributeId),
      );
    } else {
      if (dimensions.length >= 5) {
        setError("Maximum 5 variant attributes allowed");
        return;
      }

      setDimensions((previous) => [
        ...previous,
        attributeId,
      ]);
    }
  };

  const toggleDimensionValue = (
    attributeId,
    value,
  ) => {
    setDimensionValues((previous) => {
      const values = previous[attributeId] || [];

      return {
        ...previous,
        [attributeId]: values.includes(value)
          ? values.filter((item) => item !== value)
          : [...values, value],
      };
    });
  };

  // ========================================
  // GENERATE VARIANT COMBINATIONS
  // ========================================

  const generateVariants = () => {
    setError("");

    try {
      if (!dimensions.length) {
        throw new Error(
          "Select at least one variant attribute",
        );
      }

      let combinations = [[]];

      for (const attributeId of dimensions) {
        const values =
          dimensionValues[attributeId] || [];

        if (!values.length) {
          throw new Error(
            "Select values for every variant attribute",
          );
        }

        if (
          combinations.length * values.length > 200
        ) {
          throw new Error(
            "Maximum 200 variant combinations allowed",
          );
        }

        combinations = combinations.flatMap(
          (combination) =>
            values.map((value) => [
              ...combination,
              { attributeId, value },
            ]),
        );
      }

      const existing = new Map(
        variants.map((variant) => [
          combinationKey(variant.variantAttributes),
          variant,
        ]),
      );

      const generated = combinations.map(
        (combination) => {
          const key = combinationKey(combination);

          if (existing.has(key)) {
            return existing.get(key);
          }

          const name = combination
            .map((item) => {
              const attribute = attributes.find(
                (a) =>
                  a.attributeId === item.attributeId,
              );

              const option =
                attribute?.categoryOptions?.find(
                  (o) => o.value === item.value,
                );

              return option?.label ?? String(item.value);
            })
            .join(" / ");

          return createVariant(combination, name);
        },
      );

      setVariants(generated);

      setDefaultVariantKey(
        generated.some(
          (v) => v.key === defaultVariantKey,
        )
          ? defaultVariantKey
          : generated[0].key,
      );
    } catch (error) {
      setError(error.message);
    }
  };

  // ========================================
  // VARIANT FIELD HANDLERS
  // ========================================

  const updateVariant = (key, field, value) => {
    setVariants((previous) =>
      previous.map((variant) =>
        variant.key === key
          ? { ...variant, [field]: value }
          : variant,
      ),
    );
  };

  const removeVariant = (key) => {
    if (variants.length <= 1) {
      setError("At least one variant is required");
      return;
    }

    setVariants((previous) =>
      previous.filter((variant) => variant.key !== key),
    );

    if (defaultVariantKey === key) {
      setDefaultVariantKey("");
    }
  };

  // ========================================
  // BULK PRICING
  // ========================================

  const applyBulk = () => {
    setVariants((previous) =>
      previous.map((variant) => {
        const updated = { ...variant };

        Object.entries(bulk).forEach(
          ([field, value]) => {
            if (
              field === "variantCostPrice" &&
              !canManageCost
            ) {
              return;
            }

            if (value !== "") {
              updated[field] = value;
            }
          },
        );

        return updated;
      }),
    );
  };

  // ========================================
  // SHARED ATTRIBUTE IMAGE GROUPS
  // ========================================

  const allSharedGroups = [];

  if (product.productType === "Variable") {
    for (const attributeId of dimensions) {
      const attribute = attributes.find(
        (item) => item.attributeId === attributeId,
      );

      const values = [
        ...new Set(
          variants.flatMap((variant) =>
            variant.variantAttributes
              .filter(
                (item) =>
                  item.attributeId === attributeId,
              )
              .map((item) => item.value),
          ),
        ),
      ];

      for (const value of values) {
        allSharedGroups.push({
          key: JSON.stringify([attributeId, value]),
          attributeId,
          attributeValue: value,
          label: `${attribute?.attributeName}: ${
            attribute?.categoryOptions?.find(
              (option) => option.value === value,
            )?.label ?? String(value)
          }`,
        });
      }
    }
  }

  const sharedImageAttributes = attributes.filter((attribute) =>
    dimensions.includes(attribute.attributeId) &&
    allSharedGroups.some((group) => group.attributeId === attribute.attributeId),
  );

  const isSharedImageSelected = (attribute) =>
    sharedImageChoices[attribute.attributeId] ??
    (attribute.attributeType === "Color");

  const sharedGroups = allSharedGroups.filter((group) =>
    sharedImageAttributes.some((attribute) =>
      attribute.attributeId === group.attributeId && isSharedImageSelected(attribute),
    ),
  );

  const toggleSharedImageAttribute = (attribute, checked) => {
    const id = attribute.attributeId;
    if (!checked && allSharedGroups.some((group) =>
      group.attributeId === id && (attributeImages[group.key] || []).length > 0,
    )) {
      setError("Remove the images for this attribute before deselecting it.");
      return;
    }
    setError("");
    setSharedImageChoices((previous) => ({ ...previous, [id]: checked }));
  };

  // ========================================
  // BUILD PRODUCT PAYLOAD
  // ========================================

  const buildPayload = (status) => {
    if (product.productName.trim().length < 3) {
      throw new Error(
        "Product name must contain at least 3 characters",
      );
    }

    if (!product.productCategory) {
      throw new Error("Please select a category");
    }

    if (isAttributeLoading || attributeError) {
      throw new Error(
        "Category attributes are not ready",
      );
    }

    if (!variants.length) {
      throw new Error("Generate at least one variant");
    }

    if (
      status === "Active" &&
      commonImages.length === 0
    ) {
      throw new Error(
        "Published products require common images",
      );
    }

    const selectedDimensions =
      product.productType === "Variable"
        ? dimensions
        : [];

    if (
      product.productType === "Variable" &&
      !selectedDimensions.length
    ) {
      throw new Error(
        "Select variant attributes",
      );
    }

    // Prevent submitting outdated combinations.

    for (const variant of variants) {
      const ids = variant.variantAttributes.map(
        (item) => item.attributeId,
      );

      if (
        ids.length !== selectedDimensions.length ||
        selectedDimensions.some(
          (id) => !ids.includes(id),
        ) ||
        variant.variantAttributes.some(
          (item) =>
            !(dimensionValues[item.attributeId] || [])
              .includes(item.value),
        )
      ) {
        throw new Error(
          "Variant configuration changed. Generate variants again.",
        );
      }
    }

    // Common product attributes.

    const commonAttributes = [];

    for (const attribute of attributes) {
      if (
        selectedDimensions.includes(
          attribute.attributeId,
        )
      ) {
        continue;
      }

      const value =
        attributeValues[attribute.attributeId];

      const empty =
        value === undefined ||
        value === null ||
        value === "" ||
        (Array.isArray(value) && !value.length);

      if (empty) {
        if (
          attribute.isRequired &&
          status === "Active"
        ) {
          throw new Error(
            `${attribute.attributeName} is required`,
          );
        }

        continue;
      }

      commonAttributes.push({
        attributeId: attribute.attributeId,
        value,
      });
    }

    // Multipart image groups.

    const imageGroups = {};

    if (commonImages.length) {
      imageGroups.commonImages = commonImages;
    }

    const attributeImageGroups = [];

    sharedGroups.forEach((group, index) => {
      const images = attributeImages[group.key] || [];

      if (!images.length) return;

      const imageField = `attributeImages_${index}`;

      imageGroups[imageField] = images;

      attributeImageGroups.push({
        attributeId: group.attributeId,
        attributeValue: group.attributeValue,
        imageField,
      });
    });

    const chosenDefault =
      variants.find(
        (variant) => variant.key === defaultVariantKey,
      ) ||
      variants.find(
        (variant) => variant.variantStatus === "Active",
      ) ||
      variants[0];

    if (
      status === "Active" &&
      chosenDefault.variantStatus !== "Active"
    ) {
      throw new Error(
        "Default variant must be active",
      );
    }

    const variantPayload = variants.map(
      (variant, index) => {
        const mrp = toPaise(
          variant.variantMRP,
          "MRP",
        );

        const price = toPaise(
          variant.variantSellingPrice,
          "selling price",
        );

        if (price > mrp) {
          throw new Error(
            `${variant.variantName}: Selling price cannot exceed MRP`,
          );
        }

        const data = {
          variantName: variant.variantName.trim(),

          variantAttributes:
            variant.variantAttributes,

          variantMRP: mrp,

          variantSellingPrice: price,

          variantStock: toNumber(
            variant.variantStock,
            "Opening stock",
            0,
            Number.MAX_SAFE_INTEGER,
            true,
          ),

          variantLowStockThreshold: toNumber(
            variant.variantLowStockThreshold,
            "Low stock threshold",
            0,
            Number.MAX_SAFE_INTEGER,
            true,
          ),

          variantStatus: variant.variantStatus,

          variantSortOrder: index,

          isDefaultVariant:
            variant.key === chosenDefault.key,

          variantShipping: {
            weightInGrams: toNumber(
              variant.variantShipping.weightInGrams,
              "Weight",
              0,
              Number.MAX_SAFE_INTEGER,
              true,
            ),

            lengthInCM: toNumber(
              variant.variantShipping.lengthInCM,
              "Length",
            ),

            widthInCM: toNumber(
              variant.variantShipping.widthInCM,
              "Width",
            ),

            heightInCM: toNumber(
              variant.variantShipping.heightInCM,
              "Height",
            ),
          },
        };

        if (variant.variantSKU.trim()) {
          data.variantSKU =
            variant.variantSKU.trim().toUpperCase();
        }

        if (variant.variantBarcode.trim()) {
          data.variantBarcode =
            variant.variantBarcode.trim();
        }

        if (
          canManageCost &&
          variant.variantCostPrice !== ""
        ) {
          data.variantCostPrice = toPaise(
            variant.variantCostPrice,
            "purchase cost",
            true,
          );
        }

        if (variant.images.length) {
          const imageField = `variantImages_${index}`;

          data.imageField = imageField;
          imageGroups[imageField] = variant.images;
        }

        return data;
      },
    );

    // Validate total multipart upload limits.

    const files = Object.values(imageGroups).flat();

    if (files.length > 40) {
      throw new Error(
        "Maximum 40 images per product creation request",
      );
    }

    const totalSize = files.reduce(
      (sum, file) => sum + file.size,
      0,
    );

    if (totalSize > 80 * 1024 * 1024) {
      throw new Error(
        "Combined image size cannot exceed 80 MB",
      );
    }

    const productData = {
      productName: product.productName.trim(),

      productShortDescription:
        product.productShortDescription.trim(),

      productDescription:
        product.productDescription.trim(),

      productCategory: product.productCategory,

      productBrand: product.productBrand || null,

      productType: product.productType,

      productStatus: status,

      productFeatured: product.productFeatured,

      productTags: splitValues(product.productTags),

      productGST: toNumber(
        product.productGST,
        "GST",
        0,
        100,
      ),

      productHSNCode: product.productHSNCode.trim(),

      productAttributes: commonAttributes,

      productVariantAttributes: selectedDimensions,

      variants: variantPayload,

      attributeImageGroups,

      productImageAttributePriority: [
        ...new Set(
          attributeImageGroups.map(
            (group) => group.attributeId,
          ),
        ),
      ],

      productSEO: {
        metaTitle: seo.metaTitle.trim(),
        metaDescription: seo.metaDescription.trim(),
        metaKeywords: splitValues(seo.metaKeywords),
      },

      productReturnPolicy: {
        isReturnable: policy.isReturnable,

        returnDays: policy.isReturnable
          ? toNumber(
              policy.returnDays,
              "Return days",
              1,
              365,
              true,
            )
          : 0,

        isReplaceable: policy.isReplaceable,

        replacementDays: policy.isReplaceable
          ? toNumber(
              policy.replacementDays,
              "Replacement days",
              1,
              365,
              true,
            )
          : 0,
      },
    };

    if (product.productCode.trim()) {
      productData.productCode =
        product.productCode.trim().toUpperCase();
    }

    if (product.productSlug.trim()) {
      productData.productSlug =
        product.productSlug.trim().toLowerCase();
    }

    return { productData, imageGroups };
  };

  // ========================================
  // SUBMIT PRODUCT
  // ========================================

  const submitProduct = async (status) => {
    if (submitLock.current || isCreating || uncertain || optionBusy) return;

    submitLock.current = true;

    setError("");

    try {
      const payload = buildPayload(status);

      dispatch(clearCreatedProduct());

      const response = await dispatch(
        createProduct(payload),
      ).unwrap();

      const productId = response.data?._id;

      navigate(
        productId
          ? `/admin/products/${productId}`
          : "/admin/products",
        { replace: true },
      );
    } catch (error) {
      if(error.code === "PRODUCT_CREATION_OUTCOME_UNKNOWN") setUncertain(true);
      setError(
        error.code === "PRODUCT_CREATION_OUTCOME_UNKNOWN"
          ? "Creation outcome is uncertain. Check the product list before retrying."
          : error.message || "Unable to create product",
      );
    } finally {
      submitLock.current = false;
    }
  };

  const addOption = async (attribute, input) => {
    if(optionBusy) return;
    setOptionBusy(true); setError("");
    try {
      let value=input.value;
      if(!value){
        value=input.label.toLowerCase().trim();
        const existing=[...(attribute.categoryOptions||[]),...(attribute.otherGlobalOptions||[])].find(o=>o.value===value);
        if(!existing) await adminApi.post(`/attributes/${attribute.attributeId}/options`,{options:[{label:input.label,value,...(attribute.attributeType==="Color"?{colorCode:input.colorCode}:{})}]});
      }
      await adminApi.post(`/categories/${product.productCategory}/attributes/${attribute.attributeId}/options`,{options:[value]});
      const response=await adminApi.get(`/categories/${product.productCategory}/product-form`);
      setAttributes(response.data.data?.attributes||[]);
      if(dimensions.includes(attribute.attributeId)) setDimensionValues(p=>({...p,[attribute.attributeId]:[...new Set([...(p[attribute.attributeId]||[]),value])]}));
    } catch(e){setError(getErrorMessage(e)+". If a global option was created, it remains saved; refresh category options before retrying.");}
    finally{setOptionBusy(false);}
  };
  const expectedCount=dimensions.length?dimensions.reduce((n,id)=>n*(dimensionValues[id]||[]).length,1):0;
  const steps=["Basic details","Attributes & variations","Pricing & stock","Images","Review & publish"];
  const nextStep=()=>{
    setError("");
    if(step===0 && (product.productName.trim().length<3||!product.productCategory)){setError("Enter a product name and select a category.");return;}
    if(step===1 && product.productType==="Variable"){
      if(!expectedCount||expectedCount>200){setError("Choose variant values (maximum 200 combinations).");return;}
      generateVariants();
    }
    setStep(p=>Math.min(4,p+1));
  };
  const reviewError=(status)=>{try{buildPayload(status);return "";}catch(e){return e.message;}};

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="ad-prod-page ad-prod-create">

      {/* PAGE HEADER */}

      <div className="ad-prod-header">
        <div className="ad-prod-heading">
          <button
            type="button"
            className="ad-prod-secondary"
            disabled={isCreating}
            onClick={() =>
              navigate("/admin/products")
            }
          >
            <ArrowLeft size={16} />
            All Products
          </button>

          <h1>Create Product</h1>

          <p>
            Add a new product to your catalogue.
          </p>
        </div>
      </div>

      {masterError && (
        <div className="ad-prod-error">
          <AlertCircle size={20} />
          <span>{masterError}</span>

          <button
            type="button"
            onClick={() =>
              setReloadKey((key) => key + 1)
            }
          >
            Retry
          </button>
        </div>
      )}

      <fieldset
        className="ad-prod-create-fieldset"
        disabled={isCreating || isMasterLoading || optionBusy || uncertain}
      >

<nav aria-label="Product creation steps" style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:20}}>{steps.map((name,i)=><button key={name} type="button" className={step===i?"ad-prod-primary":"ad-prod-secondary"} disabled={i>step||optionBusy} aria-current={step===i?"step":undefined} onClick={()=>{setStep(i);setError("");}}>{i+1}. {name}</button>)}</nav>
{step===0 && <>

        <Section
          title="1. Basic Information"
          description="Product identity and catalogue information."
        >
          <div className="ad-prod-form-grid">

            <Field label="Product Name *">
              <input
                value={product.productName}
                maxLength={200}
                placeholder="Enter product name"
                onChange={(e) =>
                  updateProduct(
                    "productName",
                    e.target.value,
                  )
                }
              />
            </Field>

            <Field
              label="Product Code"
              hint="Leave empty for automatic generation."
            >
              <input
                value={product.productCode}
                maxLength={60}
                placeholder="Auto-generated"
                onChange={(e) =>
                  updateProduct(
                    "productCode",
                    e.target.value,
                  )
                }
              />
            </Field>

            <Field
              label="Product Slug"
              hint="Leave empty to generate from product name."
            >
              <input
                value={product.productSlug}
                maxLength={250}
                placeholder="product-name"
                onChange={(e) =>
                  updateProduct(
                    "productSlug",
                    e.target.value,
                  )
                }
              />
            </Field>

            <Field label="Category *">
              <select
                value={product.productCategory}
                onChange={(e) =>
                  changeCategory(e.target.value)
                }
              >
                <option value="">
                  Select category
                </option>

                {categories.map((category) => (
                  <option
                    key={category._id}
                    value={category._id}
                  >
                    {category.categoryName}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Brand">
              <select
                value={product.productBrand}
                onChange={(e) =>
                  updateProduct(
                    "productBrand",
                    e.target.value,
                  )
                }
              >
                <option value="">No brand</option>

                {brands.map((brand) => (
                  <option
                    key={brand._id}
                    value={brand._id}
                  >
                    {brand.brandName}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Tags">
              <input
                value={product.productTags}
                placeholder="Cotton, Summer, Casual"
                onChange={(e) =>
                  updateProduct(
                    "productTags",
                    e.target.value,
                  )
                }
              />
            </Field>

          </div>

          <Field label="Short Description">
            <textarea
              rows={3}
              maxLength={500}
              value={product.productShortDescription}
              onChange={(e) =>
                updateProduct(
                  "productShortDescription",
                  e.target.value,
                )
              }
            />
          </Field>

          <Field label="Product Description">
            <textarea
              rows={7}
              maxLength={30000}
              value={product.productDescription}
              onChange={(e) =>
                updateProduct(
                  "productDescription",
                  e.target.value,
                )
              }
            />
          </Field>

          <label className="ad-prod-checkbox">
            <input
              type="checkbox"
              checked={product.productFeatured}
              onChange={(e) =>
                updateProduct(
                  "productFeatured",
                  e.target.checked,
                )
              }
            />
            Featured Product
          </label>

        </Section>



        <Section
          title="2. Product Type"
          description="Choose how this product will be sold."
        >
          <div className="ad-prod-type-grid">

            {[
              {
                type: "Simple",
                icon: Package,
                description:
                  "Single product with one price and stock.",
              },
              {
                type: "Variable",
                icon: Layers,
                description:
                  "Multiple sizes, colours or other variations.",
              },
            ].map(({ type, icon: Icon, description }) => (
              <button
                key={type}
                type="button"
                className={`ad-prod-type-card ${
                  product.productType === type
                    ? "selected"
                    : ""
                }`}
                onClick={() => changeProductType(type)}
              >
                <Icon size={25} />
                <strong>{type} Product</strong>
                <small>{description}</small>
              </button>
            ))}

          </div>
        </Section>

</>}
{step===1 && <>

        {product.productType === "Variable" && (
          <Section
            title="4. Variant Configuration"
            description="Select variant attributes and generate combinations."
          >
            {attributes
              .filter(
                (attribute) =>
                  attribute.isVariantAttribute &&
                  ["Select", "Color", "Number", "Boolean"]
                    .includes(attribute.attributeType),
              )
              .map((attribute) => {
                const id = attribute.attributeId;

                const selected = dimensions.includes(id);

                const options =
                  attribute.attributeType === "Boolean"
                    ? [
                        { label: "Yes", value: true },
                        { label: "No", value: false },
                      ]
                    : attribute.categoryOptions || [];

                return (
                  <div
                    key={id}
                    className="ad-prod-dimension"
                  >
                    <label className="ad-prod-checkbox">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() =>
                          toggleDimension(id)
                        }
                      />

                      <strong>
                        {attribute.attributeName}
                      </strong>
                    </label>

                     {selected && isOptionAttribute(attribute) && <div style={{display:"flex",gap:8,flexWrap:"wrap",margin:"12px 0"}}>
                       <button type="button" className="ad-prod-secondary" onClick={() => setDimensionValues(p => ({...p,[id]:options.map(o=>o.value)}))}>Select all</button>
                       <button type="button" className="ad-prod-secondary" onClick={() => setDimensionValues(p => ({...p,[id]:[]}))}>Clear</button>
                       <OptionAdder attribute={attribute} busy={optionBusy} onAdd={addOption}/>
                     </div>}
                     {selected && (
                      <div className="ad-prod-option-list">

                        {attribute.attributeType ===
                        "Number" ? (
                          <Field
                            label="Numeric values"
                            hint="Separate values with commas."
                          >
                            <input
                              key={id}
                              placeholder="100, 200, 300"
                              defaultValue={(
                                dimensionValues[id] || []
                              ).join(", ")}
                              onBlur={(event) => {
                                const values =
                                  splitValues(
                                    event.target.value,
                                  ).map(Number);

                                if (
                                  values.some(
                                    (value) =>
                                      !Number.isFinite(value) ||
                                      (
                                        attribute.attributeMin != null &&
                                        value < attribute.attributeMin
                                      ) ||
                                      (
                                        attribute.attributeMax != null &&
                                        value > attribute.attributeMax
                                      ),
                                  )
                                ) {
                                  setError(
                                    "Invalid numeric attribute values",
                                  );
                                  setDimensionValues(
                                    (previous) => ({
                                      ...previous,
                                      [id]: [],
                                    }),
                                  );
                                  return;
                                }

                                setDimensionValues(
                                  (previous) => ({
                                    ...previous,
                                    [id]: [...new Set(values)],
                                  }),
                                );
                              }}
                            />
                          </Field>
                        ) : (
                          options.map((option) => (
                            <label
                              key={String(option.value)}
                            >
                              <input
                                type="checkbox"
                                checked={(
                                  dimensionValues[id] || []
                                ).includes(option.value)}
                                onChange={() =>
                                  toggleDimensionValue(
                                    id,
                                    option.value,
                                  )
                                }
                              />

                              {option.colorCode && (
                                <span
                                  className="ad-prod-color"
                                  style={{
                                    background:
                                      option.colorCode,
                                  }}
                                />
                              )}

                              {option.label}
                            </label>
                          ))
                        )}

                      </div>
                    )}
                  </div>
                );
              })}

            <button
              type="button"
              className="ad-prod-primary"
              onClick={generateVariants}
            >
              <Plus size={17} />
              Generate Variants
            </button>

          </Section>
        )}

<p>{expectedCount} possible combinations</p>

        <Section
          title="3. Category Attributes"
          description="Attributes are loaded from the selected category."
        >
          {!product.productCategory && (
            <p>Select a category first.</p>
          )}

          {isAttributeLoading && (
            <p>Loading category attributes...</p>
          )}

          {attributeError && (
            <div className="ad-prod-error">
              {attributeError}

              <button
                type="button"
                onClick={() =>
                  setReloadKey((key) => key + 1)
                }
              >
                Retry
              </button>
            </div>
          )}

          <div className="ad-prod-form-grid">

            {attributes
              .filter(
                (attribute) =>
                  product.productType === "Simple" ||
                  !dimensions.includes(
                    attribute.attributeId,
                  ),
              )
              .map((attribute) => (
                <Field
                  key={attribute.attributeId}
                  label={`${attribute.attributeName}${
                    attribute.isRequired ? " *" : ""
                  }`}
                  hint={attribute.attributeUnit}
                >
                  <AttributeInput
                    attribute={attribute}
                    value={
                      attributeValues[
                        attribute.attributeId
                      ]
                    }
                    onChange={(value) =>
                      setAttributeValues((previous) => ({
                        ...previous,
                        [attribute.attributeId]: value,
                      }))
                    }
                  />
                  {isOptionAttribute(attribute) && <OptionAdder attribute={attribute} busy={optionBusy} onAdd={addOption}/>}
                </Field>
              ))}

          </div>

          {product.productCategory &&
            !isAttributeLoading &&
            !attributeError &&
            !attributes.length && (
              <p>No attributes mapped to this category.</p>
            )}

        </Section>

</>}
{step===2 && <>

        <Section
          title="5. Pricing & Inventory"
          description="Enter all prices in rupees. Prices are converted to paise before submission."
        >
          {variants.length > 1 && (
            <div className="ad-prod-bulk-panel">

              <h3>Bulk Update</h3>

              <div className="ad-prod-form-grid">

                {[
                  ["variantMRP", "MRP (₹)"],
                  ["variantSellingPrice", "Selling Price (₹)"],
                  ["variantStock", "Opening Stock"],
                  ...(canManageCost
                    ? [["variantCostPrice", "Cost Price (₹)"]]
                    : []),
                ].map(([key, label]) => (
                  <Field key={key} label={label}>
                    <input
                      type="number"
                      min="0"
                      step={
                        key === "variantStock"
                          ? "1"
                          : "0.01"
                      }
                      value={bulk[key]}
                      onChange={(e) =>
                        setBulk((previous) => ({
                          ...previous,
                          [key]: e.target.value,
                        }))
                      }
                    />
                  </Field>
                ))}

              </div>

              <button
                type="button"
                className="ad-prod-secondary"
                onClick={applyBulk}
              >
                Apply to All Variants
              </button>

            </div>
          )}

          <p>{variants.length} variant(s)</p>

          {variants.map((variant, index) => (
            <div
              key={variant.key}
              className="ad-prod-variant-card"
            >
              <div className="ad-prod-variant-header">

                <strong>
                  {variant.variantName ||
                    `Variant ${index + 1}`}
                </strong>

                <label className="ad-prod-checkbox">
                  <input
                    type="radio"
                    name="defaultVariant"
                    checked={
                      defaultVariantKey
                        ? defaultVariantKey === variant.key
                        : index === 0
                    }
                    onChange={() =>
                      setDefaultVariantKey(variant.key)
                    }
                  />
                  Default
                </label>

                {product.productType === "Variable" &&
                  variants.length > 1 && (
                    <button
                      type="button"
                      className="ad-prod-danger"
                      aria-label="Remove variant"
                      onClick={() =>
                        removeVariant(variant.key)
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  )}

              </div>

              <div className="ad-prod-form-grid">

                {[
                  ["variantName", "Variant Name", "text"],
                  ["variantSKU", "SKU (Optional)", "text"],
                  ["variantBarcode", "Barcode", "text"],
                  ["variantMRP", "MRP (₹) *", "number"],
                  [
                    "variantSellingPrice",
                    "Selling Price (₹) *",
                    "number",
                  ],
                  ...(canManageCost
                    ? [
                        [
                          "variantCostPrice",
                          "Cost Price (₹)",
                          "number",
                        ],
                      ]
                    : []),
                  [
                    "variantStock",
                    "Opening Stock",
                    "number",
                  ],
                  [
                    "variantLowStockThreshold",
                    "Low Stock Threshold",
                    "number",
                  ],
                ].map(([key, label, type]) => (
                  <Field key={key} label={label}>
                    <input
                      type={type}
                      min={type === "number" ? 0 : undefined}
                      step={
                        ["variantStock", "variantLowStockThreshold"]
                          .includes(key)
                          ? "1"
                          : "0.01"
                      }
                      value={variant[key]}
                      placeholder={
                        key === "variantSKU"
                          ? "Auto-generated"
                          : undefined
                      }
                      onChange={(e) =>
                        updateVariant(
                          variant.key,
                          key,
                          e.target.value,
                        )
                      }
                    />
                  </Field>
                ))}

                <Field label="Variant Status">
                  <select
                    value={variant.variantStatus}
                    onChange={(e) =>
                      updateVariant(
                        variant.key,
                        "variantStatus",
                        e.target.value,
                      )
                    }
                  >
                    <option value="Active">Active</option>
                    <option value="Draft">Draft</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </Field>

              </div>

              <details className="ad-prod-advanced">
                <summary>Shipping Details</summary>

                <div className="ad-prod-form-grid">

                  {[
                    ["weightInGrams", "Weight (grams)"],
                    ["lengthInCM", "Length (cm)"],
                    ["widthInCM", "Width (cm)"],
                    ["heightInCM", "Height (cm)"],
                  ].map(([key, label]) => (
                    <Field key={key} label={label}>
                      <input
                        type="number"
                        min="0"
                        step={
                          key === "weightInGrams"
                            ? "1"
                            : "0.01"
                        }
                        value={variant.variantShipping[key]}
                        onChange={(e) =>
                          updateVariant(
                            variant.key,
                            "variantShipping",
                            {
                              ...variant.variantShipping,
                              [key]: e.target.value,
                            },
                          )
                        }
                      />
                    </Field>
                  ))}

                </div>
              </details>



            </div>
          ))}

        </Section>

</>}
{step===3 && <>

        <Section
          title="6. Product Images"
          description="Upload common images and optional shared attribute images."
        >
          <h3>Common Product Images</h3>

          <p>
            The first image will be the primary image.
            Minimum image dimensions: 500 × 500 pixels.
          </p>

          <ImagePicker
            images={commonImages}
            onChange={setCommonImages}
          />

          {sharedImageAttributes.length > 0 && (
            <div className="ad-prod-shared-images">
              <h3>Shared Attribute Images</h3>
              <p>Select only the attributes that need different images. Other variants use common images unless overridden.</p>
              <div className="ad-prod-option-list">
                {sharedImageAttributes.map((attribute) => (
                  <label key={attribute.attributeId}>
                    <input type="checkbox" checked={isSharedImageSelected(attribute)}
                      onChange={(event) => toggleSharedImageAttribute(attribute, event.target.checked)} />
                    {attribute.attributeName}
                  </label>
                ))}
              </div>
              {!sharedGroups.length && <p>No shared image groups selected. Common images will be used unless a variant has its own images.</p>}

              {sharedGroups.map((group) => (
                <details
                  key={group.key}
                  className="ad-prod-advanced"
                >
                  <summary>{group.label} ({(attributeImages[group.key] || []).length}/10 images)</summary>

                  <ImagePicker
                    images={
                      attributeImages[group.key] || []
                    }
                    onChange={(images) =>
                      setAttributeImages((previous) => ({
                        ...previous,
                        [group.key]: images,
                      }))
                    }
                  />
                </details>
              ))}
            </div>
          )}

        </Section>


        {product.productType === "Variable" && (
          <details className="ad-prod-advanced">
            <summary>Individual Variant Images (Optional) — {variants.reduce((total, variant) => total + variant.images.length, 0)} images</summary>
            <p>Upload images only when a specific variant needs different photographs. Shared or common images are used otherwise.</p>
            {variants.map(v => <details key={v.key} className="ad-prod-advanced"><summary>{v.variantName} ({v.images.length}/10 images)</summary><ImagePicker images={v.images} onChange={files => updateVariant(v.key, "images", files)} /></details>)}
          </details>
        )}
</>}
{step===4 && <><Section title="Review product" description="Verify the product before saving."><p><strong>{product.productName}</strong> · {product.productType}</p><p>{categories.find(c=>c._id===product.productCategory)?.categoryName} · {variants.length} variant(s) · {commonImages.length} common image(s)</p><p>Opening stock: {variants.reduce((n,v)=>n+(Number(v.variantStock)||0),0)}</p><p>{reviewError("Draft") ? `Draft: ${reviewError("Draft")}` : "Draft validation passed"}</p><p>{reviewError("Active") ? `Publish: ${reviewError("Active")}` : "Publish validation passed"}</p></Section><details className="ad-prod-advanced"><summary>Advanced product settings</summary>

        <Section title="7. Tax Information">
          <div className="ad-prod-form-grid">

            <Field label="GST Percentage *">
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={product.productGST}
                onChange={(e) =>
                  updateProduct(
                    "productGST",
                    e.target.value,
                  )
                }
              />
            </Field>

            <Field label="HSN Code">
              <input
                inputMode="numeric"
                maxLength={8}
                value={product.productHSNCode}
                onChange={(e) =>
                  updateProduct(
                    "productHSNCode",
                    e.target.value.replace(/\D/g, ""),
                  )
                }
              />
            </Field>

          </div>
        </Section>



        <Section title="8. Return & Replacement Policy">

          <div className="ad-prod-form-grid">

            {[
              ["isReturnable", "returnDays", "Return"],
              [
                "isReplaceable",
                "replacementDays",
                "Replacement",
              ],
            ].map(([flag, days, label]) => (
              <div key={flag}>

                <label className="ad-prod-checkbox">
                  <input
                    type="checkbox"
                    checked={policy[flag]}
                    onChange={(e) =>
                      setPolicy((previous) => ({
                        ...previous,
                        [flag]: e.target.checked,
                        [days]: e.target.checked ? "7" : "0",
                      }))
                    }
                  />

                  Allow {label}
                </label>

                {policy[flag] && (
                  <Field label={`${label} Days`}>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={policy[days]}
                      onChange={(e) =>
                        setPolicy((previous) => ({
                          ...previous,
                          [days]: e.target.value,
                        }))
                      }
                    />
                  </Field>
                )}

              </div>
            ))}

          </div>
        </Section>



        <Section title="9. Search Engine Optimization">

          <Field label="Meta Title">
            <input
              maxLength={160}
              value={seo.metaTitle}
              onChange={(e) =>
                setSeo((previous) => ({
                  ...previous,
                  metaTitle: e.target.value,
                }))
              }
            />
          </Field>

          <Field label="Meta Description">
            <textarea
              rows={3}
              maxLength={320}
              value={seo.metaDescription}
              onChange={(e) =>
                setSeo((previous) => ({
                  ...previous,
                  metaDescription: e.target.value,
                }))
              }
            />
          </Field>

          <Field
            label="Meta Keywords"
            hint="Separate keywords with commas."
          >
            <input
              value={seo.metaKeywords}
              onChange={(e) =>
                setSeo((previous) => ({
                  ...previous,
                  metaKeywords: e.target.value,
                }))
              }
            />
          </Field>

        </Section>



        <Section title="10. Distributor & MLM Settings">
          <p>
            MLM configuration will be enabled when the
            commission plan and distributor modules
            are integrated.
          </p>
        </Section>

</details></>}
      </fieldset>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="ad-prod-error" role="alert">
          <AlertCircle size={20} />

          <div>
            <strong>Unable to submit product</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      {step<4 && <div className="ad-prod-submit-footer"><button type="button" className="ad-prod-secondary" disabled={!step||isCreating||optionBusy} onClick={()=>{setStep(p=>p-1);setError("");}}>Back</button><button type="button" className="ad-prod-primary" disabled={isCreating||optionBusy||isMasterLoading||isAttributeLoading||Boolean(masterError||attributeError)} onClick={nextStep}>Continue</button></div>}
      {step===4 && <button type="button" className="ad-prod-secondary" disabled={isCreating||uncertain} onClick={()=>setStep(3)}>Back to images</button>}
      {/* SUBMISSION FOOTER */}

      {step===4 && <div className="ad-prod-submit-footer">

        <button
          type="button"
          className="ad-prod-secondary"
          disabled={isCreating}
          onClick={() => {
            if (
              window.confirm(
                "Discard this product and return to the product list?",
              )
            ) {
              navigate("/admin/products");
            }
          }}
        >
          Cancel
        </button>

        <button
          type="button"
          className="ad-prod-secondary"
          disabled={
            isCreating || uncertain || optionBusy ||
            isMasterLoading ||
            isAttributeLoading ||
            Boolean(masterError || attributeError)
          }
          onClick={() => submitProduct("Draft")}
        >
          <Save size={17} />
          Save as Draft
        </button>

        <button
          type="button"
          className="ad-prod-primary"
          disabled={
            isCreating || uncertain || optionBusy ||
            isMasterLoading ||
            isAttributeLoading ||
            Boolean(masterError || attributeError)
          }
          onClick={() => submitProduct("Active")}
        >
          {isCreating ? (
            <LoaderCircle
              size={17}
              className="ad-prod-spin"
            />
          ) : (
            <Upload size={17} />
          )}

          {isCreating
            ? "Creating Product..."
            : "Publish Product"}
        </button>

      </div>}
    </div>
  );
};

export default CreateProduct;
