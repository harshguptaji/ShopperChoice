import { useEffect, useMemo, useRef, useState } from "react";

import { Link, useNavigate, useSearchParams } from "react-router";

import { useDispatch, useSelector } from "react-redux";

import {
  ArrowLeft,
  ChevronRight,
  FileText,
  FolderTree,
  Image as ImageIcon,
  UploadCloud,
  SlidersHorizontal,
  Settings,
  Plus,
  Trash2,
  X,
  AlertCircle,
  Info,
  LoaderCircle,
  Save,
  RefreshCw,
} from "lucide-react";

import {
  createCategory,
  getCategoryTree,
  clearCreateCategoryState,
} from "../../../features/admin/categories/adminCategorySlice";

import { getAllAttributesAPI } from "../../../features/admin/attributes/adminAttributeAPI";

import "../../styling/Categories.css";

// ==========================================
// CONSTANTS
// ==========================================

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const MIN_IMAGE_WIDTH = 300;
const MIN_IMAGE_HEIGHT = 300;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

const OPTION_ATTRIBUTE_TYPES = ["Select", "MultiSelect", "Color"];

const VARIANT_ATTRIBUTE_TYPES = ["Select", "Color", "Number", "Boolean"];

const MAX_CATEGORY_ATTRIBUTES = 50;
const MAX_VARIANT_ATTRIBUTES = 5;
const MAX_CATEGORY_DEPTH = 5;

// ==========================================
// INITIAL FORM STATE
// ==========================================

const getInitialForm = (parentCategory = "") => ({
  categoryName: "",
  categorySlug: "",
  categoryDescription: "",

  parentCategory,

  categoryStatus: "Active",
  categorySortOrder: "0",
  categoryFeatured: false,

  altText: "",

  metaTitle: "",
  metaDescription: "",
  metaKeywords: "",
});

// ==========================================
// GENERATE CATEGORY SLUG
// ==========================================

const generateSlug = (value = "") =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 150)
    .replace(/-+$/g, "");

// ==========================================
// FLATTEN CATEGORY HIERARCHY
// ==========================================

const flattenCategoryTree = (categories = [], depth = 0, ancestors = []) =>
  categories.flatMap((category) => {
    const currentPath = [...ancestors, category];

    return [
      {
        ...category,
        depth,
        path: currentPath,

        hasInactiveAncestor: currentPath.some(
          (item) => item.categoryStatus !== "Active",
        ),
      },

      ...flattenCategoryTree(category.children || [], depth + 1, currentPath),
    ];
  });

// ==========================================
// GET ACTIVE ATTRIBUTE OPTIONS
// ==========================================

const getActiveOptions = (attribute) =>
  (attribute.attributeOptions || [])
    .filter((option) => option.isActive !== false)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

// ==========================================
// VALIDATE IMAGE DIMENSIONS
// ==========================================

const validateImage = async (file) => {
  if (!file) {
    throw new Error("Please select an image.");
  }

  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Only JPG, PNG, WebP and AVIF images are allowed.");
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Image size must not exceed 5 MB.");
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const dimensions = await new Promise((resolve, reject) => {
      const image = new window.Image();

      image.onload = () =>
        resolve({
          width: image.naturalWidth,

          height: image.naturalHeight,
        });

      image.onerror = () =>
        reject(new Error("Unable to read the selected image."));

      image.src = objectUrl;
    });

    if (
      dimensions.width < MIN_IMAGE_WIDTH ||
      dimensions.height < MIN_IMAGE_HEIGHT
    ) {
      throw new Error("Category image must be at least 300 × 300 pixels.");
    }

    if (dimensions.width * dimensions.height > 25000000) {
      throw new Error("Image resolution must not exceed 25 megapixels.");
    }

    return dimensions;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

// ==========================================
// FETCH ALL ACTIVE GLOBAL ATTRIBUTES
// ==========================================

const fetchActiveAttributes = async () => {
  const attributes = [];

  let page = 1;
  let hasNextPage = true;

  while (hasNextPage) {
    const response = await getAllAttributesAPI({
      page,
      limit: 100,
      status: "Active",
      sort: "sortOrder",
    });

    attributes.push(...(response.data || []));

    hasNextPage = Boolean(response.pagination?.hasNextPage);

    page += 1;
  }

  return attributes;
};

// ==========================================
// SECTION HEADING
// ==========================================

const SectionHeading = ({ title, description, icon: Icon, children }) => (
  <div className="ad-cat-section-heading">
    <div>
      <h2>{title}</h2>

      <p>{description}</p>
    </div>

    {children || (
      <div className="ad-cat-section-icon">
        <Icon size={19} />
      </div>
    )}
  </div>
);

// ==========================================
// ERROR MESSAGE
// ==========================================

const ErrorMessage = ({ message, errors = [] }) => {
  if (!message && errors.length === 0) {
    return null;
  }

  return (
    <div className="ad-cat-alert ad-cat-alert-error" role="alert">
      <AlertCircle size={19} />

      <div>
        {message && <p>{message}</p>}

        {errors.length > 0 && (
          <ul>
            {errors.map((error, index) => (
              <li key={index}>
                {typeof error === "string"
                  ? error
                  : error.message || error.msg || "Invalid field value"}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

// ==========================================
// ATTRIBUTE CONFIGURATION CARD
// ==========================================

const AttributeConfiguration = ({
  attribute,
  mapping,
  onChange,
  onRemove,
  disabled,
  variantLimitReached,
}) => {
  const supportsOptions = OPTION_ATTRIBUTE_TYPES.includes(
    attribute.attributeType,
  );

  const supportsVariant =
    attribute.isVariantAttribute &&
    VARIANT_ATTRIBUTE_TYPES.includes(attribute.attributeType);

  const activeOptions = getActiveOptions(attribute);

  const toggleOption = (value) => {
    const exists = mapping.allowedOptions.includes(value);

    onChange({
      allowedOptions: exists
        ? mapping.allowedOptions.filter((option) => option !== value)
        : [...mapping.allowedOptions, value],
    });
  };

  return (
    <div className="ad-cat-attribute-card">
      {/* ATTRIBUTE HEADER */}

      <div className="ad-cat-attribute-header">
        <div>
          <h3>{attribute.attributeName}</h3>

          <p>
            {attribute.attributeCode}
            {" · "}
            {attribute.attributeType}

            {attribute.attributeUnit && ` · ${attribute.attributeUnit}`}
          </p>
        </div>

        <button
          type="button"
          className="ad-cat-icon-btn"
          title="Remove attribute"
          aria-label={`Remove ${attribute.attributeName}`}
          disabled={disabled}
          onClick={onRemove}>
          <Trash2 size={17} />
        </button>
      </div>

      {/* ATTRIBUTE FLAGS */}

      <div className="ad-cat-checkbox-group">
        <label className="ad-cat-checkbox-card">
          <input
            type="checkbox"
            checked={mapping.isRequired}
            disabled={disabled}
            onChange={(event) =>
              onChange({
                isRequired: event.target.checked,
              })
            }
          />

          <div>
            <strong>Required</strong>

            <small>Products must provide a value for this attribute.</small>
          </div>
        </label>

        <label className="ad-cat-checkbox-card">
          <input
            type="checkbox"
            checked={mapping.isFilterable}
            disabled={disabled || !attribute.isFilterable}
            onChange={(event) =>
              onChange({
                isFilterable: event.target.checked,
              })
            }
          />

          <div>
            <strong>Filterable</strong>

            <small>
              {attribute.isFilterable
                ? "Allow customers to filter products by this attribute."
                : "Filtering is disabled in the global attribute."}
            </small>
          </div>
        </label>

        <label className="ad-cat-checkbox-card">
          <input
            type="checkbox"
            checked={mapping.isVariantAttribute}
            disabled={
              disabled ||
              !supportsVariant ||
              (variantLimitReached && !mapping.isVariantAttribute)
            }
            onChange={(event) =>
              onChange({
                isVariantAttribute: event.target.checked,
              })
            }
          />

          <div>
            <strong>Variant Attribute</strong>

            <small>
              {!supportsVariant
                ? "This global attribute cannot generate product variants."
                : variantLimitReached && !mapping.isVariantAttribute
                  ? "Maximum 5 variant attributes allowed."
                  : "Use this attribute to generate product variations."}
            </small>
          </div>
        </label>

        <div className="ad-cat-field">
          <label>Attribute Sort Order</label>

          <input
            type="number"
            min="0"
            step="1"
            value={mapping.sortOrder}
            disabled={disabled}
            onChange={(event) =>
              onChange({
                sortOrder: event.target.value,
              })
            }
          />

          <small>Lower values appear first.</small>
        </div>
      </div>

      {/* ATTRIBUTE OPTIONS */}

      {supportsOptions && (
        <div
          className="ad-cat-field"
          style={{
            marginTop: "20px",
          }}>
          <label>Allowed Options</label>

          <div className="ad-cat-option-mode">
            <label>
              <input
                type="radio"
                name={`option-mode-${mapping.attributeId}`}
                checked={mapping.optionMode === "All"}
                disabled={disabled}
                onChange={() =>
                  onChange({
                    optionMode: "All",
                    allowedOptions: [],
                  })
                }
              />
              All Active Options
            </label>

            <label>
              <input
                type="radio"
                name={`option-mode-${mapping.attributeId}`}
                checked={mapping.optionMode === "Custom"}
                disabled={disabled}
                onChange={() =>
                  onChange({
                    optionMode: "Custom",
                    allowedOptions: [],
                  })
                }
              />
              Custom Options
            </label>
          </div>

          {mapping.optionMode === "All" ? (
            <small>
              All {activeOptions.length} active global options, including future
              active options, will be available for this category.
            </small>
          ) : (
            <>
              <small>Select the options permitted for this category.</small>

              <div className="ad-cat-attribute-actions">
                <button
                  type="button"
                  className="ad-cat-secondary-btn"
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      allowedOptions: activeOptions.map(
                        (option) => option.value,
                      ),
                    })
                  }>
                  Select All
                </button>

                <button
                  type="button"
                  className="ad-cat-secondary-btn"
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      allowedOptions: [],
                    })
                  }>
                  Clear All
                </button>
              </div>

              <small>
                {mapping.allowedOptions.length} of {activeOptions.length}{" "}
                options selected
              </small>
            </>
          )}

          <div className="ad-cat-options">
            {activeOptions.map((option) => {
              const selected =
                mapping.optionMode === "All" ||
                mapping.allowedOptions.includes(option.value);

              return (
                <button
                  key={option.value}
                  type="button"
                  className={`ad-cat-option ${
                    selected ? "ad-cat-option-selected" : ""
                  }`}
                  aria-pressed={selected}
                  disabled={disabled || mapping.optionMode === "All"}
                  onClick={() => toggleOption(option.value)}>
                  {attribute.attributeType === "Color" && option.colorCode && (
                    <span
                      className="ad-cat-color-preview"
                      style={{
                        backgroundColor: option.colorCode,
                      }}
                    />
                  )}

                  {option.label}
                </button>
              );
            })}
          </div>

          {mapping.optionMode === "Custom" &&
            mapping.allowedOptions.length === 0 && (
              <span className="ad-cat-field-error">
                Select at least one allowed option.
              </span>
            )}

          {activeOptions.length === 0 && (
            <span className="ad-cat-field-error">
              This attribute has no active options.
            </span>
          )}
        </div>
      )}

      {/* NUMBER ATTRIBUTE INFORMATION */}

      {attribute.attributeType === "Number" && (
        <div
          className="ad-cat-alert ad-cat-alert-info"
          style={{
            marginTop: "16px",
          }}>
          <Info size={17} />

          <div>
            <p>Numeric validation is inherited from the global attribute.</p>

            <p>
              Minimum: {attribute.attributeMin ?? "Not restricted"}
              {" · "}
              Maximum: {attribute.attributeMax ?? "Not restricted"}
              {attribute.attributeUnit && ` · Unit: ${attribute.attributeUnit}`}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

// ==========================================
// MAIN CREATE CATEGORY COMPONENT
// ==========================================

const CreateCategory = () => {
  const dispatch = useDispatch();

  const navigate = useNavigate();

  const [searchParams] = useSearchParams();

  const initialParent = searchParams.get("parentCategory") || "";

  const {
    categoryTree,
    unmatchedCategories,

    isTreeLoading,
    treeError,

    isCreatingCategory,
    createCategoryError,
    createCategoryValidationErrors,
  } = useSelector((state) => state.adminCategory);

  // ========================================
  // FORM STATE
  // ========================================

  const [form, setForm] = useState(() => getInitialForm(initialParent));

  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({});

  const [localError, setLocalError] = useState("");

  // ========================================
  // IMAGE STATE
  // ========================================

  const [image, setImage] = useState(null);

  const [imagePreview, setImagePreview] = useState("");

  const [imageDimensions, setImageDimensions] = useState(null);

  const [imageError, setImageError] = useState("");

  const [isValidatingImage, setIsValidatingImage] = useState(false);

  const [isDragging, setIsDragging] = useState(false);

  const imageInputRef = useRef(null);

  const imageRequestRef = useRef(0);

  // ========================================
  // ATTRIBUTE STATE
  // ========================================

  const [globalAttributes, setGlobalAttributes] = useState([]);

  const [isAttributesLoading, setIsAttributesLoading] = useState(true);

  const [attributesError, setAttributesError] = useState("");

  const [attributeReloadKey, setAttributeReloadKey] = useState(0);

  const [selectedAttributeId, setSelectedAttributeId] = useState("");

  const [attributeMappings, setAttributeMappings] = useState([]);

  // ========================================
  // SUBMISSION PROTECTION
  // ========================================

  const submitLockRef = useRef(false);

  const mountedRef = useRef(false);

  // ========================================
  // INITIAL PAGE SETUP
  // ========================================

  useEffect(() => {
    mountedRef.current = true;

    dispatch(clearCreateCategoryState());

    dispatch(getCategoryTree());

    return () => {
      mountedRef.current = false;

      imageRequestRef.current += 1;

      dispatch(clearCreateCategoryState());
    };
  }, [dispatch]);

  // ========================================
  // FETCH ACTIVE GLOBAL ATTRIBUTES
  // ========================================

  useEffect(() => {
    let cancelled = false;

    const loadAttributes = async () => {
      setIsAttributesLoading(true);

      setAttributesError("");

      try {
        const attributes = await fetchActiveAttributes();

        if (!cancelled) {
          setGlobalAttributes(attributes);
        }
      } catch (error) {
        if (!cancelled) {
          setAttributesError(
            error.message || "Unable to load global attributes.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsAttributesLoading(false);
        }
      }
    };

    loadAttributes();

    return () => {
      cancelled = true;
    };
  }, [attributeReloadKey]);

  // ========================================
  // IMAGE PREVIEW AND MEMORY CLEANUP
  // ========================================

  useEffect(() => {
    if (!image) {
      setImagePreview("");

      return;
    }

    const objectUrl = URL.createObjectURL(image);

    setImagePreview(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [image]);

  // ========================================
  // DERIVED CATEGORY VALUES
  // ========================================

  const parentOptions = useMemo(
    () => flattenCategoryTree(categoryTree),
    [categoryTree],
  );

  const selectedParent = parentOptions.find(
    (category) => String(category._id) === form.parentCategory,
  );

  const categoryDepth = selectedParent ? selectedParent.depth + 1 : 0;

  // ========================================
  // DERIVED ATTRIBUTE VALUES
  // ========================================

  const attributeMap = useMemo(
    () =>
      new Map(
        globalAttributes.map((attribute) => [String(attribute._id), attribute]),
      ),
    [globalAttributes],
  );

  const availableAttributes = globalAttributes.filter(
    (attribute) =>
      !attributeMappings.some(
        (mapping) => mapping.attributeId === String(attribute._id),
      ),
  );

  const variantAttributeCount = attributeMappings.filter(
    (mapping) => mapping.isVariantAttribute,
  ).length;

  const isBusy = isCreatingCategory || isValidatingImage;

  // ========================================
  // CLEAR FIELD ERROR
  // ========================================

  const clearFieldError = (key) => {
    setFieldErrors((previous) => {
      if (!previous[key]) {
        return previous;
      }

      const updated = {
        ...previous,
      };

      delete updated[key];

      return updated;
    });
  };

  // ========================================
  // UPDATE FORM FIELD
  // ========================================

  const updateField = (key, value) => {
    setForm((previous) => ({
      ...previous,

      [key]: value,
    }));

    clearFieldError(key);

    setLocalError("");
  };

  // ========================================
  // CATEGORY NAME CHANGE
  // ========================================

  const handleNameChange = (value) => {
    setForm((previous) => ({
      ...previous,

      categoryName: value,

      categorySlug: isSlugManuallyEdited
        ? previous.categorySlug
        : generateSlug(value),
    }));

    clearFieldError("categoryName");

    clearFieldError("categorySlug");

    setLocalError("");
  };

  // ========================================
  // CATEGORY SLUG CHANGE
  // ========================================

  const handleSlugChange = (value) => {
    setIsSlugManuallyEdited(true);

    updateField("categorySlug", value.toLowerCase());
  };

  const regenerateSlug = () => {
    setIsSlugManuallyEdited(false);

    updateField("categorySlug", generateSlug(form.categoryName));
  };

  // ========================================
  // IMAGE SELECTION
  // ========================================

  const handleImageSelection = async (file) => {
    if (!file || submitLockRef.current) {
      return;
    }

    const requestId = ++imageRequestRef.current;

    setImageError("");

    setIsValidatingImage(true);

    try {
      const dimensions = await validateImage(file);

      if (!mountedRef.current || requestId !== imageRequestRef.current) {
        return;
      }

      setImage(file);

      setImageDimensions(dimensions);

      setLocalError("");
    } catch (error) {
      if (mountedRef.current && requestId === imageRequestRef.current) {
        setImageError(error.message);
      }
    } finally {
      if (mountedRef.current && requestId === imageRequestRef.current) {
        setIsValidatingImage(false);
      }
    }
  };

  const removeImage = () => {
    imageRequestRef.current += 1;

    setImage(null);
    setImagePreview("");
    setImageDimensions(null);
    setImageError("");

    setIsValidatingImage(false);

    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }
  };

  // ========================================
  // DRAG AND DROP
  // ========================================

  const handleImageDrop = (event) => {
    event.preventDefault();

    setIsDragging(false);

    if (isBusy) {
      return;
    }

    const files = event.dataTransfer.files;

    if (files.length > 1) {
      setImageError("Only one category image is allowed.");

      return;
    }

    handleImageSelection(files[0]);
  };

  // ========================================
  // ADD ATTRIBUTE
  // ========================================

  const addAttribute = () => {
    if (!selectedAttributeId) {
      return;
    }

    if (attributeMappings.length >= MAX_CATEGORY_ATTRIBUTES) {
      setLocalError("Maximum 50 attributes are allowed per category.");

      return;
    }

    const attribute = attributeMap.get(selectedAttributeId);

    if (!attribute) {
      return;
    }

    if (
      attributeMappings.some(
        (mapping) => mapping.attributeId === selectedAttributeId,
      )
    ) {
      return;
    }

    setAttributeMappings((previous) => [
      ...previous,

      {
        attributeId: String(attribute._id),

        isRequired: false,

        isFilterable: Boolean(attribute.isFilterable),

        isVariantAttribute: false,

        optionMode: "All",

        allowedOptions: [],

        sortOrder: String(previous.length),
      },
    ]);

    setSelectedAttributeId("");

    clearFieldError("categoryAttributes");

    setLocalError("");
  };

  // ========================================
  // UPDATE ATTRIBUTE MAPPING
  // ========================================

  const updateAttributeMapping = (attributeId, changes) => {
    setAttributeMappings((previous) =>
      previous.map((mapping) =>
        mapping.attributeId === attributeId
          ? {
              ...mapping,
              ...changes,
            }
          : mapping,
      ),
    );

    clearFieldError("categoryAttributes");

    setLocalError("");
  };


  // ========================================
  // REMOVE ATTRIBUTE MAPPING
  // ========================================

  const removeAttributeMapping = (attributeId) => {
    setAttributeMappings((previous) =>
      previous.filter((mapping) => mapping.attributeId !== attributeId),
    );

    clearFieldError("categoryAttributes");

    setLocalError("");
  };

  // ========================================
  // PARSE SEO KEYWORDS
  // ========================================

  const parseKeywords = () => [
    ...new Set(
      form.metaKeywords
        .split(",")
        .map((keyword) => keyword.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];

  // ========================================
  // VALIDATE COMPLETE CATEGORY FORM
  // ========================================

  const validateForm = () => {
    const errors = {};

    const name = form.categoryName.trim();

    const slug = form.categorySlug.trim();

    // Category name

    if (name.length < 2 || name.length > 100) {
      errors.categoryName = "Category name must contain 2–100 characters.";
    }

    // Category slug

    if (
      !slug ||
      slug.length > 150 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    ) {
      errors.categorySlug =
        "Enter a valid slug using lowercase letters, numbers and hyphens.";
    }

    // Description

    if (form.categoryDescription.trim().length > 2000) {
      errors.categoryDescription =
        "Description must not exceed 2000 characters.";
    }

    // Parent category

    if (form.parentCategory) {
      if (isTreeLoading || treeError) {
        errors.parentCategory =
          "Parent category information is unavailable. Please reload the hierarchy.";
      } else if (!selectedParent) {
        errors.parentCategory = "Selected parent category is unavailable.";
      } else if (categoryDepth > MAX_CATEGORY_DEPTH) {
        errors.parentCategory =
          "Maximum category hierarchy depth has been reached.";
      } else if (
        form.categoryStatus === "Active" &&
        selectedParent.hasInactiveAncestor
      ) {
        errors.parentCategory =
          "An active category cannot have an inactive parent or ancestor.";
      }
    }

    // Category status

    if (!["Active", "Inactive"].includes(form.categoryStatus)) {
      errors.categoryStatus = "Invalid category status.";
    }

    // Category sort order

    const sortOrder = Number(form.categorySortOrder);

    if (
      form.categorySortOrder.trim() === "" ||
      !Number.isSafeInteger(sortOrder) ||
      sortOrder < 0
    ) {
      errors.categorySortOrder = "Sort order must be a non-negative integer.";
    }

    // Image alternative text

    if (form.altText.trim().length > 200) {
      errors.altText = "Alternative text must not exceed 200 characters.";
    }

    // SEO title

    if (form.metaTitle.trim().length > 160) {
      errors.metaTitle = "Meta title must not exceed 160 characters.";
    }

    // SEO description

    if (form.metaDescription.trim().length > 320) {
      errors.metaDescription =
        "Meta description must not exceed 320 characters.";
    }

    // SEO keywords

    const keywords = parseKeywords();

    if (keywords.length > 30) {
      errors.metaKeywords = "Maximum 30 SEO keywords are allowed.";
    } else if (keywords.some((keyword) => keyword.length > 100)) {
      errors.metaKeywords = "Each keyword must not exceed 100 characters.";
    }

    // Attribute limits

    if (attributeMappings.length > MAX_CATEGORY_ATTRIBUTES) {
      errors.categoryAttributes = "Maximum 50 attributes are allowed.";
    } else if (variantAttributeCount > MAX_VARIANT_ATTRIBUTES) {
      errors.categoryAttributes = "Maximum 5 variant attributes are allowed.";
    }

    // Validate individual mappings

    for (const mapping of attributeMappings) {
      const attribute = attributeMap.get(mapping.attributeId);

      if (!attribute || attribute.attributeStatus !== "Active") {
        errors.categoryAttributes =
          "One or more selected attributes are unavailable or inactive.";

        break;
      }

      const attributeName = attribute.attributeName;

      const mappingSortOrder = Number(mapping.sortOrder);

      if (
        String(mapping.sortOrder).trim() === "" ||
        !Number.isSafeInteger(mappingSortOrder) ||
        mappingSortOrder < 0
      ) {
        errors.categoryAttributes = `Invalid sort order for ${attributeName}.`;

        break;
      }

      if (mapping.isFilterable && !attribute.isFilterable) {
        errors.categoryAttributes = `${attributeName} does not support filtering.`;

        break;
      }

      if (
        mapping.isVariantAttribute &&
        (!attribute.isVariantAttribute ||
          !VARIANT_ATTRIBUTE_TYPES.includes(attribute.attributeType))
      ) {
        errors.categoryAttributes = `${attributeName} cannot be used as a variant attribute.`;

        break;
      }

      if (OPTION_ATTRIBUTE_TYPES.includes(attribute.attributeType)) {
        const activeOptions = getActiveOptions(attribute);

        if (activeOptions.length === 0) {
          errors.categoryAttributes = `${attributeName} has no active options.`;

          break;
        }

        if (mapping.optionMode === "Custom") {
          if (mapping.allowedOptions.length === 0) {
            errors.categoryAttributes = `Select at least one option for ${attributeName}.`;

            break;
          }

          const activeValues = new Set(
            activeOptions.map((option) => option.value),
          );

          const invalidOption = mapping.allowedOptions.some(
            (value) => !activeValues.has(value),
          );

          if (invalidOption) {
            errors.categoryAttributes = `${attributeName} contains an unavailable option.`;

            break;
          }
        }
      }
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  };

  // ========================================
  // PREPARE BACKEND PAYLOAD
  // ========================================

  const buildCategoryData = () => ({
    categoryName: form.categoryName.trim(),

    categorySlug: form.categorySlug.trim(),

    categoryDescription: form.categoryDescription.trim(),

    parentCategory: form.parentCategory || null,

    categoryStatus: form.categoryStatus,

    categorySortOrder: Number(form.categorySortOrder),

    categoryFeatured: form.categoryFeatured,

    categoryAttributes: attributeMappings.map((mapping) => ({
      attributeId: mapping.attributeId,

      isRequired: mapping.isRequired,

      isFilterable: mapping.isFilterable,

      isVariantAttribute: mapping.isVariantAttribute,

      allowedOptions:
        mapping.optionMode === "Custom" ? mapping.allowedOptions : [],

      sortOrder: Number(mapping.sortOrder),
    })),

    categorySEO: {
      metaTitle: form.metaTitle.trim(),

      metaDescription: form.metaDescription.trim(),

      metaKeywords: parseKeywords(),
    },

    ...(image && {
      altText: form.altText.trim() || form.categoryName.trim(),
    }),
  });

  // ========================================
  // SUBMIT CATEGORY
  // ========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitLockRef.current || isBusy) {
      return;
    }

    setLocalError("");

    dispatch(clearCreateCategoryState());

    if (!validateForm()) {
      setLocalError(
        "Please correct the highlighted fields before creating the category.",
      );

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      return;
    }

    submitLockRef.current = true;

    try {
      const categoryData = buildCategoryData();

      const response = await dispatch(
        createCategory({
          categoryData,
          image,
        }),
      ).unwrap();

      if (!mountedRef.current) {
        return;
      }

      const categoryId = response.data?._id;

      if (categoryId) {
        navigate(`/admin/categories/${categoryId}`, {
          replace: true,

          state: {
            successMessage:
              response.message || "Category created successfully.",
          },
        });
      } else {
        navigate("/admin/categories", {
          replace: true,
        });
      }
    } catch (error) {
      if (mountedRef.current) {
        setLocalError(error?.message || "Unable to create category.");

        window.scrollTo({
          top: 0,
          behavior: "smooth",
        });
      }
    } finally {
      submitLockRef.current = false;
    }
  };

  // ========================================
  // CANCEL CREATION
  // ========================================

  const handleCancel = () => {
    if (submitLockRef.current || isCreatingCategory) {
      return;
    }

    navigate("/admin/categories");
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="ad-cat-page">
      {/* BACK NAVIGATION */}

      <Link
        to="/admin/categories"
        className="ad-cat-back"
        aria-disabled={isCreatingCategory}
        onClick={(event) => {
          if (submitLockRef.current) {
            event.preventDefault();
          }
        }}>
        <ArrowLeft size={17} />
        Back to Categories
      </Link>

      {/* PAGE HEADER */}

      <div className="ad-cat-header">
        <div>
          <h1>Create Category</h1>

          <p>
            Create a new product category and configure its hierarchy,
            attributes and settings.
          </p>
        </div>
      </div>

      {/* MAIN FORM */}

      <form className="ad-cat-form" onSubmit={handleSubmit} noValidate>
        <ErrorMessage
          message={createCategoryError || localError}
          errors={createCategoryValidationErrors}
        />

        {/* =================================
            SECTION 1 — BASIC INFORMATION
        ================================= */}

        <section className="ad-cat-form-section">
          <SectionHeading
            title="Basic Information"
            description="Provide the category name, URL slug and description."
            icon={FileText}
          />

          <div className="ad-cat-form-grid">
            {/* CATEGORY NAME */}

            <div className="ad-cat-field">
              <label htmlFor="category-name">
                Category Name <span className="ad-cat-required">*</span>
              </label>

              <input
                id="category-name"
                type="text"
                value={form.categoryName}
                placeholder="e.g. Men's Clothing"
                maxLength={100}
                required
                disabled={isCreatingCategory}
                aria-invalid={Boolean(fieldErrors.categoryName)}
                onChange={(event) => handleNameChange(event.target.value)}
              />

              {fieldErrors.categoryName ? (
                <span className="ad-cat-field-error">
                  {fieldErrors.categoryName}
                </span>
              ) : (
                <small>
                  {form.categoryName.length}
                  /100 characters
                </small>
              )}
            </div>

            {/* CATEGORY SLUG */}

            <div className="ad-cat-field">
              <label htmlFor="category-slug">
                Category Slug <span className="ad-cat-required">*</span>
              </label>

              <input
                id="category-slug"
                type="text"
                value={form.categorySlug}
                placeholder="mens-clothing"
                maxLength={150}
                required
                disabled={isCreatingCategory}
                aria-invalid={Boolean(fieldErrors.categorySlug)}
                onChange={(event) => handleSlugChange(event.target.value)}
              />

              {fieldErrors.categorySlug ? (
                <span className="ad-cat-field-error">
                  {fieldErrors.categorySlug}
                </span>
              ) : (
                <small>
                  Automatically generated from the category name.
                  <button
                    type="button"
                    disabled={isCreatingCategory}
                    onClick={regenerateSlug}>
                    Regenerate
                  </button>
                </small>
              )}
            </div>

            {/* CATEGORY DESCRIPTION */}

            <div className="ad-cat-field ad-cat-full-width">
              <label htmlFor="category-description">Category Description</label>

              <textarea
                id="category-description"
                rows={5}
                value={form.categoryDescription}
                placeholder="Describe this product category..."
                maxLength={2000}
                disabled={isCreatingCategory}
                aria-invalid={Boolean(fieldErrors.categoryDescription)}
                onChange={(event) =>
                  updateField("categoryDescription", event.target.value)
                }
              />

              {fieldErrors.categoryDescription ? (
                <span className="ad-cat-field-error">
                  {fieldErrors.categoryDescription}
                </span>
              ) : (
                <small>
                  {form.categoryDescription.length}
                  /2000 characters
                </small>
              )}
            </div>
          </div>
        </section>

        {/* =================================
            SECTION 2 — CATEGORY HIERARCHY
        ================================= */}

        <section className="ad-cat-form-section">
          <SectionHeading
            title="Category Hierarchy"
            description="Create a root category or assign an existing parent category."
            icon={FolderTree}
          />

          <div className="ad-cat-form-grid">
            <div className="ad-cat-field ad-cat-full-width">
              <label htmlFor="parent-category">Parent Category</label>

              <select
                id="parent-category"
                value={form.parentCategory}
                disabled={isCreatingCategory}
                aria-invalid={Boolean(fieldErrors.parentCategory)}
                onChange={(event) =>
                  updateField("parentCategory", event.target.value)
                }>
                <option value="">None — Root Category</option>

                {parentOptions.map((category) => {
                  const depthLimit = category.depth >= MAX_CATEGORY_DEPTH;

                  const inactiveBlocked =
                    form.categoryStatus === "Active" &&
                    category.hasInactiveAncestor;

                  return (
                    <option
                      key={category._id}
                      value={category._id}
                      disabled={
                        depthLimit ||
                        inactiveBlocked ||
                        isTreeLoading ||
                        Boolean(treeError)
                      }>
                      {"— ".repeat(category.depth)}

                      {category.categoryName}

                      {category.categoryStatus === "Inactive" && " (Inactive)"}

                      {depthLimit && " (Maximum depth)"}
                    </option>
                  );
                })}

                {form.parentCategory && !selectedParent && (
                  <option value={form.parentCategory} disabled>
                    Selected parent unavailable
                  </option>
                )}
              </select>

              {fieldErrors.parentCategory && (
                <span className="ad-cat-field-error">
                  {fieldErrors.parentCategory}
                </span>
              )}

              {isTreeLoading && <small>Loading category hierarchy...</small>}

              {treeError && (
                <div className="ad-cat-alert ad-cat-alert-warning">
                  <AlertCircle size={17} />

                  <div>
                    <p>{treeError}</p>

                    <button
                      type="button"
                      className="ad-cat-secondary-btn"
                      disabled={isCreatingCategory}
                      onClick={() => dispatch(getCategoryTree())}>
                      <RefreshCw size={15} />
                      Retry
                    </button>
                  </div>
                </div>
              )}

              {unmatchedCategories.length > 0 && (
                <small>
                  Categories with incomplete parent hierarchy are excluded from
                  parent selection.
                </small>
              )}

              <small>Leave this field empty to create a root category.</small>
            </div>

            {/* HIERARCHY PREVIEW */}

            <div className="ad-cat-field ad-cat-full-width">
              <label>Hierarchy Preview</label>

              <div className="ad-cat-breadcrumb">
                <FolderTree size={16} />

                {selectedParent?.path.map((category) => (
                  <span
                    key={category._id}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                    }}>
                    {category.categoryName}

                    <ChevronRight size={14} />
                  </span>
                ))}

                <strong>{form.categoryName.trim() || "New Category"}</strong>
              </div>

              <small>
                {categoryDepth === 0
                  ? "Root category"
                  : `Subcategory depth: ${categoryDepth} of ${MAX_CATEGORY_DEPTH}`}
              </small>
            </div>
          </div>
        </section>

        {/* =================================
            SECTION 3 — CATEGORY IMAGE
        ================================= */}

        <section className="ad-cat-form-section">
          <SectionHeading
            title="Category Image"
            description="Upload an image representing this category."
            icon={ImageIcon}
          />

          <div className="ad-cat-form-grid">
            <div className="ad-cat-field ad-cat-full-width">
              <input
                ref={imageInputRef}
                type="file"
                accept={ALLOWED_IMAGE_TYPES.join(",")}
                hidden
                disabled={isBusy}
                onChange={(event) => {
                  const file = event.target.files?.[0];

                  event.target.value = "";

                  handleImageSelection(file);
                }}
              />

              <div
                className={`ad-cat-image-upload ${
                  isDragging ? "ad-cat-drag-active" : ""
                }`}
                onDragOver={(event) => {
                  event.preventDefault();

                  if (!isBusy) {
                    setIsDragging(true);
                  }
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleImageDrop}>
                {isValidatingImage ? (
                  <>
                    <LoaderCircle size={32} className="ad-cat-spinner" />

                    <p>Validating image...</p>
                  </>
                ) : image && imagePreview ? (
                  <>
                    <div className="ad-cat-image-preview">
                      <img src={imagePreview} alt="Category preview" />

                      <button
                        type="button"
                        className="ad-cat-image-remove"
                        aria-label="Remove image"
                        disabled={isCreatingCategory}
                        onClick={removeImage}>
                        <X size={17} />
                      </button>
                    </div>

                    <h3
                      style={{
                        overflowWrap: "anywhere",
                      }}>
                      {image.name}
                    </h3>

                    <p>
                      {imageDimensions?.width}
                      {" × "}
                      {imageDimensions?.height}
                      {" px · "}
                      {(image.size / 1024).toFixed(1)} KB
                    </p>

                    <button
                      type="button"
                      className="ad-cat-secondary-btn"
                      disabled={isBusy}
                      onClick={() => imageInputRef.current?.click()}>
                      Change Image
                    </button>
                  </>
                ) : (
                  <>
                    <div className="ad-cat-upload-icon">
                      <UploadCloud size={28} />
                    </div>

                    <h3>Upload Category Image</h3>

                    <p>Drag and drop your image here or browse files.</p>

                    <button
                      type="button"
                      className="ad-cat-secondary-btn"
                      disabled={isBusy}
                      onClick={() => imageInputRef.current?.click()}>
                      Browse Image
                    </button>
                  </>
                )}

                <small>
                  JPG, PNG, WebP or AVIF · Maximum 5 MB · Minimum 300 × 300 px
                </small>
              </div>

              {imageError && <ErrorMessage message={imageError} />}
            </div>

            {/* IMAGE ALT TEXT */}

            <div className="ad-cat-field ad-cat-full-width">
              <label htmlFor="category-image-alt">Image Alternative Text</label>

              <input
                id="category-image-alt"
                type="text"
                value={form.altText}
                placeholder={form.categoryName || "Describe the category image"}
                maxLength={200}
                disabled={!image || isCreatingCategory}
                aria-invalid={Boolean(fieldErrors.altText)}
                onChange={(event) => updateField("altText", event.target.value)}
              />

              {fieldErrors.altText ? (
                <span className="ad-cat-field-error">
                  {fieldErrors.altText}
                </span>
              ) : (
                <small>Defaults to the category name when left empty.</small>
              )}
            </div>
          </div>
        </section>

        {/* =================================
            SECTION 4 — ATTRIBUTES
        ================================= */}

        <section className="ad-cat-form-section">
          <SectionHeading
            title="Attribute Configuration"
            description="Assign global attributes and configure their behavior for this category."
            icon={SlidersHorizontal}
          />

          <div className="ad-cat-alert ad-cat-alert-info">
            <Info size={19} />

            <div>
              <p>Attributes are assigned independently to each category.</p>

              <p>Parent category attributes are not automatically inherited.</p>
            </div>
          </div>

          {/* ATTRIBUTE COUNTS */}

          <div
            className="ad-cat-attribute-flags"
            style={{
              margin: "18px 0",
            }}>
            <span className="ad-cat-attribute-flag">
              {attributeMappings.length}
              /50 Attributes
            </span>

            <span className="ad-cat-attribute-flag">
              {variantAttributeCount}
              /5 Variant Attributes
            </span>
          </div>

          {/* GLOBAL ATTRIBUTE SELECTOR */}

          <div className="ad-cat-form-grid">
            <div className="ad-cat-field">
              <label htmlFor="global-attribute">Select Global Attribute</label>

              <select
                id="global-attribute"
                value={selectedAttributeId}
                disabled={
                  isAttributesLoading ||
                  Boolean(attributesError) ||
                  isCreatingCategory ||
                  attributeMappings.length >= MAX_CATEGORY_ATTRIBUTES
                }
                onChange={(event) =>
                  setSelectedAttributeId(event.target.value)
                }>
                <option value="">
                  {isAttributesLoading
                    ? "Loading attributes..."
                    : "Choose an attribute"}
                </option>

                {availableAttributes.map((attribute) => (
                  <option key={attribute._id} value={attribute._id}>
                    {attribute.attributeName}

                    {" ("}

                    {attribute.attributeType}

                    {")"}
                  </option>
                ))}
              </select>
            </div>

            <div className="ad-cat-field">
              <label>Add to Category</label>

              <button
                type="button"
                className="ad-cat-secondary-btn"
                disabled={
                  !selectedAttributeId ||
                  isCreatingCategory ||
                  isAttributesLoading ||
                  Boolean(attributesError) ||
                  attributeMappings.length >= MAX_CATEGORY_ATTRIBUTES
                }
                onClick={addAttribute}>
                <Plus size={17} />
                Add Attribute
              </button>
            </div>
          </div>

          {/* ATTRIBUTE FETCH ERROR */}

          {attributesError && (
            <div
              style={{
                marginTop: "15px",
              }}>
              <ErrorMessage message={attributesError} />

              <button
                type="button"
                className="ad-cat-secondary-btn"
                style={{
                  marginTop: "10px",
                }}
                disabled={isCreatingCategory}
                onClick={() =>
                  setAttributeReloadKey((previous) => previous + 1)
                }>
                <RefreshCw size={15} />
                Reload Attributes
              </button>
            </div>
          )}

          {/* NO GLOBAL ATTRIBUTES */}

          {!isAttributesLoading &&
            !attributesError &&
            globalAttributes.length === 0 && (
              <div
                className="ad-cat-alert ad-cat-alert-warning"
                style={{
                  marginTop: "15px",
                }}>
                <AlertCircle size={18} />

                <div>
                  <p>No active global attributes found.</p>

                  <Link
                    to="/admin/attributes/create"
                    target="_blank"
                    rel="noopener noreferrer">
                    Create an attribute
                  </Link>

                  {" · "}

                  <button
                    type="button"
                    disabled={isCreatingCategory}
                    onClick={() =>
                      setAttributeReloadKey((previous) => previous + 1)
                    }>
                    Reload
                  </button>
                </div>
              </div>
            )}

          {/* ATTRIBUTE VALIDATION ERROR */}

          {fieldErrors.categoryAttributes && (
            <div
              style={{
                marginTop: "15px",
              }}>
              <ErrorMessage message={fieldErrors.categoryAttributes} />
            </div>
          )}

          {/* CONFIGURED ATTRIBUTE LIST */}

          <div
            className="ad-cat-attribute-list"
            style={{
              marginTop: "20px",
            }}>
            {attributeMappings.length === 0 ? (
              <div className="ad-cat-alert ad-cat-alert-info">
                <Info size={17} />

                <p>
                  No attributes assigned yet. You can add attributes now or
                  configure them after creating the category.
                </p>
              </div>
            ) : (
              attributeMappings.map((mapping) => {
                const attribute = attributeMap.get(mapping.attributeId);

                if (!attribute) {
                  return (
                    <div
                      key={mapping.attributeId}
                      className="ad-cat-alert ad-cat-alert-warning">
                      <AlertCircle size={17} />

                      <div>
                        <p>This attribute is no longer available.</p>

                        <button
                          type="button"
                          className="ad-cat-secondary-btn"
                          disabled={isCreatingCategory}
                          onClick={() =>
                            removeAttributeMapping(mapping.attributeId)
                          }>
                          Remove Attribute
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <AttributeConfiguration
                    key={mapping.attributeId}
                    attribute={attribute}
                    mapping={mapping}
                    disabled={isCreatingCategory}
                    variantLimitReached={
                      variantAttributeCount >= MAX_VARIANT_ATTRIBUTES
                    }
                    onChange={(changes) =>
                      updateAttributeMapping(mapping.attributeId, changes)
                    }
                    onRemove={() => removeAttributeMapping(mapping.attributeId)}
                  />
                );
              })
            )}
          </div>
        </section>

        {/* =================================
            SECTION 5 — SEO AND SETTINGS
        ================================= */}

        <section className="ad-cat-form-section">
          <SectionHeading
            title="SEO & Settings"
            description="Configure category visibility, display order and search engine information."
            icon={Settings}
          />

          <div className="ad-cat-form-grid">
            {/* CATEGORY STATUS */}

            <div className="ad-cat-field">
              <label htmlFor="category-status">
                Category Status <span className="ad-cat-required">*</span>
              </label>

              <select
                id="category-status"
                value={form.categoryStatus}
                disabled={isCreatingCategory}
                aria-invalid={Boolean(fieldErrors.categoryStatus)}
                onChange={(event) =>
                  updateField("categoryStatus", event.target.value)
                }>
                <option value="Active">Active</option>

                <option value="Inactive">Inactive</option>
              </select>

              {fieldErrors.categoryStatus ? (
                <span className="ad-cat-field-error">
                  {fieldErrors.categoryStatus}
                </span>
              ) : (
                <small>
                  Inactive categories should not appear in the customer catalog.
                </small>
              )}
            </div>

            {/* CATEGORY SORT ORDER */}

            <div className="ad-cat-field">
              <label htmlFor="category-sort-order">Sort Order</label>

              <input
                id="category-sort-order"
                type="number"
                min="0"
                step="1"
                value={form.categorySortOrder}
                disabled={isCreatingCategory}
                aria-invalid={Boolean(fieldErrors.categorySortOrder)}
                onChange={(event) =>
                  updateField("categorySortOrder", event.target.value)
                }
              />

              {fieldErrors.categorySortOrder ? (
                <span className="ad-cat-field-error">
                  {fieldErrors.categorySortOrder}
                </span>
              ) : (
                <small>
                  Lower values appear first in the category display order.
                </small>
              )}
            </div>

            {/* FEATURED CATEGORY */}

            <div className="ad-cat-full-width">
              <label className="ad-cat-checkbox-card">
                <input
                  type="checkbox"
                  checked={form.categoryFeatured}
                  disabled={isCreatingCategory}
                  onChange={(event) =>
                    updateField("categoryFeatured", event.target.checked)
                  }
                />

                <div>
                  <strong>Featured Category</strong>

                  <small>
                    Mark this category for featured category sections on the
                    storefront.
                  </small>
                </div>
              </label>
            </div>

            {/* SEO META TITLE */}

            <div className="ad-cat-field ad-cat-full-width">
              <label htmlFor="category-meta-title">Meta Title</label>

              <input
                id="category-meta-title"
                type="text"
                value={form.metaTitle}
                placeholder={form.categoryName || "SEO page title"}
                maxLength={160}
                disabled={isCreatingCategory}
                aria-invalid={Boolean(fieldErrors.metaTitle)}
                onChange={(event) =>
                  updateField("metaTitle", event.target.value)
                }
              />

              {fieldErrors.metaTitle ? (
                <span className="ad-cat-field-error">
                  {fieldErrors.metaTitle}
                </span>
              ) : (
                <small>
                  {form.metaTitle.length}
                  /160 characters. Recommended: approximately 50–60 characters.
                </small>
              )}
            </div>

            {/* SEO META DESCRIPTION */}

            <div className="ad-cat-field ad-cat-full-width">
              <label htmlFor="category-meta-description">
                Meta Description
              </label>

              <textarea
                id="category-meta-description"
                rows={4}
                value={form.metaDescription}
                placeholder="Describe this category for search engines..."
                maxLength={320}
                disabled={isCreatingCategory}
                aria-invalid={Boolean(fieldErrors.metaDescription)}
                onChange={(event) =>
                  updateField("metaDescription", event.target.value)
                }
              />

              {fieldErrors.metaDescription ? (
                <span className="ad-cat-field-error">
                  {fieldErrors.metaDescription}
                </span>
              ) : (
                <small>
                  {form.metaDescription.length}
                  /320 characters. Recommended: approximately 150–160
                  characters.
                </small>
              )}
            </div>

            {/* SEO KEYWORDS */}

            <div className="ad-cat-field ad-cat-full-width">
              <label htmlFor="category-meta-keywords">Meta Keywords</label>

              <textarea
                id="category-meta-keywords"
                rows={3}
                value={form.metaKeywords}
                placeholder="men clothing, fashion, shirts, jeans"
                maxLength={3030}
                disabled={isCreatingCategory}
                aria-invalid={Boolean(fieldErrors.metaKeywords)}
                onChange={(event) =>
                  updateField("metaKeywords", event.target.value)
                }
              />

              {fieldErrors.metaKeywords ? (
                <span className="ad-cat-field-error">
                  {fieldErrors.metaKeywords}
                </span>
              ) : (
                <small>
                  Separate keywords using commas. Maximum 30 unique keywords.
                </small>
              )}

              {parseKeywords().length > 0 && (
                <div className="ad-cat-options">
                  {parseKeywords().map((keyword) => (
                    <span key={keyword} className="ad-cat-option">
                      {keyword}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* =================================
            FORM ACTIONS
        ================================= */}

        <div className="ad-cat-form-actions">
          <button
            type="button"
            className="ad-cat-secondary-btn"
            disabled={isCreatingCategory}
            onClick={handleCancel}>
            Cancel
          </button>

          <button
            type="submit"
            className="ad-cat-primary-btn"
            disabled={isBusy}>
            {isCreatingCategory ? (
              <>
                <LoaderCircle size={18} className="ad-cat-spinner" />
                Creating Category...
              </>
            ) : (
              <>
                <Save size={18} />
                Create Category
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateCategory;
