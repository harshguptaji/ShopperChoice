import { useEffect, useRef, useState } from "react";

import { Link, useParams, useLocation } from "react-router";

import { useDispatch, useSelector } from "react-redux";

import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  FolderTree,
  Folder,
  Layers,
  Package,
  Pencil,
  Plus,
  Trash2,
  Image as ImageIcon,
  UploadCloud,
  Settings,
  SlidersHorizontal,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Info,
  X,
  Save,
  Star,
} from "lucide-react";

import {
  getCategoryById,
  editCategory,
  updateCategoryStatus,
  addCategoryAttributes,
  editCategoryAttribute,
  removeCategoryAttribute,
  updateCategoryAttributeOptions,
  uploadCategoryImage,
  updateCategoryImageAltText,
  deleteCategoryImage,
  clearSelectedCategory,
  clearUpdateCategoryState,
} from "../../../features/admin/categories/adminCategorySlice";

import { getAllAttributesAPI } from "../../../features/admin/attributes/adminAttributeAPI";

import "../../styling/Categories.css";

// ==========================================
// CONSTANTS
// ==========================================

const OPTION_TYPES = ["Select", "MultiSelect", "Color"];

const VARIANT_TYPES = ["Select", "Color", "Number", "Boolean"];

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const getId = (value) => String(value?._id || value || "");

const getActiveOptions = (attribute) =>
  (attribute?.attributeOptions || [])
    .filter((option) => option.isActive !== false)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
};

const parseKeywords = (value = "") => [
  ...new Set(
    value
      .split(",")
      .map((keyword) => keyword.trim().toLowerCase())
      .filter(Boolean),
  ),
];

const isValidSortOrder = (value) =>
  String(value).trim() !== "" &&
  Number.isSafeInteger(Number(value)) &&
  Number(value) >= 0;

// ==========================================
// FETCH GLOBAL ATTRIBUTES
// ==========================================

const fetchGlobalAttributes = async () => {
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
// IMAGE VALIDATION
// ==========================================

const validateImage = async (file) => {
  if (!file) {
    throw new Error("Please select an image.");
  }

  if (!IMAGE_TYPES.includes(file.type)) {
    throw new Error("Only JPG, PNG, WebP and AVIF images are allowed.");
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Image size must not exceed 5 MB.");
  }

  const url = URL.createObjectURL(file);

  try {
    const dimensions = await new Promise((resolve, reject) => {
      const image = new window.Image();

      image.onload = () =>
        resolve({
          width: image.naturalWidth,
          height: image.naturalHeight,
        });

      image.onerror = () => reject(new Error("Unable to read selected image."));

      image.src = url;
    });

    if (dimensions.width < 300 || dimensions.height < 300) {
      throw new Error("Image must be at least 300 × 300 pixels.");
    }

    if (dimensions.width * dimensions.height > 25000000) {
      throw new Error("Image must not exceed 25 megapixels.");
    }

    return dimensions;
  } finally {
    URL.revokeObjectURL(url);
  }
};

// ==========================================
// ALERT COMPONENT
// ==========================================

const Alert = ({ type = "error", message, errors = [] }) => {
  if (!message && !errors.length) {
    return null;
  }

  const Icon =
    type === "success" ? CheckCircle2 : type === "info" ? Info : AlertCircle;

  return (
    <div
      className={`ad-cat-alert ad-cat-alert-${type}`}
      role={type === "error" ? "alert" : "status"}>
      <Icon size={19} />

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
// STATUS BADGE
// ==========================================

const StatusBadge = ({ status }) => (
  <span
    className={`ad-cat-status ${
      status === "Active" ? "ad-cat-status-active" : "ad-cat-status-inactive"
    }`}>
    <span className="ad-cat-status-dot" />

    {status}
  </span>
);

// ==========================================
// DETAIL ITEM
// ==========================================

const DetailItem = ({ label, children }) => (
  <div className="ad-cat-detail-item">
    <span>{label}</span>

    <strong>{children ?? "—"}</strong>
  </div>
);

// ==========================================
// SECTION HEADING
// ==========================================

const SectionHeading = ({ title, description, children }) => (
  <div className="ad-cat-section-heading">
    <div>
      <h2>{title}</h2>

      {description && <p>{description}</p>}
    </div>

    {children}
  </div>
);

// ==========================================
// STATISTICS CARD
// ==========================================

const StatCard = ({ title, value, icon: Icon, description }) => (
  <div className="ad-cat-stat-card">
    <div className="ad-cat-stat-top">
      <span>{title}</span>

      <div className="ad-cat-stat-icon ad-cat-stat-primary">
        <Icon size={20} />
      </div>
    </div>

    <strong>{value}</strong>

    <small>{description}</small>
  </div>
);

// ==========================================
// ATTRIBUTE OPTION DISPLAY
// ==========================================

const OptionChip = ({
  option,
  selected = false,
  onClick,
  disabled = false,
}) => {
  const className = `ad-cat-option ${selected ? "ad-cat-option-selected" : ""}`;

  const content = (
    <>
      {option.colorCode && (
        <span
          className="ad-cat-color-preview"
          style={{
            backgroundColor: option.colorCode,
          }}
        />
      )}

      {option.label || option.value}
    </>
  );

  if (!onClick) {
    return <span className={className}>{content}</span>;
  }

  return (
    <button
      type="button"
      className={className}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}>
      {content}
    </button>
  );
};

// ==========================================
// CENTERED NATIVE MODAL
// ==========================================

const Modal = ({
  title,
  description,
  children,
  onClose,
  onSubmit,
  busy,
  error,
  errors = [],
  submitLabel = "Save Changes",
  danger = false,
  size = "",
  submitDisabled = false,
}) => {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={`ad-cat-modal ${size ? `ad-cat-modal-${size}` : ""}`}
      aria-labelledby="category-modal-title"
      onCancel={(event) => {
        event.preventDefault();

        if (!busy) {
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}>
      <form
        className="ad-cat-modal-form"
        onSubmit={(event) => {
          event.preventDefault();

          if (!busy && !submitDisabled) {
            onSubmit();
          }
        }}
        noValidate>
        <div className="ad-cat-modal-header">
          <div>
            <h2 id="category-modal-title">{title}</h2>

            <p>{description}</p>
          </div>

          <button
            type="button"
            className="ad-cat-modal-close"
            aria-label="Close popup"
            disabled={busy}
            onClick={onClose}>
            <X size={19} />
          </button>
        </div>

        <div className="ad-cat-modal-body">
          <Alert message={error} errors={errors} />

          {children}
        </div>

        <div className="ad-cat-modal-footer">
          <button
            type="button"
            className="ad-cat-secondary-btn"
            disabled={busy}
            onClick={onClose}>
            Cancel
          </button>

          <button
            type="submit"
            className={danger ? "ad-cat-danger-btn" : "ad-cat-primary-btn"}
            disabled={busy || submitDisabled}>
            {busy ? (
              <>
                <LoaderCircle size={17} className="ad-cat-spinner" />
                Processing...
              </>
            ) : (
              <>
                {danger ? <Trash2 size={17} /> : <Save size={17} />}

                {submitLabel}
              </>
            )}
          </button>
        </div>
      </form>
    </dialog>
  );
};

// ==========================================
// ATTRIBUTE MAPPING FORM
// ==========================================

const AttributeMappingForm = ({
  attribute,
  form,
  onChange,
  disabled,
  variantLimitReached,
  optionsOnly = false,
}) => {
  if (!attribute) return null;

  const supportsOptions = OPTION_TYPES.includes(attribute.attributeType);

  const supportsVariant =
    attribute.isVariantAttribute &&
    VARIANT_TYPES.includes(attribute.attributeType);

  const activeOptions = getActiveOptions(attribute);

  const toggleOption = (value) => {
    onChange({
      allowedOptions: form.allowedOptions.includes(value)
        ? form.allowedOptions.filter((option) => option !== value)
        : [...form.allowedOptions, value],
    });
  };

  return (
    <div className="ad-cat-form">
      {!optionsOnly && (
        <div className="ad-cat-checkbox-group">
          <label className="ad-cat-checkbox-card">
            <input
              type="checkbox"
              checked={form.isRequired}
              disabled={disabled}
              onChange={(event) =>
                onChange({
                  isRequired: event.target.checked,
                })
              }
            />

            <div>
              <strong>Required</strong>

              <small>Required when publishing a product. Existing product dependencies are checked by the server.</small>
            </div>
          </label>

          <label className="ad-cat-checkbox-card">
            <input
              type="checkbox"
              checked={form.isFilterable}
              disabled={disabled || !attribute.isFilterable}
              onChange={(event) =>
                onChange({
                  isFilterable: event.target.checked,
                })
              }
            />

            <div>
              <strong>Filterable</strong>

              <small>Available as a customer product filter.</small>
            </div>
          </label>

          <label className="ad-cat-checkbox-card">
            <input
              type="checkbox"
              checked={form.isVariantAttribute}
              disabled={
                disabled ||
                !supportsVariant ||
                (variantLimitReached && !form.isVariantAttribute)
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
                {supportsVariant
                  ? "Allow products to use this attribute as a variant dimension; it may also be a common attribute."
                  : "This attribute does not support variants."}
              </small>
            </div>
          </label>

          <div className="ad-cat-field">
            <label htmlFor="mapping-sort-order">Sort Order</label>

            <input
              id="mapping-sort-order"
              type="number"
              min="0"
              step="1"
              value={form.sortOrder}
              disabled={disabled}
              onChange={(event) =>
                onChange({
                  sortOrder: event.target.value,
                })
              }
            />
          </div>
        </div>
      )}

      {supportsOptions && (
        <div className="ad-cat-field">
          <label>Allowed Options</label>

          <div className="ad-cat-option-mode">
            <label>
              <input
                type="radio"
                name="category-option-mode"
                checked={form.optionMode === "All"}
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
                name="category-option-mode"
                checked={form.optionMode === "Custom"}
                disabled={disabled}
                onChange={() =>
                  onChange({
                    optionMode: "Custom",
                    allowedOptions: activeOptions.map((option) => option.value),
                  })
                }
              />
              Custom Options
            </label>
          </div>

          {form.optionMode === "Custom" && (
            <>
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
                {form.allowedOptions.length}
                {" of "}
                {activeOptions.length}
                {" options selected"}
              </small>
            </>
          )}

          <div className="ad-cat-options">
            {activeOptions.map((option) => (
              <OptionChip
                key={option.value}
                option={option}
                selected={
                  form.optionMode === "All" ||
                  form.allowedOptions.includes(option.value)
                }
                disabled={disabled || form.optionMode === "All"}
                onClick={() => toggleOption(option.value)}
              />
            ))}
          </div>

          {form.optionMode === "All" && (
            <small>
              All current and future active global options are available.
            </small>
          )}

          {form.optionMode === "Custom" && !form.allowedOptions.length && (
            <span className="ad-cat-field-error">
              Select at least one option.
            </span>
          )}

          {form.optionMode === "Custom" && form.allowedOptions.filter((value) => !activeOptions.some((option) => option.value === value)).map((value) => (
            <div key={value} className="ad-cat-attribute-actions">
              <small>Unavailable option: {value}</small>
              <button type="button" className="ad-cat-secondary-btn" disabled={disabled} onClick={() => toggleOption(value)}>Remove</button>
            </div>
          ))}

          {activeOptions.length === 0 && (
            <Alert
              type="warning"
              message="This global attribute has no active options."
            />
          )}
        </div>
      )}
    </div>
  );
};

// ==========================================
// MAIN CATEGORY DETAILS COMPONENT
// ==========================================

const CategoryDetails = () => {
  const { id: categoryId } = useParams();

  const location = useLocation();

  const dispatch = useDispatch();

  const {
    selectedCategory,
    selectedCategoryId,
    isCategoryDetailsLoading,
    categoryDetailsError,
    isUpdatingCategory,
    needsDetailsRefresh,
  } = useSelector((state) => state.adminCategory);

  const category = selectedCategoryId === categoryId ? selectedCategory : null;

  // ========================================
  // LOCAL STATE
  // ========================================

  const [modal, setModal] = useState(null);

  const [form, setForm] = useState({});

  const [modalError, setModalError] = useState("");

  const [modalValidationErrors, setModalValidationErrors] = useState([]);

  const [successMessage, setSuccessMessage] = useState(
    location.state?.successMessage || "",
  );

  const [warningMessage, setWarningMessage] = useState("");

  const [globalAttributes, setGlobalAttributes] = useState([]);

  const [isAttributesLoading, setIsAttributesLoading] = useState(false);

  const [attributesError, setAttributesError] = useState("");

  // ========================================
  // IMAGE STATE
  // ========================================

  const [imageFile, setImageFile] = useState(null);

  const [imagePreview, setImagePreview] = useState("");

  const [imageDimensions, setImageDimensions] = useState(null);

  const [isValidatingImage, setIsValidatingImage] = useState(false);

  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  const imageInputRef = useRef(null);

  const imageRequestRef = useRef(0);

  // ========================================
  // REQUEST PROTECTION
  // ========================================

  const mutationLockRef = useRef(false);

  const generationRef = useRef(0);

  const attributeRequestRef = useRef(0);

  const busy = isUpdatingCategory || isValidatingImage;

  // ========================================
  // FETCH CATEGORY DETAILS
  // ========================================

  useEffect(() => {
    generationRef.current += 1;

    setModal(null);
    setModalError("");
    setModalValidationErrors([]);
    setWarningMessage("");
    setSuccessMessage(location.state?.successMessage || "");

    setImageFile(null);
    setImageDimensions(null);
    setIsValidatingImage(false);

    dispatch(clearSelectedCategory());

    dispatch(clearUpdateCategoryState());

    dispatch(getCategoryById(categoryId));

    return () => {
      generationRef.current += 1;

      imageRequestRef.current += 1;

      attributeRequestRef.current += 1;

      dispatch(clearSelectedCategory());
    };
  }, [dispatch, categoryId]);

  // ========================================
  // REFETCH AFTER SUCCESSFUL MUTATIONS
  // ========================================

  useEffect(() => {
    if (needsDetailsRefresh && selectedCategoryId === categoryId) {
      dispatch(getCategoryById(categoryId));
    }
  }, [dispatch, needsDetailsRefresh, selectedCategoryId, categoryId]);

  // ========================================
  // IMAGE PREVIEW CLEANUP
  // ========================================

  useEffect(() => {
    if (!imageFile) {
      setImagePreview("");
      return;
    }

    const url = URL.createObjectURL(imageFile);

    setImagePreview(url);

    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  useEffect(() => {
    setImageLoadFailed(false);
  }, [category?.categoryImage?.url]);

  // ========================================
  // DERIVED VALUES
  // ========================================

  const mappings = category?.categoryAttributes || [];

  const sortedMappings = [...mappings].sort(
    (a, b) => (a.sortOrder || 0) - (b.sortOrder || 0),
  );

  const variantCount = mappings.filter(
    (mapping) => mapping.isVariantAttribute,
  ).length;

  const requiredCount = mappings.filter((mapping) => mapping.isRequired).length;

  const availableAttributes = globalAttributes.filter(
    (attribute) =>
      !mappings.some(
        (mapping) => getId(mapping.attributeId) === getId(attribute),
      ),
  );

  const selectedGlobalAttribute = globalAttributes.find(
    (attribute) => getId(attribute) === form.attributeId,
  );

  const modalAttribute = modal?.mapping?.attributeId || selectedGlobalAttribute;

  const hasImage = Boolean(category?.categoryImage?.publicId);

  const categoryDepth = category?.categoryAncestors?.length || 0;

  // ========================================
  // REFRESH CATEGORY
  // ========================================

  const refreshCategory = () => {
    dispatch(getCategoryById(categoryId));
  };

  // ========================================
  // UPDATE MODAL FORM
  // ========================================

  const updateForm = (changes) => {
    setForm((previous) => ({
      ...previous,
      ...changes,
    }));

    setModalError("");
    setModalValidationErrors([]);
  };

  // ========================================
  // OPEN / CLOSE MODALS
  // ========================================

  const openModal = (type, initialForm = {}, extra = {}) => {
    if (mutationLockRef.current || isUpdatingCategory) {
      return;
    }

    dispatch(clearUpdateCategoryState());

    setModalError("");
    setModalValidationErrors([]);

    setImageFile(null);
    setImageDimensions(null);

    setForm(initialForm);

    setModal({
      type,
      ...extra,
    });
  };

  const closeModal = () => {
    if (mutationLockRef.current || busy) {
      return;
    }

    imageRequestRef.current += 1;
    attributeRequestRef.current += 1;

    setModal(null);
    setForm({});

    setImageFile(null);
    setImageDimensions(null);

    setModalError("");
    setModalValidationErrors([]);

    dispatch(clearUpdateCategoryState());
  };

  // ========================================
  // EDIT BASIC INFORMATION
  // ========================================

  const openBasicEdit = () => {
    openModal("basic", {
      categoryName: category.categoryName,

      categoryDescription: category.categoryDescription || "",

      categorySortOrder: String(category.categorySortOrder ?? 0),

      categoryFeatured: Boolean(category.categoryFeatured),
    });
  };

  // ========================================
  // EDIT SEO
  // ========================================

  const openSEOEdit = () => {
    openModal("seo", {
      metaTitle: category.categorySEO?.metaTitle || "",

      metaDescription: category.categorySEO?.metaDescription || "",

      metaKeywords: (category.categorySEO?.metaKeywords || []).join(", "),
    });
  };

  // ========================================
  // STATUS MODAL
  // ========================================

  const openStatusModal = () => {
    openModal("status", {
      categoryStatus:
        category.categoryStatus === "Active" ? "Inactive" : "Active",
    });
  };

  // ========================================
  // LOAD ATTRIBUTES FOR ADD MODAL
  // ========================================

  const loadGlobalAttributes = async () => {
    const requestId = ++attributeRequestRef.current;

    setIsAttributesLoading(true);
    setAttributesError("");

    try {
      const attributes = await fetchGlobalAttributes();

      if (requestId === attributeRequestRef.current) {
        setGlobalAttributes(attributes);
      }
    } catch (error) {
      if (requestId === attributeRequestRef.current) {
        setAttributesError(
          error.message || "Unable to load global attributes.",
        );
      }
    } finally {
      if (requestId === attributeRequestRef.current) {
        setIsAttributesLoading(false);
      }
    }
  };

  // ========================================
  // ADD ATTRIBUTE MODAL
  // ========================================

  const openAddAttribute = () => {
    openModal("addAttribute", {
      attributeId: "",
      isRequired: false,
      isFilterable: false,
      isVariantAttribute: false,
      optionMode: "All",
      allowedOptions: [],
      sortOrder: String(mappings.length),
    });

    loadGlobalAttributes();
  };

  const selectGlobalAttribute = (id) => {
    const attribute = globalAttributes.find((item) => getId(item) === id);

    updateForm({
      attributeId: id,
      isRequired: false,
      isFilterable: Boolean(attribute?.isFilterable),
      isVariantAttribute: false,
      optionMode: "All",
      allowedOptions: [],
    });
  };

  // ========================================
  // EDIT ATTRIBUTE MODAL
  // ========================================

  const openEditAttribute = (mapping, optionsOnly = false) => {
    openModal(
      optionsOnly ? "attributeOptions" : "editAttribute",
      {
        attributeId: getId(mapping.attributeId),

        isRequired: Boolean(mapping.isRequired),

        isFilterable: Boolean(mapping.isFilterable),

        isVariantAttribute: Boolean(mapping.isVariantAttribute),

        optionMode: mapping.allowedOptions?.length ? "Custom" : "All",

        allowedOptions: [...(mapping.allowedOptions || [])],

        sortOrder: String(mapping.sortOrder ?? 0),
      },
      { mapping },
    );
  };

  // ========================================
  // IMAGE SELECTION
  // ========================================

  const handleImageSelection = async (file) => {
    if (!file || mutationLockRef.current) {
      return;
    }

    const requestId = ++imageRequestRef.current;

    setIsValidatingImage(true);
    setModalError("");

    setImageFile(null);
    setImageDimensions(null);

    try {
      const dimensions = await validateImage(file);

      if (requestId !== imageRequestRef.current) {
        return;
      }

      setImageFile(file);

      setImageDimensions(dimensions);
    } catch (error) {
      if (requestId === imageRequestRef.current) {
        setModalError(error.message);
      }
    } finally {
      if (requestId === imageRequestRef.current) {
        setIsValidatingImage(false);
      }
    }
  };

  // ========================================
  // VALIDATE ATTRIBUTE MAPPING
  // ========================================

  const validateMapping = (optionsOnly = false) => {
    const attribute = modalAttribute;

    if (!attribute?._id) {
      throw new Error("Please select a valid global attribute.");
    }

    if (attribute.attributeStatus !== "Active") {
      throw new Error("The selected global attribute is inactive.");
    }

    if (!optionsOnly) {
    if (!isValidSortOrder(form.sortOrder)) {
      throw new Error("Attribute sort order must be a non-negative integer.");
    }

    if (form.isFilterable && !attribute.isFilterable) {
      throw new Error("This global attribute does not support filtering.");
    }

    if (
      form.isVariantAttribute &&
      (!attribute.isVariantAttribute ||
        !VARIANT_TYPES.includes(attribute.attributeType))
    ) {
      throw new Error("This attribute cannot generate variants.");
    }

    const otherVariantCount = mappings.filter(
      (mapping) =>
        mapping.isVariantAttribute &&
        getId(mapping.attributeId) !== form.attributeId,
    ).length;

    if (form.isVariantAttribute && otherVariantCount >= 5) {
      throw new Error("Maximum 5 variant attributes are allowed.");
    }

    }

    if (OPTION_TYPES.includes(attribute.attributeType)) {
      const activeOptions = getActiveOptions(attribute);

      if (!activeOptions.length) {
        throw new Error("This attribute has no active options.");
      }

      if (form.optionMode === "Custom") {
        if (!form.allowedOptions.length) {
          throw new Error("Select at least one allowed option.");
        }

        const activeValues = new Set(
          activeOptions.map((option) => option.value),
        );

        if (form.allowedOptions.some((value) => !activeValues.has(value))) {
          throw new Error(
            "Remove inactive or unavailable options before saving.",
          );
        }
      }
    }

    return {
      isRequired: Boolean(form.isRequired),

      isFilterable: Boolean(form.isFilterable),

      isVariantAttribute: Boolean(form.isVariantAttribute),

      allowedOptions:
        OPTION_TYPES.includes(attribute.attributeType) &&
        form.optionMode === "Custom"
          ? form.allowedOptions
          : [],

      sortOrder: Number(form.sortOrder),
    };
  };

  // ========================================
  // COMMON MUTATION HANDLER
  // ========================================

  const runMutation = async (action) => {
    if (mutationLockRef.current) {
      return;
    }

    mutationLockRef.current = true;

    const generation = generationRef.current;

    setModalError("");
    setModalValidationErrors([]);

    setSuccessMessage("");
    setWarningMessage("");

    try {
      const response = await dispatch(action).unwrap();

      if (generation !== generationRef.current) {
        return;
      }

      setSuccessMessage(response.message || "Category updated successfully.");

      if (response.cleanupPending || response.data?.cleanupPending) {
        setWarningMessage(
          "The category was updated, but cleanup of the previous cloud image is pending.",
        );
      }

      imageRequestRef.current += 1;
      attributeRequestRef.current += 1;

      setModal(null);
      setForm({});

      setImageFile(null);
      setImageDimensions(null);

      // The Redux mutation marks
      // needsDetailsRefresh as true.
      // The effect above refetches
      // the populated category record.

      dispatch(clearUpdateCategoryState());
    } catch (error) {
      if (generation !== generationRef.current) {
        return;
      }

      setModalError(
        (typeof error === "string" ? error : error?.response?.data?.message || error?.message) ||
          "Unable to update category.",
      );

      setModalValidationErrors(
        Array.isArray(error?.response?.data?.errors) ? error.response.data.errors :
          Array.isArray(error?.errors) ? error.errors : [],
      );
    } finally {
      mutationLockRef.current = false;
    }
  };

  // ========================================
  // HANDLE MODAL SUBMISSION
  // ========================================

  const handleModalSubmit = async () => {
    if (!modal || busy || mutationLockRef.current) {
      return;
    }

    setModalError("");
    setModalValidationErrors([]);

    try {
      switch (modal.type) {
        // ==================================
        // BASIC INFORMATION
        // ==================================

        case "basic": {
          const name = form.categoryName.trim();

          const description = form.categoryDescription.trim();

          if (name.length < 2 || name.length > 100) {
            throw new Error("Category name must contain 2–100 characters.");
          }

          if (description.length > 2000) {
            throw new Error("Description must not exceed 2000 characters.");
          }

          if (!isValidSortOrder(form.categorySortOrder)) {
            throw new Error("Sort order must be a non-negative integer.");
          }

          await runMutation(
            editCategory({
              categoryId,

              categoryData: {
                categoryName: name,

                categoryDescription: description,

                categorySortOrder: Number(form.categorySortOrder),

                categoryFeatured: Boolean(form.categoryFeatured),
              },
            }),
          );

          break;
        }

        // ==================================
        // SEO
        // ==================================

        case "seo": {
          const metaTitle = form.metaTitle.trim();

          const metaDescription = form.metaDescription.trim();

          const metaKeywords = parseKeywords(form.metaKeywords);

          if (metaTitle.length > 160) {
            throw new Error("Meta title must not exceed 160 characters.");
          }

          if (metaDescription.length > 320) {
            throw new Error("Meta description must not exceed 320 characters.");
          }

          if (
            metaKeywords.length > 30 ||
            metaKeywords.some((keyword) => keyword.length > 100)
          ) {
            throw new Error(
              "Maximum 30 keywords, each containing up to 100 characters.",
            );
          }

          await runMutation(
            editCategory({
              categoryId,

              categoryData: {
                categorySEO: {
                  metaTitle,
                  metaDescription,
                  metaKeywords,
                },
              },
            }),
          );

          break;
        }

        // ==================================
        // STATUS
        // ==================================

        case "status": {
          await runMutation(
            updateCategoryStatus({
              categoryId,

              categoryStatus: form.categoryStatus,
            }),
          );

          break;
        }

        // ==================================
        // UPLOAD / REPLACE IMAGE
        // ==================================

        case "image": {
          if (!imageFile) {
            throw new Error("Please select an image.");
          }

          const altText = form.altText.trim() || category.categoryName;

          if (altText.length > 200) {
            throw new Error("Alternative text must not exceed 200 characters.");
          }

          await runMutation(
            uploadCategoryImage({
              categoryId,
              image: imageFile,
              altText,
            }),
          );

          break;
        }

        // ==================================
        // IMAGE ALT TEXT
        // ==================================

        case "altText": {
          const altText = form.altText.trim();

          if (altText.length > 200) {
            throw new Error("Alternative text must not exceed 200 characters.");
          }

          await runMutation(
            updateCategoryImageAltText({
              categoryId,
              altText,
            }),
          );

          break;
        }

        // ==================================
        // DELETE IMAGE
        // ==================================

        case "deleteImage": {
          await runMutation(
            deleteCategoryImage({
              categoryId,
            }),
          );

          break;
        }

        // ==================================
        // ADD ATTRIBUTE
        // ==================================

        case "addAttribute": {
          if (mappings.length >= 50) {
            throw new Error("Maximum 50 category attributes are allowed.");
          }

          if (
            mappings.some(
              (mapping) => getId(mapping.attributeId) === form.attributeId,
            )
          ) {
            throw new Error("This attribute is already assigned.");
          }

          const mapping = validateMapping();

          await runMutation(
            addCategoryAttributes({
              categoryId,

              categoryAttributes: [
                {
                  attributeId: form.attributeId,

                  ...mapping,
                },
              ],
            }),
          );

          break;
        }

        // ==================================
        // EDIT ATTRIBUTE
        // ==================================

        case "editAttribute": {
          const mapping = validateMapping();

          await runMutation(
            editCategoryAttribute({
              categoryId,

              attributeId: form.attributeId,

              attributeData: mapping,
            }),
          );

          break;
        }

        // ==================================
        // EDIT ALLOWED OPTIONS
        // ==================================

        case "attributeOptions": {
          if (!OPTION_TYPES.includes(modalAttribute?.attributeType)) {
            throw new Error(
              "This attribute does not support selectable options.",
            );
          }

          const mapping = validateMapping(true);

          await runMutation(
            updateCategoryAttributeOptions({
              categoryId,

              attributeId: form.attributeId,

              allowedOptions: mapping.allowedOptions,
            }),
          );

          break;
        }

        // ==================================
        // REMOVE ATTRIBUTE
        // ==================================

        case "removeAttribute": {
          await runMutation(
            removeCategoryAttribute({
              categoryId,

              attributeId: getId(modal.mapping.attributeId),
            }),
          );

          break;
        }

        default:
          throw new Error("Invalid category operation.");
      }
    } catch (error) {
      setModalError(error.message || "Unable to complete operation.");
    }
  };

  // ========================================
  // MODAL CONFIGURATION
  // ========================================

  const invalidCustomOptions = OPTION_TYPES.includes(modalAttribute?.attributeType) &&
    form.optionMode === "Custom" && !form.allowedOptions?.length;

  const modalConfig = {
    basic: {
      title: "Edit Category Information",

      description:
        "Update the category name, description and display settings.",
    },

    seo: {
      title: "Edit SEO Information",

      description: "Manage search engine information for this category.",
    },

    status: {
      title: "Change Category Status",

      description: "Confirm the category visibility change.",

      size: "small",

      submitLabel:
        form.categoryStatus === "Active"
          ? "Activate Category"
          : "Deactivate Category",
    },

    image: {
      title: hasImage ? "Replace Category Image" : "Upload Category Image",

      description: "Select an image to represent this category.",

      submitLabel: "Upload Image",

      submitDisabled: !imageFile,
    },

    altText: {
      title: "Edit Image Alternative Text",

      description: "Update the accessibility description of this image.",

      size: "small",
    },

    deleteImage: {
      title: "Remove Category Image",

      description: "Confirm removal of the current category image.",

      size: "small",

      danger: true,

      submitLabel: "Remove Image",
    },

    addAttribute: {
      title: "Add Category Attribute",

      description:
        "Select a global attribute and configure its category-specific behavior.",

      size: "large",

      submitLabel: "Add Attribute",

      submitDisabled:
        !selectedGlobalAttribute ||
        isAttributesLoading ||
        Boolean(attributesError) || invalidCustomOptions,
    },

    editAttribute: {
      title: "Edit Attribute Configuration",

      description:
        modalAttribute?.attributeName || "Update category attribute settings.",

      size: "large",
      submitDisabled: invalidCustomOptions,
    },

    attributeOptions: {
      title: "Manage Allowed Options",

      description:
        modalAttribute?.attributeName ||
        "Configure available attribute options.",

      size: "large",
      submitDisabled: invalidCustomOptions,
    },

    removeAttribute: {
      title: "Remove Category Attribute",

      description: "Confirm removal of this attribute mapping.",

      size: "small",

      danger: true,

      submitLabel: "Remove Attribute",
    },
  };

  // ========================================
  // RENDER MODAL CONTENT
  // ========================================

  const renderModalContent = () => {
    switch (modal?.type) {
      // ====================================
      // BASIC INFORMATION FORM
      // ====================================

      case "basic":
        return (
          <div className="ad-cat-form-grid">
            <div className="ad-cat-field">
              <label htmlFor="edit-cat-name">Category Name *</label>

              <input
                id="edit-cat-name"
                value={form.categoryName}
                maxLength={100}
                disabled={busy}
                onChange={(event) =>
                  updateForm({
                    categoryName: event.target.value,
                  })
                }
              />
            </div>

            <div className="ad-cat-field">
              <label htmlFor="edit-cat-slug">Category Slug</label>

              <input
                id="edit-cat-slug"
                value={category.categorySlug}
                readOnly
              />

              <small>Slug cannot be changed after creation.</small>
            </div>

            <div className="ad-cat-field ad-cat-full-width">
              <label htmlFor="edit-cat-description">Description</label>

              <textarea
                id="edit-cat-description"
                value={form.categoryDescription}
                rows={5}
                maxLength={2000}
                disabled={busy}
                onChange={(event) =>
                  updateForm({
                    categoryDescription: event.target.value,
                  })
                }
              />

              <small>
                {form.categoryDescription.length}
                /2000 characters
              </small>
            </div>

            <div className="ad-cat-field">
              <label htmlFor="edit-cat-sort">Sort Order</label>

              <input
                id="edit-cat-sort"
                type="number"
                min="0"
                step="1"
                value={form.categorySortOrder}
                disabled={busy}
                onChange={(event) =>
                  updateForm({
                    categorySortOrder: event.target.value,
                  })
                }
              />
            </div>

            <label className="ad-cat-checkbox-card">
              <input
                type="checkbox"
                checked={form.categoryFeatured}
                disabled={busy}
                onChange={(event) =>
                  updateForm({
                    categoryFeatured: event.target.checked,
                  })
                }
              />

              <div>
                <strong>Featured Category</strong>

                <small>Display in featured category sections.</small>
              </div>
            </label>
          </div>
        );

      // ====================================
      // SEO FORM
      // ====================================

      case "seo":
        return (
          <div className="ad-cat-form">
            <div className="ad-cat-field">
              <label htmlFor="edit-meta-title">Meta Title</label>

              <input
                id="edit-meta-title"
                value={form.metaTitle}
                maxLength={160}
                disabled={busy}
                onChange={(event) =>
                  updateForm({
                    metaTitle: event.target.value,
                  })
                }
              />

              <small>
                {form.metaTitle.length}
                /160 characters
              </small>
            </div>

            <div className="ad-cat-field">
              <label htmlFor="edit-meta-description">Meta Description</label>

              <textarea
                id="edit-meta-description"
                rows={4}
                maxLength={320}
                value={form.metaDescription}
                disabled={busy}
                onChange={(event) =>
                  updateForm({
                    metaDescription: event.target.value,
                  })
                }
              />

              <small>
                {form.metaDescription.length}
                /320 characters
              </small>
            </div>

            <div className="ad-cat-field">
              <label htmlFor="edit-meta-keywords">Meta Keywords</label>

              <textarea
                id="edit-meta-keywords"
                rows={3}
                maxLength={3030}
                value={form.metaKeywords}
                disabled={busy}
                onChange={(event) =>
                  updateForm({
                    metaKeywords: event.target.value,
                  })
                }
              />

              <small>Separate keywords with commas. Maximum 30.</small>

              <div className="ad-cat-options">
                {parseKeywords(form.metaKeywords).map((keyword) => (
                  <span key={keyword} className="ad-cat-option">
                    {keyword}
                  </span>
                ))}
              </div>
            </div>
          </div>
        );

      // ====================================
      // STATUS CONFIRMATION
      // ====================================

      case "status":
        return (
          <div className="ad-cat-form">
            <div className="ad-cat-details-grid">
              <DetailItem label="Current Status">
                <StatusBadge status={category.categoryStatus} />
              </DetailItem>

              <DetailItem label="New Status">
                <StatusBadge status={form.categoryStatus} />
              </DetailItem>
            </div>

            <Alert
              type="warning"
              message={
                form.categoryStatus === "Inactive"
                  ? "Deactivation may be blocked if active subcategories or active products depend on this category."
                  : "Activation requires active ancestors and valid attribute configurations."
              }
            />

            <p className="ad-cat-detail-description">
              Are you sure you want to change the status of{" "}
              <strong>{category.categoryName}</strong>?
            </p>
          </div>
        );

      // ====================================
      // IMAGE UPLOAD FORM
      // ====================================

      case "image":
        return (
          <div className="ad-cat-form">
            <input
              ref={imageInputRef}
              type="file"
              accept={IMAGE_TYPES.join(",")}
              hidden
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];

                event.target.value = "";

                handleImageSelection(file);
              }}
            />

            <div
              className="ad-cat-image-upload"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();

                if (busy) return;

                if (event.dataTransfer.files.length !== 1) {
                  setModalError("Select exactly one image.");

                  return;
                }

                handleImageSelection(event.dataTransfer.files[0]);
              }}>
              {isValidatingImage ? (
                <>
                  <LoaderCircle size={30} className="ad-cat-spinner" />

                  <p>Validating image...</p>
                </>
              ) : imagePreview ? (
                <>
                  <div className="ad-cat-image-preview">
                    <img src={imagePreview} alt="New category preview" />

                    <button
                      type="button"
                      className="ad-cat-image-remove"
                      aria-label="Remove selected image"
                      disabled={busy}
                      onClick={() => {
                        setImageFile(null);
                        setImageDimensions(null);
                      }}>
                      <X size={16} />
                    </button>
                  </div>

                  <p>
                    {imageDimensions?.width}
                    {" × "}
                    {imageDimensions?.height}
                    {" px"}
                  </p>

                  <p>
                    {(imageFile.size / 1024).toFixed(1)}
                    {" KB"}
                  </p>
                </>
              ) : (
                <>
                  <div className="ad-cat-upload-icon">
                    <UploadCloud size={28} />
                  </div>

                  <h3>Select Category Image</h3>

                  <p>Drag and drop an image or browse files.</p>
                </>
              )}

              <button
                type="button"
                className="ad-cat-secondary-btn"
                disabled={busy}
                onClick={() => imageInputRef.current?.click()}>
                {imageFile ? "Change Image" : "Browse Image"}
              </button>

              <small>
                JPG, PNG, WebP or AVIF · Maximum 5 MB · Minimum 300 × 300 px
              </small>
            </div>

            <div className="ad-cat-field">
              <label htmlFor="upload-alt-text">Alternative Text</label>

              <input
                id="upload-alt-text"
                value={form.altText}
                maxLength={200}
                disabled={busy}
                onChange={(event) =>
                  updateForm({
                    altText: event.target.value,
                  })
                }
              />
            </div>

            {hasImage && (
              <Alert
                type="info"
                message="The previous image will be replaced only after the backend successfully saves the new image."
              />
            )}
          </div>
        );

      // ====================================
      // ALT TEXT FORM
      // ====================================

      case "altText":
        return (
          <div className="ad-cat-field">
            <label htmlFor="edit-image-alt">Image Alternative Text</label>

            <input
              id="edit-image-alt"
              value={form.altText}
              maxLength={200}
              disabled={busy}
              onChange={(event) =>
                updateForm({
                  altText: event.target.value,
                })
              }
            />

            <small>
              {form.altText.length}
              /200 characters
            </small>
          </div>
        );

      // ====================================
      // DELETE IMAGE CONFIRMATION
      // ====================================

      case "deleteImage":
        return (
          <Alert
            type="warning"
            message="This will remove the category image reference and request deletion of the associated Cloudinary asset. The category itself will not be deleted."
          />
        );

      // ====================================
      // ADD ATTRIBUTE FORM
      // ====================================

      case "addAttribute":
        return (
          <div className="ad-cat-form">
            <div className="ad-cat-field">
              <label htmlFor="add-global-attribute">
                Select Global Attribute
              </label>

              <select
                id="add-global-attribute"
                value={form.attributeId}
                disabled={
                  busy || isAttributesLoading || Boolean(attributesError)
                }
                onChange={(event) => selectGlobalAttribute(event.target.value)}>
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

            {attributesError && (
              <>
                <Alert message={attributesError} />

                <button
                  type="button"
                  className="ad-cat-secondary-btn"
                  disabled={busy}
                  onClick={loadGlobalAttributes}>
                  <RefreshCw size={16} />
                  Retry
                </button>
              </>
            )}

            {!isAttributesLoading &&
              !attributesError &&
              !availableAttributes.length && (
                <Alert
                  type="info"
                  message="No additional active global attributes are available."
                />
              )}

            {selectedGlobalAttribute && (
              <AttributeMappingForm
                attribute={selectedGlobalAttribute}
                form={form}
                onChange={updateForm}
                disabled={busy}
                variantLimitReached={variantCount >= 5}
              />
            )}
          </div>
        );

      // ====================================
      // EDIT ATTRIBUTE / OPTIONS
      // ====================================

      case "editAttribute":
      case "attributeOptions":
        return (
          <div className="ad-cat-form">
            <Alert
              type="info"
              message="You can add options and optional attributes. Removing used options or disabling a used variant dimension is checked by the server across all product statuses."
            />

            <AttributeMappingForm
              attribute={modalAttribute}
              form={form}
              onChange={updateForm}
              disabled={busy}
              optionsOnly={modal.type === "attributeOptions"}
              variantLimitReached={
                variantCount - (modal.mapping.isVariantAttribute ? 1 : 0) >= 5
              }
            />
          </div>
        );

      // ====================================
      // REMOVE ATTRIBUTE CONFIRMATION
      // ====================================

      case "removeAttribute":
        return (
          <div className="ad-cat-form">
            <p className="ad-cat-detail-description">
              Remove{" "}
              <strong>
                {modal.mapping.attributeId?.attributeName || "this attribute"}
              </strong>{" "}
              from <strong>{category.categoryName}</strong>?
            </p>

            <Alert
              type="warning"
              message="The backend will reject this operation if existing products or variants depend on this attribute. The global attribute itself will not be deleted."
            />
          </div>
        );

      default:
        return null;
    }
  };

  // ========================================
  // INITIAL LOADING
  // ========================================

  if (!category && !categoryDetailsError) {
    return (
      <div className="ad-cat-page">
        <div className="ad-cat-content">
          <div className="ad-cat-loading" role="status">
            <LoaderCircle size={32} className="ad-cat-spinner" />

            <p>Loading category details...</p>
          </div>
        </div>
      </div>
    );
  }

  // ========================================
  // ERROR / CATEGORY NOT FOUND
  // ========================================

  if (!category) {
    return (
      <div className="ad-cat-page">
        <Link to="/admin/categories" className="ad-cat-back">
          <ArrowLeft size={17} />
          Back to Categories
        </Link>

        <div className="ad-cat-content">
          <div className="ad-cat-error-state">
            <AlertCircle size={30} />

            <h3>Unable to load category</h3>

            <p>{categoryDetailsError || "Category not found."}</p>

            <button
              type="button"
              className="ad-cat-secondary-btn"
              onClick={refreshCategory}>
              <RefreshCw size={17} />
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ========================================
  // MAIN PAGE RENDER
  // ========================================

  return (
    <div className="ad-cat-page">
      {/* BACK NAVIGATION */}

      <Link to="/admin/categories" className="ad-cat-back">
        <ArrowLeft size={17} />
        Back to Categories
      </Link>

      {/* PAGE HEADER */}

      <div className="ad-cat-header">
        <div>
          <h1>{category.categoryName}</h1>

          <p>Manage category information, hierarchy, images and attributes.</p>

          <div className="ad-cat-attribute-flags">
            <StatusBadge status={category.categoryStatus} />

            {category.categoryFeatured && (
              <span className="ad-cat-featured">
                <Star size={13} />
                Featured
              </span>
            )}
          </div>
        </div>

        <div className="ad-cat-image-actions">
          <button
            type="button"
            className="ad-cat-icon-btn"
            aria-label="Refresh category"
            disabled={busy || isCategoryDetailsLoading}
            onClick={refreshCategory}>
            <RefreshCw
              size={18}
              className={isCategoryDetailsLoading ? "ad-cat-spinner" : ""}
            />
          </button>

          {categoryDepth < 5 && (
            <Link
              to={`/admin/categories/create?parentCategory=${categoryId}`}
              className="ad-cat-primary-btn">
              <Plus size={18} />
              Create Subcategory
            </Link>
          )}
        </div>
      </div>

      {/* SUCCESS / WARNING MESSAGES */}

      <div className="ad-cat-form" style={{ marginBottom: 20 }}>
        <Alert type="success" message={successMessage} />

        <Alert type="warning" message={warningMessage} />

        {categoryDetailsError && (
          <>
            <Alert
              type="warning"
              message={`Unable to refresh category: ${categoryDetailsError}. The displayed information may be outdated.`}
            />

            <button
              type="button"
              className="ad-cat-secondary-btn"
              onClick={refreshCategory}>
              Retry Refresh
            </button>
          </>
        )}
      </div>

      {/* STATISTICS */}

      <div className="ad-cat-stats-grid">
        <StatCard
          title="Subcategories"
          value={category.subCategoryCount ?? "—"}
          icon={FolderTree}
          description="Direct child categories"
        />

        <StatCard
          title="Products"
          value={category.productCount ?? "—"}
          icon={Package}
          description="Directly assigned products"
        />

        <StatCard
          title="Attributes"
          value={mappings.length}
          icon={Layers}
          description={`${requiredCount} required attributes`}
        />

        <StatCard
          title="Variant Attributes"
          value={variantCount}
          icon={SlidersHorizontal}
          description="Maximum 5 allowed"
        />
      </div>

      <div className="ad-cat-form">
        {/* =================================
            SECTION 1 — BASIC INFORMATION
        ================================= */}

        <section className="ad-cat-form-section">
          <SectionHeading
            title="Basic Information"
            description="Category identity and display configuration.">
            <button
              type="button"
              className="ad-cat-secondary-btn"
              disabled={busy}
              onClick={openBasicEdit}>
              <Pencil size={16} />
              Edit Information
            </button>
          </SectionHeading>

          <div className="ad-cat-details-grid">
            <DetailItem label="Category Name">
              {category.categoryName}
            </DetailItem>

            <DetailItem label="Category Slug">
              {category.categorySlug}
            </DetailItem>

            <DetailItem label="Sort Order">
              {category.categorySortOrder ?? 0}
            </DetailItem>

            <DetailItem label="Status">
              <StatusBadge status={category.categoryStatus} />
            </DetailItem>

            <DetailItem label="Featured Category">
              {category.categoryFeatured ? "Yes" : "No"}
            </DetailItem>

            <DetailItem label="Category ID">{category._id}</DetailItem>

            <div className="ad-cat-detail-item ad-cat-full-width">
              <span>Description</span>

              <p className="ad-cat-detail-description">
                {category.categoryDescription || "No description provided."}
              </p>
            </div>
          </div>
        </section>

        {/* =================================
            SECTION 2 — CATEGORY HIERARCHY
        ================================= */}

        <section className="ad-cat-form-section">
          <SectionHeading
            title="Category Hierarchy"
            description="Parent category and complete ancestor path."
          />

          <div className="ad-cat-details-grid">
            <DetailItem label="Category Type">
              {category.parentCategory ? "Subcategory" : "Root Category"}
            </DetailItem>

            <DetailItem label="Parent Category">
              {category.parentCategory?._id ? (
                <Link
                  className="ad-cat-parent-link"
                  to={`/admin/categories/${category.parentCategory._id}`}>
                  <Folder size={15} />

                  {category.parentCategory.categoryName}
                </Link>
              ) : category.parentCategory ? (
                getId(category.parentCategory)
              ) : (
                "None"
              )}
            </DetailItem>

            <DetailItem label="Hierarchy Depth">{categoryDepth} / 5</DetailItem>
          </div>

          <div className="ad-cat-breadcrumb" style={{ marginTop: 20 }}>
            <FolderTree size={17} />

            {(category.categoryAncestors || []).map((ancestor) => (
              <span
                key={getId(ancestor)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                }}>
                <Link to={`/admin/categories/${getId(ancestor)}`}>
                  {ancestor.categoryName || getId(ancestor)}
                </Link>

                <ChevronRight size={15} />
              </span>
            ))}

            <strong>{category.categoryName}</strong>
          </div>

          <div style={{ marginTop: 15 }}>
            <Alert
              type="info"
              message="Parent category and category slug are read-only after creation."
            />
          </div>
        </section>

        {/* =================================
            SECTION 3 — CATEGORY IMAGE
        ================================= */}

        <section className="ad-cat-form-section">
          <SectionHeading
            title="Category Image"
            description="Manage the category image stored in Cloudinary.">
            <button
              type="button"
              className="ad-cat-secondary-btn"
              disabled={busy}
              onClick={() =>
                openModal("image", {
                  altText:
                    category.categoryImage?.altText || category.categoryName,
                })
              }>
              <UploadCloud size={17} />

              {hasImage ? "Replace Image" : "Upload Image"}
            </button>
          </SectionHeading>

          {hasImage ? (
            <div className="ad-cat-form-grid">
              <div>
                <div className="ad-cat-image-preview">
                  {category.categoryImage.url && !imageLoadFailed ? (
                    <img
                      src={category.categoryImage.url}
                      alt={
                        category.categoryImage.altText || category.categoryName
                      }
                      onError={() => setImageLoadFailed(true)}
                    />
                  ) : (
                    <ImageIcon size={40} />
                  )}
                </div>

                <div className="ad-cat-image-actions">
                  <button
                    type="button"
                    className="ad-cat-secondary-btn"
                    disabled={busy}
                    onClick={() =>
                      openModal("altText", {
                        altText: category.categoryImage?.altText || "",
                      })
                    }>
                    <Pencil size={15} />
                    Edit Alt Text
                  </button>

                  <button
                    type="button"
                    className="ad-cat-danger-btn"
                    disabled={busy}
                    onClick={() => openModal("deleteImage")}>
                    <Trash2 size={15} />
                    Remove Image
                  </button>
                </div>
              </div>

              <div className="ad-cat-form">
                <DetailItem label="Alternative Text">
                  {category.categoryImage.altText || "Not provided"}
                </DetailItem>

                <DetailItem label="Cloudinary Public ID">
                  {category.categoryImage.publicId}
                </DetailItem>

                {category.categoryImage.url && (
                  <a
                    className="ad-cat-parent-link"
                    href={category.categoryImage.url}
                    target="_blank"
                    rel="noopener noreferrer">
                    View Original Image
                    <ArrowUpRight size={15} />
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="ad-cat-empty-state">
              <div className="ad-cat-empty-icon">
                <ImageIcon size={32} />
              </div>

              <h3>No category image</h3>

              <p>
                Upload an image to represent this category on the storefront.
              </p>
            </div>
          )}
        </section>

        {/* =================================
            SECTION 4 — ATTRIBUTE MANAGEMENT
        ================================= */}

        <section className="ad-cat-form-section">
          <SectionHeading
            title="Category Attributes"
            description="Manage category-specific attribute mappings and allowed options.">
            <button
              type="button"
              className="ad-cat-primary-btn"
              disabled={busy || mappings.length >= 50}
              onClick={openAddAttribute}>
              <Plus size={17} />
              Add Attribute
            </button>
          </SectionHeading>

          <div className="ad-cat-attribute-flags">
            <span className="ad-cat-attribute-flag">
              {mappings.length}/50 Attributes
            </span>

            <span className="ad-cat-attribute-flag">
              {requiredCount} Required
            </span>

            <span className="ad-cat-attribute-flag">
              {variantCount}/5 Variants
            </span>
          </div>

          {sortedMappings.length === 0 ? (
            <div className="ad-cat-empty-state">
              <div className="ad-cat-empty-icon">
                <SlidersHorizontal size={32} />
              </div>

              <h3>No attributes assigned</h3>

              <p>
                Assign global attributes to configure product information,
                filters and variations.
              </p>

              <button
                type="button"
                className="ad-cat-primary-btn"
                disabled={busy}
                onClick={openAddAttribute}>
                <Plus size={17} />
                Add First Attribute
              </button>
            </div>
          ) : (
            <div className="ad-cat-attribute-list">
              {sortedMappings.map((mapping, index) => {
                const attribute = mapping.attributeId;

                const attributeId = getId(attribute);

                const hasOptions = OPTION_TYPES.includes(
                  attribute?.attributeType,
                );

                const allOptions = getActiveOptions(attribute);

                const customMode = Boolean(mapping.allowedOptions?.length);

                const visibleOptions = customMode
                  ? allOptions.filter((option) =>
                      mapping.allowedOptions.includes(option.value),
                    )
                  : allOptions;

                const missingOptions = customMode
                  ? mapping.allowedOptions.filter(
                      (value) =>
                        !allOptions.some((option) => option.value === value),
                    )
                  : [];

                const unavailable =
                  !attribute?._id || attribute.attributeStatus !== "Active";

                return (
                  <div
                    key={attributeId || `missing-${index}`}
                    className="ad-cat-attribute-card">
                    <div className="ad-cat-attribute-header">
                      <div>
                        <h3>
                          {attribute?.attributeName || "Unavailable Attribute"}
                        </h3>

                        <p>
                          {attribute?.attributeCode}

                          {" · "}

                          {attribute?.attributeType}

                          {" · Sort Order: "}

                          {mapping.sortOrder ?? 0}
                        </p>
                      </div>

                      <div className="ad-cat-attribute-actions">
                        <button
                          type="button"
                          className="ad-cat-icon-btn"
                          title="Edit attribute"
                          aria-label="Edit attribute"
                          disabled={busy || unavailable}
                          onClick={() => openEditAttribute(mapping)}>
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          className="ad-cat-icon-btn"
                          title="Remove attribute"
                          aria-label="Remove attribute"
                          disabled={busy || !attributeId}
                          onClick={() =>
                            openModal("removeAttribute", {}, { mapping })
                          }>
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    {unavailable && (
                      <Alert
                        type="warning"
                        message="This global attribute is inactive or unavailable."
                      />
                    )}

                    <div className="ad-cat-attribute-flags">
                      <span className="ad-cat-attribute-flag">
                        {mapping.isRequired ? "Required" : "Optional"}
                      </span>

                      <span className="ad-cat-attribute-flag">
                        {mapping.isFilterable ? "Filterable" : "Not Filterable"}
                      </span>

                      <span className="ad-cat-attribute-flag">
                        {mapping.isVariantAttribute
                          ? "Variant Attribute"
                          : "Non-Variant Attribute"}
                      </span>
                    </div>

                    {hasOptions && (
                      <div className="ad-cat-field">
                        <label>Allowed Options</label>

                        <small>
                          {customMode ? "Custom Options" : "All Active Options"}

                          {" · "}

                          {visibleOptions.length}

                          {" available"}
                        </small>

                        <div className="ad-cat-options">
                          {visibleOptions.map((option) => (
                            <OptionChip key={option.value} option={option} />
                          ))}
                        </div>

                        {missingOptions.length > 0 && (
                          <Alert
                            type="warning"
                            message={`Unavailable configured options: ${missingOptions.join(", ")}`}
                          />
                        )}

                        <div className="ad-cat-attribute-actions">
                          <button
                            type="button"
                            className="ad-cat-secondary-btn"
                            disabled={busy || unavailable}
                            onClick={() => openEditAttribute(mapping, true)}>
                            <Settings size={15} />
                            Manage Options
                          </button>
                        </div>
                      </div>
                    )}

                    {attribute?.attributeType === "Number" && (
                      <div className="ad-cat-details-grid">
                        <DetailItem label="Minimum">
                          {attribute.attributeMin ?? "Not restricted"}
                        </DetailItem>

                        <DetailItem label="Maximum">
                          {attribute.attributeMax ?? "Not restricted"}
                        </DetailItem>

                        <DetailItem label="Unit">
                          {attribute.attributeUnit || "None"}
                        </DetailItem>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* =================================
            SECTION 5 — SEO INFORMATION
        ================================= */}

        <section className="ad-cat-form-section">
          <SectionHeading
            title="SEO Information"
            description="Search engine metadata for this category.">
            <button
              type="button"
              className="ad-cat-secondary-btn"
              disabled={busy}
              onClick={openSEOEdit}>
              <Pencil size={16} />
              Edit SEO
            </button>
          </SectionHeading>

          <div className="ad-cat-form">
            <DetailItem label="Meta Title">
              {category.categorySEO?.metaTitle || "Not configured"}
            </DetailItem>

            <div className="ad-cat-detail-item">
              <span>Meta Description</span>

              <p className="ad-cat-detail-description">
                {category.categorySEO?.metaDescription || "Not configured"}
              </p>
            </div>

            <div className="ad-cat-field">
              <label>Meta Keywords</label>

              <div className="ad-cat-options">
                {(category.categorySEO?.metaKeywords || []).map((keyword) => (
                  <span key={keyword} className="ad-cat-option">
                    {keyword}
                  </span>
                ))}

                {!category.categorySEO?.metaKeywords?.length && (
                  <small>No keywords configured.</small>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* =================================
            SECTION 6 — STATUS MANAGEMENT
        ================================= */}

        <section className="ad-cat-form-section">
          <SectionHeading
            title="Category Status"
            description="Control category availability in the product catalog.">
            <button
              type="button"
              className={
                category.categoryStatus === "Active"
                  ? "ad-cat-danger-btn"
                  : "ad-cat-primary-btn"
              }
              disabled={busy}
              onClick={openStatusModal}>
              {category.categoryStatus === "Active"
                ? "Deactivate Category"
                : "Activate Category"}
            </button>
          </SectionHeading>

          <div className="ad-cat-form">
            <DetailItem label="Current Status">
              <StatusBadge status={category.categoryStatus} />
            </DetailItem>

            <Alert
              type="info"
              message="Category deactivation is subject to existing product and subcategory dependencies. Categories are not permanently deleted."
            />
          </div>
        </section>

        {/* =================================
            SECTION 7 — RECORD INFORMATION
        ================================= */}

        <section className="ad-cat-form-section">
          <SectionHeading
            title="Record Information"
            description="Category creation and modification details."
          />

          <div className="ad-cat-details-grid">
            <DetailItem label="Created At">
              {formatDate(category.createdAt)}
            </DetailItem>

            <DetailItem label="Last Updated">
              {formatDate(category.updatedAt)}
            </DetailItem>

            <DetailItem label="Created By">
              {category.createdBy?.userName || getId(category.createdBy) || "—"}
            </DetailItem>

            <DetailItem label="Updated By">
              {category.updatedBy?.userName || getId(category.updatedBy) || "—"}
            </DetailItem>
          </div>
        </section>
      </div>

      {/* ===================================
          CENTERED MODAL
      =================================== */}

      {modal && (
        <Modal
          key={modal.type}
          {...modalConfig[modal.type]}
          busy={busy}
          error={modalError}
          errors={modalValidationErrors}
          onClose={closeModal}
          onSubmit={handleModalSubmit}>
          {renderModalContent()}
        </Modal>
      )}
    </div>
  );
};

export default CategoryDetails;
