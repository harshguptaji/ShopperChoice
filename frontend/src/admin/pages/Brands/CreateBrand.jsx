import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Link,
  useNavigate,
} from "react-router";

import {
  useDispatch,
  useSelector,
} from "react-redux";

import {
  ArrowLeft,
  Tag,
  Image,
  UploadCloud,
  Settings,
  Globe,
  AlertCircle,
  Info,
  Save,
  Loader2,
  Trash2,
  RefreshCw,
} from "lucide-react";

import {
  createBrand,
  clearCreateBrandState,
} from "../../../features/admin/brands/adminBrandSlice";

import "../../styling/Brands.css";

// ==========================================
// CONSTANTS
// ==========================================

const MAX_LOGO_SIZE = 3 * 1024 * 1024;

const MIN_LOGO_WIDTH = 100;

const MIN_LOGO_HEIGHT = 100;

const MAX_IMAGE_PIXELS = 25_000_000;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

const INITIAL_FORM = {
  brandName: "",
  brandSlug: "",
  brandDescription: "",
  brandStatus: "Active",
  brandFeatured: false,
  brandSortOrder: "0",

  brandSEO: {
    metaTitle: "",
    metaDescription: "",
  },
};

// ==========================================
// GENERATE BRAND SLUG
// ==========================================

const generateSlug = (value) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// ==========================================
// FORMAT FILE SIZE
// ==========================================

const formatFileSize = (bytes) => {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(
    bytes /
    (1024 * 1024)
  ).toFixed(2)} MB`;
};

// ==========================================
// VALIDATE LOGO FILE
// ==========================================

const validateLogo = async (file) => {
  if (!file) {
    throw new Error("Please select a logo");
  }

  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error(
      "Only JPG, PNG, WebP and AVIF images are allowed",
    );
  }

  if (file.size === 0) {
    throw new Error("The selected image is empty");
  }

  if (file.size > MAX_LOGO_SIZE) {
    throw new Error(
      "Brand logo must not exceed 3 MB",
    );
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const dimensions = await new Promise(
      (resolve, reject) => {
        const image = new window.Image();

        image.onload = () => {
          resolve({
            width: image.naturalWidth,
            height: image.naturalHeight,
          });
        };

        image.onerror = () => {
          reject(
            new Error(
              "Unable to read the selected image",
            ),
          );
        };

        image.src = objectUrl;
      },
    );

    if (
      dimensions.width < MIN_LOGO_WIDTH ||
      dimensions.height < MIN_LOGO_HEIGHT
    ) {
      throw new Error(
        "Logo dimensions must be at least 100 × 100 pixels",
      );
    }

    if (
      dimensions.width * dimensions.height >
      MAX_IMAGE_PIXELS
    ) {
      throw new Error(
        "Image resolution must not exceed 25 megapixels",
      );
    }

    return dimensions;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

// ==========================================
// SECTION HEADING
// ==========================================

const SectionHeading = ({
  icon: Icon,
  title,
  description,
}) => (
  <div className="ad-brand-section-heading">
    <div className="ad-brand-section-icon">
      <Icon size={21} />
    </div>

    <div>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  </div>
);

// ==========================================
// FIELD ERROR
// ==========================================

const FieldError = ({ message }) => {
  if (!message) return null;

  return (
    <small
      className="ad-brand-field-error"
      role="alert"
    >
      {message}
    </small>
  );
};

// ==========================================
// MAIN COMPONENT
// ==========================================

const CreateBrand = () => {
  const dispatch = useDispatch();

  const navigate = useNavigate();

  const {
    isCreatingBrand,
    isUpdatingBrand,
    createBrandError,
    createBrandValidationErrors,
  } = useSelector(
    (state) => state.adminBrand,
  );

  // ========================================
  // LOCAL STATE
  // ========================================

  const [form, setForm] = useState(
    INITIAL_FORM,
  );

  const [isSlugEdited, setIsSlugEdited] =
    useState(false);

  const [errors, setErrors] = useState({});

  const [submitError, setSubmitError] =
    useState("");

  const [logoFile, setLogoFile] =
    useState(null);

  const [logoPreview, setLogoPreview] =
    useState("");

  const [logoDimensions, setLogoDimensions] =
    useState(null);

  const [isValidatingLogo, setIsValidatingLogo] =
    useState(false);

  const [isDragging, setIsDragging] =
    useState(false);

  // ========================================
  // REFS
  // ========================================

  const fileInputRef = useRef(null);

  const submitLockRef = useRef(false);

  const logoRequestRef = useRef(0);

  const mountedRef = useRef(false);

  const isBusy =
    isCreatingBrand ||
    isUpdatingBrand ||
    isValidatingLogo;

  // ========================================
  // INITIALIZE AND CLEAN UP
  // ========================================

  useEffect(() => {
    mountedRef.current = true;

    dispatch(clearCreateBrandState());

    return () => {
      mountedRef.current = false;

      logoRequestRef.current += 1;

      dispatch(clearCreateBrandState());
    };
  }, [dispatch]);

  // ========================================
  // CREATE AND CLEAN UP IMAGE PREVIEW
  // ========================================

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview("");
      return;
    }

    const objectUrl =
      URL.createObjectURL(logoFile);

    setLogoPreview(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [logoFile]);

  // ========================================
  // CLEAR FIELD ERROR
  // ========================================

  const clearFieldError = (field) => {
    setErrors((previous) => {
      if (!previous[field]) {
        return previous;
      }

      const updated = { ...previous };

      delete updated[field];

      return updated;
    });

    setSubmitError("");

    if (createBrandError) {
      dispatch(clearCreateBrandState());
    }
  };

  // ========================================
  // HANDLE BASIC FIELD CHANGES
  // ========================================

  const handleFieldChange = (
    field,
    value,
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    clearFieldError(field);
  };

  // ========================================
  // HANDLE BRAND NAME
  // ========================================

  const handleBrandNameChange = (value) => {
    setForm((previous) => ({
      ...previous,

      brandName: value,

      brandSlug: isSlugEdited
        ? previous.brandSlug
        : generateSlug(value),
    }));

    clearFieldError("brandName");

    if (!isSlugEdited) {
      clearFieldError("brandSlug");
    }
  };

  // ========================================
  // HANDLE MANUAL SLUG
  // ========================================

  const handleSlugChange = (value) => {
    setIsSlugEdited(true);

    setForm((previous) => ({
      ...previous,
      brandSlug: value.toLowerCase(),
    }));

    clearFieldError("brandSlug");
  };

  const regenerateSlug = () => {
    setIsSlugEdited(false);

    setForm((previous) => ({
      ...previous,
      brandSlug: generateSlug(
        previous.brandName,
      ),
    }));

    clearFieldError("brandSlug");
  };

  // ========================================
  // HANDLE SEO FIELDS
  // ========================================

  const handleSEOChange = (
    field,
    value,
  ) => {
    setForm((previous) => ({
      ...previous,

      brandSEO: {
        ...previous.brandSEO,
        [field]: value,
      },
    }));

    clearFieldError(field);
  };

  // ========================================
  // SELECT AND VALIDATE LOGO
  // ========================================

  const handleLogoSelection = async (
    file,
  ) => {
    if (
      !file ||
      isCreatingBrand ||
      isUpdatingBrand ||
      submitLockRef.current
    ) {
      return;
    }

    const requestId =
      ++logoRequestRef.current;

    clearFieldError("logo");

    setIsValidatingLogo(true);

    try {
      const dimensions =
        await validateLogo(file);

      if (
        !mountedRef.current ||
        requestId !== logoRequestRef.current
      ) {
        return;
      }

      setLogoFile(file);

      setLogoDimensions(dimensions);
    } catch (error) {
      if (
        !mountedRef.current ||
        requestId !== logoRequestRef.current
      ) {
        return;
      }

      setErrors((previous) => ({
        ...previous,

        logo:
          error.message ||
          "Invalid brand logo",
      }));
    } finally {
      if (
        mountedRef.current &&
        requestId === logoRequestRef.current
      ) {
        setIsValidatingLogo(false);
      }
    }
  };

  // ========================================
  // FILE INPUT CHANGE
  // ========================================

  const handleFileInputChange = (event) => {
    const file = event.target.files?.[0];

    // Allow selecting the same file again.

    event.target.value = "";

    if (file) {
      handleLogoSelection(file);
    }
  };

  // ========================================
  // REMOVE SELECTED LOGO
  // ========================================

  const removeLogo = () => {
    logoRequestRef.current += 1;

    setLogoFile(null);

    setLogoDimensions(null);

    setLogoPreview("");

    setIsValidatingLogo(false);

    clearFieldError("logo");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // ========================================
  // DRAG AND DROP
  // ========================================

  const handleDragOver = (event) => {
    event.preventDefault();

    if (!isBusy) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();

    if (
      !event.currentTarget.contains(
        event.relatedTarget,
      )
    ) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();

    setIsDragging(false);

    if (isBusy) return;

    const files = event.dataTransfer.files;

    if (files.length > 1) {
      setErrors((previous) => ({
        ...previous,
        logo: "Only one brand logo is allowed",
      }));

      return;
    }

    if (files[0]) {
      handleLogoSelection(files[0]);
    }
  };

  // ========================================
  // VALIDATE COMPLETE FORM
  // ========================================

  const validateForm = () => {
    const nextErrors = {};

    const brandName =
      form.brandName.trim();

    const brandSlug =
      form.brandSlug.trim();

    const brandDescription =
      form.brandDescription.trim();

    const sortOrder = Number(
      form.brandSortOrder,
    );

    // Brand name

    if (!brandName) {
      nextErrors.brandName =
        "Brand name is required";
    } else if (
      brandName.length < 2 ||
      brandName.length > 100
    ) {
      nextErrors.brandName =
        "Brand name must contain 2 to 100 characters";
    }

    // Brand slug

    if (!brandSlug) {
      nextErrors.brandSlug =
        "Brand slug is required";
    } else if (
      brandSlug.length > 150 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(
        brandSlug,
      )
    ) {
      nextErrors.brandSlug =
        "Use lowercase letters, numbers and single hyphens only";
    }

    // Description

    if (brandDescription.length > 2000) {
      nextErrors.brandDescription =
        "Description must not exceed 2000 characters";
    }

    // Status

    if (
      !["Active", "Inactive"].includes(
        form.brandStatus,
      )
    ) {
      nextErrors.brandStatus =
        "Invalid brand status";
    }

    // Sort order

    if (
      !/^\d+$/.test(
        String(form.brandSortOrder),
      ) ||
      !Number.isSafeInteger(sortOrder) ||
      sortOrder < 0
    ) {
      nextErrors.brandSortOrder =
        "Sort order must be a non-negative whole number";
    }

    // SEO title

    if (
      form.brandSEO.metaTitle.trim().length >
      160
    ) {
      nextErrors.metaTitle =
        "Meta title must not exceed 160 characters";
    }

    // SEO description

    if (
      form.brandSEO.metaDescription.trim()
        .length > 320
    ) {
      nextErrors.metaDescription =
        "Meta description must not exceed 320 characters";
    }

    // Preserve unresolved logo errors.

    if (errors.logo) {
      nextErrors.logo = errors.logo;
    }

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  };

  // ========================================
  // CREATE BRAND
  // ========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (
      isBusy ||
      submitLockRef.current
    ) {
      return;
    }

    setSubmitError("");

    if (!validateForm()) {
      setSubmitError(
        "Please correct the highlighted fields",
      );

      return;
    }

    submitLockRef.current = true;

    dispatch(clearCreateBrandState());

    const brandData = {
      brandName: form.brandName.trim(),

      brandSlug: form.brandSlug
        .trim()
        .toLowerCase(),

      brandDescription:
        form.brandDescription.trim(),

      brandStatus: form.brandStatus,

      brandFeatured: form.brandFeatured,

      brandSortOrder: Number(
        form.brandSortOrder,
      ),

      brandSEO: {
        metaTitle:
          form.brandSEO.metaTitle.trim(),

        metaDescription:
          form.brandSEO.metaDescription.trim(),
      },
    };

    try {
      const response = await dispatch(
        createBrand({
          brandData,
          logo: logoFile,
        }),
      ).unwrap();

      if (!mountedRef.current) return;

      const brandId = response.data?._id;

      navigate(
        brandId
          ? `/admin/brands/${brandId}`
          : "/admin/brands",
        {
          replace: true,

          state: {
            successMessage:
              response.message ||
              "Brand created successfully",
          },
        },
      );
    } catch (error) {
      if (!mountedRef.current) return;

      setSubmitError(
        error?.message ||
          "Unable to create brand. Please try again.",
      );
    } finally {
      submitLockRef.current = false;
    }
  };

  // ========================================
  // RESET FORM
  // ========================================

  const resetForm = () => {
    if (isBusy) return;

    setForm({
      ...INITIAL_FORM,
      brandSEO: {
        ...INITIAL_FORM.brandSEO,
      },
    });

    setIsSlugEdited(false);

    removeLogo();

    setErrors({});

    setSubmitError("");

    dispatch(clearCreateBrandState());
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="ad-brand-page">

      {/* BACK NAVIGATION */}

      <Link
        to="/admin/brands"
        className="ad-brand-back"
      >
        <ArrowLeft size={17} />
        Back to Brands
      </Link>

      {/* PAGE HEADER */}

      <div className="ad-brand-header">
        <div>
          <h1>Create Brand</h1>

          <p>
            Add a new brand to your product
            catalogue.
          </p>
        </div>
      </div>

      {/* CREATE BRAND FORM */}

      <form
        className="ad-brand-form"
        onSubmit={handleSubmit}
        noValidate
      >

        {/* ==================================
            1. BASIC INFORMATION
        ================================== */}

        <section className="ad-brand-form-section">
          <SectionHeading
            icon={Tag}
            title="Basic Information"
            description="Enter the brand name, slug and description."
          />

          <div className="ad-brand-form-grid">

            {/* BRAND NAME */}

            <div className="ad-brand-field">
              <label htmlFor="brandName">
                Brand Name
                <span className="ad-brand-required">
                  *
                </span>
              </label>

              <input
                id="brandName"
                type="text"
                value={form.brandName}
                placeholder="e.g. Nike"
                maxLength={100}
                disabled={isBusy}
                required
                aria-invalid={
                  Boolean(errors.brandName)
                }
                onChange={(event) =>
                  handleBrandNameChange(
                    event.target.value,
                  )
                }
              />

              <FieldError
                message={errors.brandName}
              />

              <small>
                Enter the official display name
                of the brand.
              </small>
            </div>

            {/* BRAND SLUG */}

            <div className="ad-brand-field">
              <label htmlFor="brandSlug">
                Brand Slug
                <span className="ad-brand-required">
                  *
                </span>
              </label>

              <input
                id="brandSlug"
                type="text"
                value={form.brandSlug}
                placeholder="e.g. nike"
                maxLength={150}
                disabled={isBusy}
                required
                spellCheck={false}
                autoCapitalize="none"
                aria-invalid={
                  Boolean(errors.brandSlug)
                }
                onChange={(event) =>
                  handleSlugChange(
                    event.target.value,
                  )
                }
              />

              <FieldError
                message={errors.brandSlug}
              />

              <small>
                Automatically generated from the
                brand name. Cannot be edited
                after creation.
              </small>

              {isSlugEdited && (
                <button
                  type="button"
                  className="ad-brand-secondary-btn"
                  disabled={isBusy}
                  onClick={regenerateSlug}
                >
                  <RefreshCw size={14} />
                  Regenerate Slug
                </button>
              )}
            </div>

            {/* BRAND DESCRIPTION */}

            <div className="ad-brand-field ad-brand-full-width">
              <label htmlFor="brandDescription">
                Brand Description
              </label>

              <textarea
                id="brandDescription"
                value={form.brandDescription}
                placeholder="Write a short description about the brand..."
                rows={5}
                maxLength={2000}
                disabled={isBusy}
                aria-invalid={
                  Boolean(
                    errors.brandDescription,
                  )
                }
                onChange={(event) =>
                  handleFieldChange(
                    "brandDescription",
                    event.target.value,
                  )
                }
              />

              <span className="ad-brand-character-count">
                {form.brandDescription.length}
                /2000
              </span>

              <FieldError
                message={
                  errors.brandDescription
                }
              />
            </div>
          </div>
        </section>

        {/* ==================================
            2. BRAND LOGO
        ================================== */}

        <section className="ad-brand-form-section">
          <SectionHeading
            icon={Image}
            title="Brand Logo"
            description="Upload an official logo for the brand. This is optional."
          />

          <input
            ref={fileInputRef}
            id="brandLogo"
            type="file"
            className="ad-brand-file-input"
            accept={ALLOWED_IMAGE_TYPES.join(",")}
            disabled={isBusy}
            onChange={handleFileInputChange}
            aria-label="Select brand logo"
          />

          {isValidatingLogo ? (
            <div
              className="ad-brand-logo-upload"
              role="status"
            >
              <Loader2
                size={32}
                className="ad-brand-spinner"
              />

              <strong>
                Validating image...
              </strong>

              <p>
                Checking file size and image
                dimensions.
              </p>
            </div>
          ) : logoFile && logoPreview ? (
            <div className="ad-brand-logo-preview">
              <div className="ad-brand-logo-preview-image">
                <img
                  src={logoPreview}
                  alt={
                    form.brandName ||
                    "Brand logo preview"
                  }
                />
              </div>

              <div className="ad-brand-logo-preview-info">
                <strong>
                  {logoFile.name}
                </strong>

                <p>
                  File size:{" "}
                  {formatFileSize(
                    logoFile.size,
                  )}
                </p>

                {logoDimensions && (
                  <p>
                    Dimensions:{" "}
                    {logoDimensions.width} ×{" "}
                    {logoDimensions.height} px
                  </p>
                )}

                <p>
                  Image will be optimized
                  automatically during upload.
                </p>

                <div className="ad-brand-logo-actions">
                  <button
                    type="button"
                    className="ad-brand-secondary-btn"
                    disabled={isBusy}
                    onClick={() =>
                      fileInputRef.current?.click()
                    }
                  >
                    <UploadCloud size={16} />
                    Replace Logo
                  </button>

                  <button
                    type="button"
                    className="ad-brand-danger-btn"
                    disabled={isBusy}
                    onClick={removeLogo}
                  >
                    <Trash2 size={16} />
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`ad-brand-logo-upload ${
                isDragging
                  ? "ad-brand-logo-upload-active"
                  : ""
              }`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <div className="ad-brand-upload-icon">
                <UploadCloud size={28} />
              </div>

              <strong>
                Drag and drop your brand logo
              </strong>

              <p>
                JPG, PNG, WebP or AVIF.
                Maximum 3 MB.
              </p>

              <button
                type="button"
                className="ad-brand-secondary-btn"
                disabled={isBusy}
                onClick={() =>
                  fileInputRef.current?.click()
                }
              >
                Browse Files
              </button>
            </div>
          )}

          {errors.logo && (
            <div
              className="ad-brand-alert ad-brand-alert-error"
              role="alert"
              style={{ marginTop: 12 }}
            >
              <AlertCircle size={18} />

              <div>
                <p>{errors.logo}</p>

                <button
                  type="button"
                  className="ad-brand-secondary-btn"
                  disabled={isBusy}
                  onClick={() =>
                    clearFieldError("logo")
                  }
                  style={{ marginTop: 8 }}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <div className="ad-brand-image-guidelines">
            <strong>Logo guidelines</strong>

            <ul>
              <li>
                Minimum dimensions:
                100 × 100 pixels.
              </li>

              <li>
                Recommended dimensions:
                500 × 500 pixels.
              </li>

              <li>
                Maximum file size: 3 MB.
              </li>

              <li>
                Use a clear, high-quality logo
                with a transparent or clean
                background.
              </li>

              <li>
                Images are optimized on the
                backend before Cloudinary
                storage.
              </li>
            </ul>
          </div>
        </section>

        {/* ==================================
            3. BRAND SETTINGS
        ================================== */}

        <section className="ad-brand-form-section">
          <SectionHeading
            icon={Settings}
            title="Brand Settings"
            description="Configure brand availability and display preferences."
          />

          <div className="ad-brand-form-grid">

            {/* STATUS */}

            <div className="ad-brand-field">
              <label htmlFor="brandStatus">
                Brand Status
              </label>

              <select
                id="brandStatus"
                value={form.brandStatus}
                disabled={isBusy}
                aria-invalid={
                  Boolean(errors.brandStatus)
                }
                onChange={(event) =>
                  handleFieldChange(
                    "brandStatus",
                    event.target.value,
                  )
                }
              >
                <option value="Active">
                  Active
                </option>

                <option value="Inactive">
                  Inactive
                </option>
              </select>

              <FieldError
                message={errors.brandStatus}
              />

              <small>
                Active brands are eligible for
                use in the public product
                catalogue.
              </small>
            </div>

            {/* SORT ORDER */}

            <div className="ad-brand-field">
              <label htmlFor="brandSortOrder">
                Display Sort Order
              </label>

              <input
                id="brandSortOrder"
                type="number"
                min={0}
                step={1}
                max={Number.MAX_SAFE_INTEGER}
                value={form.brandSortOrder}
                disabled={isBusy}
                aria-invalid={
                  Boolean(
                    errors.brandSortOrder,
                  )
                }
                onChange={(event) =>
                  handleFieldChange(
                    "brandSortOrder",
                    event.target.value,
                  )
                }
              />

              <FieldError
                message={
                  errors.brandSortOrder
                }
              />

              <small>
                Lower numbers appear first
                when sorting by display order.
              </small>
            </div>

            {/* FEATURED BRAND */}

            <div className="ad-brand-full-width">
              <label className="ad-brand-checkbox-card">
                <input
                  type="checkbox"
                  checked={form.brandFeatured}
                  disabled={isBusy}
                  onChange={(event) =>
                    handleFieldChange(
                      "brandFeatured",
                      event.target.checked,
                    )
                  }
                />

                <div>
                  <strong>
                    Featured Brand
                  </strong>

                  <small>
                    Mark this brand for featured
                    brand sections on the
                    customer website.
                  </small>
                </div>
              </label>
            </div>
          </div>

          {form.brandStatus === "Inactive" &&
            form.brandFeatured && (
              <div
                className="ad-brand-alert ad-brand-alert-info"
                style={{ marginTop: 16 }}
              >
                <Info size={18} />

                <p>
                  This brand is marked as featured
                  but is currently inactive.
                  It should only appear in public
                  featured sections after activation.
                </p>
              </div>
            )}
        </section>

        {/* ==================================
            4. SEO CONFIGURATION
        ================================== */}

        <section className="ad-brand-form-section">
          <SectionHeading
            icon={Globe}
            title="SEO Configuration"
            description="Configure optional search engine metadata."
          />

          <div className="ad-brand-form-grid">

            {/* META TITLE */}

            <div className="ad-brand-field ad-brand-full-width">
              <label htmlFor="brandMetaTitle">
                Meta Title
              </label>

              <input
                id="brandMetaTitle"
                type="text"
                value={form.brandSEO.metaTitle}
                placeholder="e.g. Shop Nike Products"
                maxLength={160}
                disabled={isBusy}
                aria-invalid={
                  Boolean(errors.metaTitle)
                }
                onChange={(event) =>
                  handleSEOChange(
                    "metaTitle",
                    event.target.value,
                  )
                }
              />

              <span className="ad-brand-character-count">
                {form.brandSEO.metaTitle.length}
                /160
              </span>

              <FieldError
                message={errors.metaTitle}
              />

              <small>
                Recommended length:
                approximately 50–60 characters.
              </small>
            </div>

            {/* META DESCRIPTION */}

            <div className="ad-brand-field ad-brand-full-width">
              <label htmlFor="brandMetaDescription">
                Meta Description
              </label>

              <textarea
                id="brandMetaDescription"
                value={
                  form.brandSEO.metaDescription
                }
                placeholder="Describe the brand for search engine results..."
                rows={4}
                maxLength={320}
                disabled={isBusy}
                aria-invalid={
                  Boolean(
                    errors.metaDescription,
                  )
                }
                onChange={(event) =>
                  handleSEOChange(
                    "metaDescription",
                    event.target.value,
                  )
                }
              />

              <span className="ad-brand-character-count">
                {
                  form.brandSEO.metaDescription
                    .length
                }
                /320
              </span>

              <FieldError
                message={
                  errors.metaDescription
                }
              />

              <small>
                Recommended length:
                approximately 150–160 characters.
              </small>
            </div>
          </div>
        </section>

        {/* ==================================
            FORM ERROR
        ================================== */}

        {(submitError || createBrandError) && (
          <div
            className="ad-brand-alert ad-brand-alert-error"
            role="alert"
          >
            <AlertCircle size={20} />

            <div>
              <strong>
                {createBrandError ||
                  submitError}
              </strong>

              {createBrandValidationErrors
                ?.length > 0 && (
                <ul>
                  {createBrandValidationErrors.map(
                    (message, index) => (
                      <li key={index}>
                        {message}
                      </li>
                    ),
                  )}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* ==================================
            FORM ACTIONS
        ================================== */}

        <div className="ad-brand-form-actions">
          <button
            type="button"
            className="ad-brand-secondary-btn"
            disabled={isBusy}
            onClick={() =>
              navigate("/admin/brands")
            }
          >
            Cancel
          </button>

          <button
            type="button"
            className="ad-brand-secondary-btn"
            disabled={isBusy}
            onClick={resetForm}
          >
            <RefreshCw size={16} />
            Reset
          </button>

          <button
            type="submit"
            className="ad-brand-primary-btn"
            disabled={isBusy}
          >
            {isCreatingBrand ? (
              <>
                <Loader2
                  size={17}
                  className="ad-brand-spinner"
                />
                Creating Brand...
              </>
            ) : (
              <>
                <Save size={17} />
                Create Brand
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateBrand;