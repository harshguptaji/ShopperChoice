import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Link,
  useParams,
  useLocation,
  useNavigate,
} from "react-router";

import {
  useDispatch,
  useSelector,
} from "react-redux";

import {
  ArrowLeft,
  Pencil,
  RefreshCw,
  ImageOff,
  UploadCloud,
  Trash2,
  Globe,
  Package,
  CheckCircle2,
  XCircle,
  FileText,
  Archive,
  Star,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Save,
  X,
  Power,
  Info,
} from "lucide-react";

import {
  getBrandById,
  editBrand,
  updateBrandStatus,
  uploadBrandLogo,
  deleteBrandLogo,
  clearSelectedBrand,
  clearUpdateBrandState,
} from "../../../features/admin/brands/adminBrandSlice";

import "../../styling/Brands.css";

// ==========================================
// CONSTANTS
// ==========================================

const MAX_LOGO_SIZE = 3 * 1024 * 1024;

const MAX_IMAGE_PIXELS = 25_000_000;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

const MODAL_CONFIG = {
  edit: {
    title: "Edit Brand Information",
    description:
      "Update basic information and display settings.",
    button: "Save Changes",
  },

  seo: {
    title: "Edit SEO Configuration",
    description:
      "Update search engine metadata for this brand.",
    button: "Save SEO",
  },

  status: {
    title: "Update Brand Status",
    description:
      "Manage the availability of this brand.",
    button: "Confirm Status Change",
  },

  logo: {
    title: "Upload Brand Logo",
    description:
      "Select a new logo for this brand.",
    button: "Upload Logo",
  },

  deleteLogo: {
    title: "Remove Brand Logo",
    description:
      "Remove the existing logo from this brand.",
    button: "Remove Logo",
  },
};

// ==========================================
// FORMAT DATE
// ==========================================

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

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
// VALIDATE LOGO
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
    throw new Error("Selected image is empty");
  }

  if (file.size > MAX_LOGO_SIZE) {
    throw new Error(
      "Logo must not exceed 3 MB",
    );
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const dimensions = await new Promise(
      (resolve, reject) => {
        const image = new window.Image();

        image.onload = () =>
          resolve({
            width: image.naturalWidth,
            height: image.naturalHeight,
          });

        image.onerror = () =>
          reject(
            new Error(
              "Unable to read the selected image",
            ),
          );

        image.src = objectUrl;
      },
    );

    if (
      dimensions.width < 100 ||
      dimensions.height < 100
    ) {
      throw new Error(
        "Minimum logo dimensions are 100 × 100 pixels",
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
// REUSABLE STATUS BADGE
// ==========================================

const StatusBadge = ({ status }) => (
  <span
    className={`ad-brand-status ${
      status === "Active"
        ? "ad-brand-status-active"
        : "ad-brand-status-inactive"
    }`}
  >
    <span className="ad-brand-status-dot" />

    {status}
  </span>
);

// ==========================================
// REUSABLE DETAIL ITEM
// ==========================================

const DetailItem = ({ label, value }) => (
  <div className="ad-brand-detail-item">
    <span>{label}</span>

    <strong>
      {value === null ||
      value === undefined ||
      value === ""
        ? "Not provided"
        : value}
    </strong>
  </div>
);

// ==========================================
// REUSABLE STAT CARD
// ==========================================

const ProductStatCard = ({
  label,
  value,
  icon: Icon,
  color,
}) => (
  <div className="ad-brand-stat-card">
    <div className="ad-brand-stat-top">
      <span>{label}</span>

      <div
        className={`ad-brand-stat-icon ad-brand-stat-${color}`}
      >
        <Icon size={20} />
      </div>
    </div>

    <strong>{value ?? "—"}</strong>

    <small>Associated products</small>
  </div>
);

// ==========================================
// REUSABLE ALERT
// ==========================================

const AlertMessage = ({
  type = "error",
  message,
  errors = [],
}) => {
  if (!message && errors.length === 0) {
    return null;
  }

  const Icon =
    type === "success"
      ? CheckCircle2
      : type === "warning"
        ? AlertTriangle
        : type === "info"
          ? Info
          : AlertCircle;

  return (
    <div
      className={`ad-brand-alert ad-brand-alert-${type}`}
      role={type === "error" ? "alert" : "status"}
    >
      <Icon size={19} />

      <div>
        {message && <p>{message}</p>}

        {errors.length > 0 && (
          <ul>
            {errors.map((error, index) => (
              <li key={index}>
                {typeof error === "string"
                  ? error
                  : error?.message ||
                    "Invalid field"}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

// ==========================================
// MAIN COMPONENT
// ==========================================

const BrandDetails = () => {
  const { id: brandId } = useParams();

  const dispatch = useDispatch();

  const location = useLocation();

  const navigate = useNavigate();

  const {
    selectedBrand,
    selectedBrandId,
    isBrandDetailsLoading,
    brandDetailsError,
    isUpdatingBrand,
    isCreatingBrand,
    updateBrandError,
    updateBrandValidationErrors,
    imageCleanupPending,
    needsDetailsRefresh,
  } = useSelector(
    (state) => state.adminBrand,
  );

  // Only display the currently requested brand.

  const brand =
    String(selectedBrandId) === String(brandId)
      ? selectedBrand
      : null;

  // ========================================
  // LOCAL STATE
  // ========================================

  const [modalType, setModalType] =
    useState(null);

  const [form, setForm] = useState({});

  const [modalError, setModalError] =
    useState("");

  const [successMessage, setSuccessMessage] =
    useState("");

  const [logoFile, setLogoFile] =
    useState(null);

  const [logoPreview, setLogoPreview] =
    useState("");

  const [logoDimensions, setLogoDimensions] =
    useState(null);

  const [logoError, setLogoError] =
    useState("");

  const [imageFailed, setImageFailed] =
    useState(false);

  const [isValidatingLogo, setIsValidatingLogo] =
    useState(false);

  // ========================================
  // REFS
  // ========================================

  const dialogRef = useRef(null);

  const fileInputRef = useRef(null);

  const mutationLockRef = useRef(false);

  const generationRef = useRef(0);

  const logoRequestRef = useRef(0);

  const isBusy =
    isUpdatingBrand ||
    isCreatingBrand ||
    isValidatingLogo;

  const modalConfig =
    MODAL_CONFIG[modalType];

  // ========================================
  // FETCH BRAND DETAILS
  // ========================================

  useEffect(() => {
    if (!brandId) return;

    generationRef.current += 1;

    logoRequestRef.current += 1;

    setModalType(null);

    setForm({});

    setModalError("");

    setSuccessMessage("");

    setLogoFile(null);

    setLogoDimensions(null);

    setLogoError("");

    setIsValidatingLogo(false);

    dispatch(clearUpdateBrandState());

    dispatch(getBrandById(brandId));

    return () => {
      generationRef.current += 1;

      logoRequestRef.current += 1;

      dispatch(clearSelectedBrand());

      dispatch(clearUpdateBrandState());
    };
  }, [dispatch, brandId]);

  // ========================================
  // HANDLE CREATION SUCCESS MESSAGE
  // ========================================

  useEffect(() => {
    if (!location.state?.successMessage) {
      return;
    }

    setSuccessMessage(
      location.state.successMessage,
    );

    navigate(
      `${location.pathname}${location.search}${location.hash}`,
      {
        replace: true,
        state: null,
      },
    );
  }, [
    location.state,
    location.pathname,
    location.search,
    location.hash,
    navigate,
  ]);

  // ========================================
  // REFRESH AFTER MUTATION
  // ========================================

  useEffect(() => {
    if (
      needsDetailsRefresh &&
      String(selectedBrandId) ===
        String(brandId)
    ) {
      dispatch(getBrandById(brandId));
    }
  }, [
    dispatch,
    needsDetailsRefresh,
    selectedBrandId,
    brandId,
  ]);

  // ========================================
  // RESET IMAGE ERROR
  // ========================================

  useEffect(() => {
    setImageFailed(false);
  }, [brand?.brandLogo?.url]);

  // ========================================
  // LOGO PREVIEW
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
  // NATIVE MODAL CONTROL
  // ========================================

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (modalType && !dialog.open) {
      dialog.showModal();
    }

    if (!modalType && dialog.open) {
      dialog.close();
    }
  }, [modalType]);

  // ========================================
  // RESET LOGO SELECTION
  // ========================================

  const resetLogoSelection = () => {
    logoRequestRef.current += 1;

    setLogoFile(null);

    setLogoPreview("");

    setLogoDimensions(null);

    setLogoError("");

    setIsValidatingLogo(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // ========================================
  // OPEN MODAL
  // ========================================

  const openModal = (type) => {
    if (
      !brand ||
      isBusy ||
      mutationLockRef.current ||
      needsDetailsRefresh ||
      isBrandDetailsLoading
    ) {
      return;
    }

    dispatch(clearUpdateBrandState());

    setModalError("");

    setSuccessMessage("");

    resetLogoSelection();

    switch (type) {
      case "edit":
        setForm({
          brandName: brand.brandName || "",

          brandDescription:
            brand.brandDescription || "",

          brandFeatured: Boolean(
            brand.brandFeatured,
          ),

          brandSortOrder: String(
            brand.brandSortOrder ?? 0,
          ),
        });

        break;

      case "seo":
        setForm({
          metaTitle:
            brand.brandSEO?.metaTitle || "",

          metaDescription:
            brand.brandSEO?.metaDescription ||
            "",
        });

        break;

      case "status":
        setForm({
          brandStatus:
            brand.brandStatus === "Active"
              ? "Inactive"
              : "Active",
        });

        break;

      default:
        setForm({});
    }

    setModalType(type);
  };

  // ========================================
  // CLOSE MODAL
  // ========================================

  const closeModal = () => {
    if (
      isBusy ||
      mutationLockRef.current
    ) {
      return;
    }

    setModalType(null);

    setModalError("");

    setForm({});

    resetLogoSelection();

    dispatch(clearUpdateBrandState());
  };

  // ========================================
  // HANDLE ESCAPE
  // ========================================

  const handleModalCancel = (event) => {
    event.preventDefault();

    closeModal();
  };

  // ========================================
  // HANDLE BACKDROP CLICK
  // ========================================

  const handleBackdropClick = (event) => {
    if (event.target !== event.currentTarget) {
      return;
    }

    const rect =
      event.currentTarget.getBoundingClientRect();

    const clickedOutside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;

    if (clickedOutside) {
      closeModal();
    }
  };

  // ========================================
  // HANDLE FORM FIELD
  // ========================================

  const handleFieldChange = (
    field,
    value,
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setModalError("");

    if (updateBrandError) {
      dispatch(clearUpdateBrandState());
    }
  };

  // ========================================
  // SELECT LOGO
  // ========================================

  const handleLogoSelection = async (file) => {
    if (
      !file ||
      isUpdatingBrand ||
      isCreatingBrand ||
      mutationLockRef.current
    ) {
      return;
    }

    const requestId =
      ++logoRequestRef.current;

    const generation =
      generationRef.current;

    setLogoError("");

    setModalError("");

    setLogoFile(null);

    setLogoDimensions(null);

    setIsValidatingLogo(true);

    try {
      const dimensions =
        await validateLogo(file);

      if (
        requestId !== logoRequestRef.current ||
        generation !== generationRef.current
      ) {
        return;
      }

      setLogoFile(file);

      setLogoDimensions(dimensions);
    } catch (error) {
      if (
        requestId !== logoRequestRef.current ||
        generation !== generationRef.current
      ) {
        return;
      }

      setLogoError(
        error.message ||
          "Invalid brand logo",
      );
    } finally {
      if (
        requestId === logoRequestRef.current &&
        generation === generationRef.current
      ) {
        setIsValidatingLogo(false);
      }
    }
  };

  // ========================================
  // FILE INPUT HANDLER
  // ========================================

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (file) {
      handleLogoSelection(file);
    }
  };

  // ========================================
  // DRAG AND DROP
  // ========================================

  const handleLogoDrop = (event) => {
    event.preventDefault();

    if (isBusy) return;

    const files = event.dataTransfer.files;

    if (files.length > 1) {
      setLogoError(
        "Only one brand logo is allowed",
      );

      return;
    }

    if (files[0]) {
      handleLogoSelection(files[0]);
    }
  };

  // ========================================
  // VALIDATE BASIC INFORMATION
  // ========================================

  const validateBasicInformation = () => {
    const name = form.brandName?.trim();

    if (
      !name ||
      name.length < 2 ||
      name.length > 100
    ) {
      return "Brand name must contain 2 to 100 characters";
    }

    if (
      form.brandDescription?.trim().length >
      2000
    ) {
      return "Description must not exceed 2000 characters";
    }

    const sortOrder = Number(
      form.brandSortOrder,
    );

    if (
      !/^\d+$/.test(
        String(form.brandSortOrder),
      ) ||
      !Number.isSafeInteger(sortOrder) ||
      sortOrder < 0
    ) {
      return "Sort order must be a non-negative whole number";
    }

    if (
      typeof form.brandFeatured !== "boolean"
    ) {
      return "Invalid featured setting";
    }

    return "";
  };

  // ========================================
  // VALIDATE SEO
  // ========================================

  const validateSEO = () => {
    if (
      form.metaTitle?.trim().length > 160
    ) {
      return "Meta title must not exceed 160 characters";
    }

    if (
      form.metaDescription?.trim().length > 320
    ) {
      return "Meta description must not exceed 320 characters";
    }

    return "";
  };

  // ========================================
  // SUBMIT MODAL
  // ========================================

  const handleModalSubmit = async (event) => {
    event.preventDefault();

    if (
      !brand ||
      !modalType ||
      isBusy ||
      mutationLockRef.current
    ) {
      return;
    }

    setModalError("");

    let action;

    switch (modalType) {
      // ====================================
      // EDIT BASIC INFORMATION
      // ====================================

      case "edit": {
        const validationError =
          validateBasicInformation();

        if (validationError) {
          setModalError(validationError);
          return;
        }

        action = editBrand({
          brandId,

          brandData: {
            brandName:
              form.brandName.trim(),

            brandDescription:
              form.brandDescription.trim(),

            brandFeatured:
              form.brandFeatured,

            brandSortOrder: Number(
              form.brandSortOrder,
            ),
          },
        });

        break;
      }

      // ====================================
      // EDIT SEO
      // ====================================

      case "seo": {
        const validationError =
          validateSEO();

        if (validationError) {
          setModalError(validationError);
          return;
        }

        action = editBrand({
          brandId,

          brandData: {
            brandSEO: {
              metaTitle:
                form.metaTitle.trim(),

              metaDescription:
                form.metaDescription.trim(),
            },
          },
        });

        break;
      }

      // ====================================
      // UPDATE STATUS
      // ====================================

      case "status": {
        if (
          !["Active", "Inactive"].includes(
            form.brandStatus,
          )
        ) {
          setModalError(
            "Invalid brand status",
          );

          return;
        }

        action = updateBrandStatus({
          brandId,

          brandStatus: form.brandStatus,
        });

        break;
      }

      // ====================================
      // UPLOAD LOGO
      // ====================================

      case "logo": {
        if (!logoFile || logoError) {
          setModalError(
            logoError ||
              "Please select a valid logo",
          );

          return;
        }

        action = uploadBrandLogo({
          brandId,
          logo: logoFile,
        });

        break;
      }

      // ====================================
      // REMOVE LOGO
      // ====================================

      case "deleteLogo": {
        action = deleteBrandLogo({
          brandId,
        });

        break;
      }

      default:
        return;
    }

    const generation =
      generationRef.current;

    mutationLockRef.current = true;

    dispatch(clearUpdateBrandState());

    try {
      const response =
        await dispatch(action).unwrap();

      if (
        generation !== generationRef.current
      ) {
        return;
      }

      setSuccessMessage(
        response.message ||
          "Brand updated successfully",
      );

      setModalType(null);

      setModalError("");

      setForm({});

      resetLogoSelection();

      // Do not clear update state here.
      // Cloudinary cleanup warnings must remain.
      //
      // Redux needsDetailsRefresh will trigger
      // a fresh GET request automatically.
    } catch (error) {
      if (
        generation !== generationRef.current
      ) {
        return;
      }

      setModalError(
        error?.message ||
          "Unable to update brand",
      );
    } finally {
      mutationLockRef.current = false;
    }
  };

  // ========================================
  // MANUAL REFRESH
  // ========================================

  const handleRefresh = () => {
    if (
      !brandId ||
      isUpdatingBrand
    ) {
      return;
    }

    dispatch(getBrandById(brandId));
  };

  // ========================================
  // INITIAL LOADING
  // ========================================

  if (!brand && !brandDetailsError) {
    return (
      <div className="ad-brand-page">
        <Link
          to="/admin/brands"
          className="ad-brand-back"
        >
          <ArrowLeft size={17} />
          Back to Brands
        </Link>

        <div className="ad-brand-content">
          <div
            className="ad-brand-loading"
            role="status"
          >
            <Loader2
              size={32}
              className="ad-brand-spinner"
            />

            <p>Loading brand details...</p>
          </div>
        </div>
      </div>
    );
  }

  // ========================================
  // INITIAL ERROR
  // ========================================

  if (!brand && brandDetailsError) {
    return (
      <div className="ad-brand-page">
        <Link
          to="/admin/brands"
          className="ad-brand-back"
        >
          <ArrowLeft size={17} />
          Back to Brands
        </Link>

        <div className="ad-brand-content">
          <div
            className="ad-brand-error-state"
            role="alert"
          >
            <AlertCircle size={36} />

            <h3>Unable to load brand</h3>

            <p>{brandDetailsError}</p>

            <button
              type="button"
              className="ad-brand-primary-btn"
              onClick={handleRefresh}
            >
              <RefreshCw size={16} />
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ========================================
  // DERIVED VALUES
  // ========================================

  const productStats =
    brand.productStats || {};

  const hasLogo = Boolean(
    brand.brandLogo?.url ||
      brand.brandLogo?.publicId,
  );

  const canEdit =
    !isBusy &&
    !isBrandDetailsLoading &&
    !needsDetailsRefresh &&
    !brandDetailsError;

  const isDeactivating =
    form.brandStatus === "Inactive";

  // ========================================
  // MAIN RENDER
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

      {/* SUCCESS MESSAGE */}

      {successMessage && (
        <div style={{ marginBottom: 18 }}>
          <AlertMessage
            type="success"
            message={successMessage}
          />
        </div>
      )}

      {/* CLOUDINARY CLEANUP WARNING */}

      {imageCleanupPending && (
        <div style={{ marginBottom: 18 }}>
          <AlertMessage
            type="warning"
            message="Brand changes were saved successfully, but cleanup of the previous Cloudinary logo is pending."
          />
        </div>
      )}

      {/* REFRESH ERROR */}

      {brandDetailsError && (
        <div style={{ marginBottom: 18 }}>
          <AlertMessage
            message={`Unable to refresh brand details: ${brandDetailsError}. Displayed information may be outdated.`}
          />
        </div>
      )}

      {/* ==================================
          BRAND HEADER
      ================================== */}

      <div className="ad-brand-detail-header">

        <div className="ad-brand-detail-identity">

          <div className="ad-brand-detail-logo">
            {brand.brandLogo?.url &&
            !imageFailed ? (
              <img
                src={brand.brandLogo.url}
                alt={brand.brandName}
                onError={() =>
                  setImageFailed(true)
                }
              />
            ) : (
              <ImageOff size={30} />
            )}
          </div>

          <div className="ad-brand-detail-title">
            <h1>{brand.brandName}</h1>

            <p>{brand.brandSlug}</p>

            <div className="ad-brand-detail-badges">
              <StatusBadge
                status={brand.brandStatus}
              />

              {brand.brandFeatured && (
                <span className="ad-brand-featured">
                  <Star size={15} />
                  Featured Brand
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="ad-brand-detail-actions">
          <button
            type="button"
            className="ad-brand-icon-btn"
            onClick={handleRefresh}
            disabled={
              isBrandDetailsLoading ||
              isUpdatingBrand
            }
            aria-label="Refresh brand details"
            title="Refresh brand details"
          >
            <RefreshCw
              size={18}
              className={
                isBrandDetailsLoading
                  ? "ad-brand-spinner"
                  : ""
              }
            />
          </button>

          <button
            type="button"
            className="ad-brand-primary-btn"
            disabled={!canEdit}
            onClick={() => openModal("edit")}
          >
            <Pencil size={16} />
            Edit Brand
          </button>

          <button
            type="button"
            className={
              brand.brandStatus === "Active"
                ? "ad-brand-danger-btn"
                : "ad-brand-secondary-btn"
            }
            disabled={!canEdit}
            onClick={() => openModal("status")}
          >
            <Power size={16} />

            {brand.brandStatus === "Active"
              ? "Deactivate"
              : "Activate"}
          </button>
        </div>
      </div>

      {/* ==================================
          PRODUCT STATISTICS
      ================================== */}

      <div className="ad-brand-product-stats">
        <ProductStatCard
          label="Total Products"
          value={productStats.totalProducts}
          icon={Package}
          color="primary"
        />

        <ProductStatCard
          label="Active Products"
          value={productStats.activeProducts}
          icon={CheckCircle2}
          color="success"
        />

        <ProductStatCard
          label="Inactive Products"
          value={productStats.inactiveProducts}
          icon={XCircle}
          color="danger"
        />

        <ProductStatCard
          label="Draft Products"
          value={productStats.draftProducts}
          icon={FileText}
          color="warning"
        />

        <ProductStatCard
          label="Archived Products"
          value={productStats.archivedProducts}
          icon={Archive}
          color="primary"
        />
      </div>

      {/* ==================================
          DETAILS GRID
      ================================== */}

      <div className="ad-brand-details-grid">

        {/* BASIC INFORMATION */}

        <section className="ad-brand-detail-card">
          <div className="ad-brand-detail-card-header">
            <h2>Basic Information</h2>

            <button
              type="button"
              className="ad-brand-secondary-btn"
              disabled={!canEdit}
              onClick={() => openModal("edit")}
            >
              <Pencil size={15} />
              Edit
            </button>
          </div>

          <DetailItem
            label="Brand Name"
            value={brand.brandName}
          />

          <DetailItem
            label="Brand Slug"
            value={brand.brandSlug}
          />

          <DetailItem
            label="Description"
            value={brand.brandDescription}
          />

          <DetailItem
            label="Display Sort Order"
            value={brand.brandSortOrder ?? 0}
          />

          <DetailItem
            label="Featured Brand"
            value={
              brand.brandFeatured
                ? "Yes"
                : "No"
            }
          />

          <div className="ad-brand-detail-item">
            <span>Brand Status</span>

            <div>
              <StatusBadge
                status={brand.brandStatus}
              />
            </div>
          </div>
        </section>

        {/* BRAND LOGO */}

        <section className="ad-brand-detail-card">
          <div className="ad-brand-detail-card-header">
            <h2>Brand Logo</h2>
          </div>

          {brand.brandLogo?.url &&
          !imageFailed ? (
            <div className="ad-brand-logo-preview">
              <div className="ad-brand-logo-preview-image">
                <img
                  src={brand.brandLogo.url}
                  alt={brand.brandName}
                  onError={() =>
                    setImageFailed(true)
                  }
                />
              </div>

              <div className="ad-brand-logo-preview-info">
                <strong>Current Brand Logo</strong>

                <p>
                  Stored securely on Cloudinary.
                </p>

                <p>
                  Replacing the logo will update
                  the existing brand image.
                </p>
              </div>
            </div>
          ) : (
            <div className="ad-brand-logo-upload">
              <div className="ad-brand-upload-icon">
                <ImageOff size={28} />
              </div>

              <strong>
                {hasLogo
                  ? "Logo unavailable"
                  : "No logo uploaded"}
              </strong>

              <p>
                Upload an official logo for
                this brand.
              </p>
            </div>
          )}

          <div className="ad-brand-logo-actions">
            <button
              type="button"
              className="ad-brand-primary-btn"
              disabled={!canEdit}
              onClick={() => openModal("logo")}
            >
              <UploadCloud size={16} />

              {hasLogo
                ? "Replace Logo"
                : "Upload Logo"}
            </button>

            {hasLogo && (
              <button
                type="button"
                className="ad-brand-danger-btn"
                disabled={!canEdit}
                onClick={() =>
                  openModal("deleteLogo")
                }
              >
                <Trash2 size={16} />
                Remove Logo
              </button>
            )}
          </div>

          <div className="ad-brand-image-guidelines">
            Recommended logo dimensions:
            500 × 500 pixels.
            Maximum upload size: 3 MB.
          </div>
        </section>

        {/* SEO INFORMATION */}

        <section className="ad-brand-detail-card">
          <div className="ad-brand-detail-card-header">
            <h2>SEO Configuration</h2>

            <button
              type="button"
              className="ad-brand-secondary-btn"
              disabled={!canEdit}
              onClick={() => openModal("seo")}
            >
              <Globe size={15} />
              Edit SEO
            </button>
          </div>

          <DetailItem
            label="Meta Title"
            value={brand.brandSEO?.metaTitle}
          />

          <DetailItem
            label="Meta Description"
            value={
              brand.brandSEO?.metaDescription
            }
          />
        </section>

        {/* RECORD INFORMATION */}

        <section className="ad-brand-detail-card">
          <div className="ad-brand-detail-card-header">
            <h2>Record Information</h2>
          </div>

          <DetailItem
            label="Brand ID"
            value={brand._id}
          />

          <DetailItem
            label="Created On"
            value={formatDate(brand.createdAt)}
          />

          <DetailItem
            label="Last Updated"
            value={formatDate(brand.updatedAt)}
          />
        </section>
      </div>

      {/* ==================================
          CENTERED NATIVE MODAL
      ================================== */}

      <dialog
        ref={dialogRef}
        className="ad-brand-modal"
        aria-labelledby="brand-modal-title"
        onCancel={handleModalCancel}
        onClick={handleBackdropClick}
      >
        {modalType && modalConfig && (
          <>
            {/* MODAL HEADER */}

            <div className="ad-brand-modal-header">
              <div>
                <h2 id="brand-modal-title">
                  {modalConfig.title}
                </h2>

                <p>
                  {modalConfig.description}
                </p>
              </div>

              <button
                type="button"
                className="ad-brand-modal-close"
                disabled={isBusy}
                onClick={closeModal}
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            {/* MODAL FORM */}

            <form
              className="ad-brand-modal-form"
              onSubmit={handleModalSubmit}
              noValidate
            >
              <div className="ad-brand-modal-body">

                {/* ==========================
                    EDIT BASIC INFORMATION
                ========================== */}

                {modalType === "edit" && (
                  <div className="ad-brand-form-grid">

                    <div className="ad-brand-field ad-brand-full-width">
                      <label htmlFor="editBrandName">
                        Brand Name
                        <span className="ad-brand-required">
                          *
                        </span>
                      </label>

                      <input
                        id="editBrandName"
                        type="text"
                        value={form.brandName}
                        maxLength={100}
                        disabled={isBusy}
                        required
                        onChange={(event) =>
                          handleFieldChange(
                            "brandName",
                            event.target.value,
                          )
                        }
                      />
                    </div>

                    <div className="ad-brand-field ad-brand-full-width">
                      <label htmlFor="editBrandSlug">
                        Brand Slug
                      </label>

                      <input
                        id="editBrandSlug"
                        type="text"
                        value={brand.brandSlug}
                        readOnly
                      />

                      <small>
                        Brand slug cannot be
                        modified after creation.
                      </small>
                    </div>

                    <div className="ad-brand-field ad-brand-full-width">
                      <label htmlFor="editBrandDescription">
                        Brand Description
                      </label>

                      <textarea
                        id="editBrandDescription"
                        value={
                          form.brandDescription
                        }
                        rows={5}
                        maxLength={2000}
                        disabled={isBusy}
                        onChange={(event) =>
                          handleFieldChange(
                            "brandDescription",
                            event.target.value,
                          )
                        }
                      />

                      <span className="ad-brand-character-count">
                        {
                          form.brandDescription
                            ?.length
                        }
                        /2000
                      </span>
                    </div>

                    <div className="ad-brand-field ad-brand-full-width">
                      <label htmlFor="editBrandSortOrder">
                        Display Sort Order
                      </label>

                      <input
                        id="editBrandSortOrder"
                        type="number"
                        min={0}
                        step={1}
                        max={
                          Number.MAX_SAFE_INTEGER
                        }
                        value={
                          form.brandSortOrder
                        }
                        disabled={isBusy}
                        onChange={(event) =>
                          handleFieldChange(
                            "brandSortOrder",
                            event.target.value,
                          )
                        }
                      />
                    </div>

                    <div className="ad-brand-full-width">
                      <label className="ad-brand-checkbox-card">
                        <input
                          type="checkbox"
                          checked={
                            form.brandFeatured
                          }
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
                            Include this brand
                            in eligible featured
                            brand sections.
                          </small>
                        </div>
                      </label>
                    </div>
                  </div>
                )}

                {/* ==========================
                    EDIT SEO
                ========================== */}

                {modalType === "seo" && (
                  <div className="ad-brand-form-grid">

                    <div className="ad-brand-field ad-brand-full-width">
                      <label htmlFor="editMetaTitle">
                        Meta Title
                      </label>

                      <input
                        id="editMetaTitle"
                        type="text"
                        value={form.metaTitle}
                        maxLength={160}
                        disabled={isBusy}
                        onChange={(event) =>
                          handleFieldChange(
                            "metaTitle",
                            event.target.value,
                          )
                        }
                      />

                      <span className="ad-brand-character-count">
                        {form.metaTitle?.length}
                        /160
                      </span>

                      <small>
                        Recommended length:
                        50–60 characters.
                      </small>
                    </div>

                    <div className="ad-brand-field ad-brand-full-width">
                      <label htmlFor="editMetaDescription">
                        Meta Description
                      </label>

                      <textarea
                        id="editMetaDescription"
                        value={
                          form.metaDescription
                        }
                        rows={5}
                        maxLength={320}
                        disabled={isBusy}
                        onChange={(event) =>
                          handleFieldChange(
                            "metaDescription",
                            event.target.value,
                          )
                        }
                      />

                      <span className="ad-brand-character-count">
                        {
                          form.metaDescription
                            ?.length
                        }
                        /320
                      </span>

                      <small>
                        Recommended length:
                        150–160 characters.
                      </small>
                    </div>
                  </div>
                )}

                {/* ==========================
                    UPDATE STATUS
                ========================== */}

                {modalType === "status" && (
                  <>
                    <DetailItem
                      label="Brand"
                      value={brand.brandName}
                    />

                    <div className="ad-brand-detail-item">
                      <span>Current Status</span>

                      <div>
                        <StatusBadge
                          status={
                            brand.brandStatus
                          }
                        />
                      </div>
                    </div>

                    <div className="ad-brand-detail-item">
                      <span>New Status</span>

                      <div>
                        <StatusBadge
                          status={
                            form.brandStatus
                          }
                        />
                      </div>
                    </div>

                    <AlertMessage
                      type={
                        isDeactivating
                          ? "warning"
                          : "info"
                      }
                      message={
                        isDeactivating
                          ? "Deactivating this brand will make it unavailable for active catalogue use. Existing product records will not be deleted."
                          : "Activating this brand will make it eligible for active catalogue use."
                      }
                    />

                    {isDeactivating &&
                      productStats.activeProducts >
                        0 && (
                        <AlertMessage
                          type="warning"
                          message={`This brand currently has ${productStats.activeProducts} active products. The backend will prevent deactivation while active products are associated with it.`}
                        />
                      )}
                  </>
                )}

                {/* ==========================
                    UPLOAD LOGO
                ========================== */}

                {modalType === "logo" && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="ad-brand-file-input"
                      accept={
                        ALLOWED_IMAGE_TYPES.join(
                          ",",
                        )
                      }
                      disabled={isBusy}
                      onChange={handleFileChange}
                      aria-label="Select new brand logo"
                    />

                    {isValidatingLogo ? (
                      <div
                        className="ad-brand-logo-upload"
                        role="status"
                      >
                        <Loader2
                          size={30}
                          className="ad-brand-spinner"
                        />

                        <strong>
                          Validating logo...
                        </strong>
                      </div>
                    ) : logoFile &&
                      logoPreview ? (
                      <div className="ad-brand-logo-preview">
                        <div className="ad-brand-logo-preview-image">
                          <img
                            src={logoPreview}
                            alt="New logo preview"
                          />
                        </div>

                        <div className="ad-brand-logo-preview-info">
                          <strong>
                            {logoFile.name}
                          </strong>

                          <p>
                            Size:{" "}
                            {formatFileSize(
                              logoFile.size,
                            )}
                          </p>

                          {logoDimensions && (
                            <p>
                              {
                                logoDimensions.width
                              }{" "}
                              ×{" "}
                              {
                                logoDimensions.height
                              }{" "}
                              px
                            </p>
                          )}

                          <div className="ad-brand-logo-actions">
                            <button
                              type="button"
                              className="ad-brand-secondary-btn"
                              disabled={isBusy}
                              onClick={() =>
                                fileInputRef.current?.click()
                              }
                            >
                              <UploadCloud size={15} />
                              Change
                            </button>

                            <button
                              type="button"
                              className="ad-brand-danger-btn"
                              disabled={isBusy}
                              onClick={
                                resetLogoSelection
                              }
                            >
                              <Trash2 size={15} />
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="ad-brand-logo-upload"
                        onDragOver={(event) =>
                          event.preventDefault()
                        }
                        onDrop={handleLogoDrop}
                      >
                        <div className="ad-brand-upload-icon">
                          <UploadCloud size={28} />
                        </div>

                        <strong>
                          Drag and drop your logo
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

                    <AlertMessage
                      message={logoError}
                    />

                    <div className="ad-brand-image-guidelines">
                      Minimum dimensions:
                      100 × 100 pixels.
                      Recommended:
                      500 × 500 pixels.
                      Images will be optimized
                      automatically on the backend.
                    </div>

                    {hasLogo && (
                      <AlertMessage
                        type="info"
                        message="The existing logo will be replaced only after the new logo is uploaded and saved successfully."
                      />
                    )}
                  </>
                )}

                {/* ==========================
                    DELETE LOGO
                ========================== */}

                {modalType === "deleteLogo" && (
                  <>
                    {brand.brandLogo?.url && (
                      <div className="ad-brand-logo-preview">
                        <div className="ad-brand-logo-preview-image">
                          <img
                            src={brand.brandLogo.url}
                            alt={brand.brandName}
                          />
                        </div>

                        <div className="ad-brand-logo-preview-info">
                          <strong>
                            {brand.brandName}
                          </strong>

                          <p>
                            Current brand logo
                          </p>
                        </div>
                      </div>
                    )}

                    <AlertMessage
                      type="warning"
                      message="Are you sure you want to remove this brand logo? The brand and its associated products will remain unchanged."
                    />

                    <p className="ad-brand-muted">
                      You can upload a new logo
                      at any time.
                    </p>
                  </>
                )}

                {/* MODAL ERRORS */}

                <AlertMessage
                  message={
                    modalError ||
                    updateBrandError
                  }
                  errors={
                    updateBrandValidationErrors
                  }
                />
              </div>

              {/* MODAL FOOTER */}

              <div className="ad-brand-modal-footer">
                <button
                  type="button"
                  className="ad-brand-secondary-btn"
                  disabled={isBusy}
                  onClick={closeModal}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className={
                    modalType === "deleteLogo" ||
                    (
                      modalType === "status" &&
                      isDeactivating
                    )
                      ? "ad-brand-danger-btn"
                      : "ad-brand-primary-btn"
                  }
                  disabled={
                    isBusy ||
                    (
                      modalType === "logo" &&
                      (!logoFile || Boolean(logoError))
                    )
                  }
                >
                  {isUpdatingBrand ? (
                    <>
                      <Loader2
                        size={17}
                        className="ad-brand-spinner"
                      />

                      Processing...
                    </>
                  ) : (
                    <>
                      {modalType === "deleteLogo" ? (
                        <Trash2 size={17} />
                      ) : modalType === "logo" ? (
                        <UploadCloud size={17} />
                      ) : modalType === "status" ? (
                        <Power size={17} />
                      ) : (
                        <Save size={17} />
                      )}

                      {modalConfig.button}
                    </>
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </dialog>
    </div>
  );
};

export default BrandDetails;