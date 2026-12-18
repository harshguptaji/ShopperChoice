
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  useDispatch,
  useSelector,
} from "react-redux";

import {
  useNavigate,
  useParams,
} from "react-router";

import {
  ArrowLeft,
  Pencil,
  RefreshCw,
  Package,
  Layers,
  ImageOff,
  Images,
  IndianRupee,
  Warehouse,
  Star,
  AlertCircle,
  LoaderCircle,
  X,
  Check,
  Settings,
  History,
  Info,
  ShieldCheck,
} from "lucide-react";

import {
  getProductById,
  updateProductStatus,
  clearSelectedProduct,
  clearProductMutation,
} from "../../../features/admin/products/adminProductSlice";

import adminApi from "../../../features/admin/auth/adminAuthAPI";

import "../../styling/Products.css";

// ==========================================
// CONFIGURATION
// ==========================================

const PRODUCT_TRANSITIONS = {
  Draft: ["Active", "Inactive", "Archived"],
  Active: ["Inactive", "Archived"],
  Inactive: ["Active", "Archived"],
  Archived: [],
};

const TABS = [
  {
    id: "overview",
    label: "Overview",
    icon: Info,
  },
  {
    id: "variants",
    label: "Variants",
    icon: Layers,
  },
  {
    id: "images",
    label: "Images",
    icon: Images,
  },
  {
    id: "inventory",
    label: "Inventory",
    icon: Warehouse,
  },
  {
    id: "settings",
    label: "Settings",
    icon: Settings,
  },
];

// ==========================================
// FORMAT HELPERS
// ==========================================

const currencyFormatter = new Intl.NumberFormat(
  "en-IN",
  {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  },
);

const formatMoney = (value) =>
  Number.isFinite(value)
    ? currencyFormatter.format(value / 100)
    : "—";

const formatPriceRange = (min, max) => {
  if (!Number.isFinite(min)) return "—";

  if (!Number.isFinite(max) || min === max) {
    return formatMoney(min);
  }

  return `${formatMoney(min)} – ${formatMoney(max)}`;
};

const formatNumber = (value) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-IN")
    : "—";

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const getId = (value) =>
  typeof value === "object"
    ? value?._id
    : value;

const formatValue = (value) => {
  if (value === true) return "Yes";
  if (value === false) return "No";

  if (Array.isArray(value)) {
    return value.map(formatValue).join(", ");
  }

  return value ?? "—";
};

// ==========================================
// STATUS BADGE
// ==========================================

const StatusBadge = ({ status }) => (
  <span
    className={`ad-prod-status ad-prod-status-${
      String(status || "").toLowerCase()
    }`}
  >
    <span className="ad-prod-status-dot" />
    {status || "Unknown"}
  </span>
);

// ==========================================
// INFORMATION FIELD
// ==========================================

const InfoField = ({ label, children }) => (
  <div className="ad-prod-info-field">
    <span>{label}</span>
    <div>{children ?? "—"}</div>
  </div>
);

// ==========================================
// SECTION
// ==========================================

const Section = ({
  title,
  description,
  action,
  children,
}) => (
  <section className="ad-prod-form-section">
    <div className="ad-prod-section-heading">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>

      {action}
    </div>

    <div className="ad-prod-section-body">
      {children}
    </div>
  </section>
);

// ==========================================
// STAT CARD
// ==========================================

const StatCard = ({
  label,
  value,
  description,
  icon: Icon,
  tone = "blue",
}) => (
  <div className="ad-prod-stat">
    <div className={`ad-prod-stat-icon ${tone}`}>
      <Icon size={22} />
    </div>

    <div className="ad-prod-stat-content">
      <span>{label}</span>
      <strong>{value}</strong>
      {description && <small>{description}</small>}
    </div>
  </div>
);

// ==========================================
// SAFE PRODUCT IMAGE
// ==========================================

const ProductImage = ({
  image,
  alt,
  className = "",
  onClick,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [image?.url]);

  const content =
    image?.url && !failed ? (
      <img
        src={image.url}
        alt={image.altText || alt || "Product image"}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    ) : (
      <div className="ad-prod-image-placeholder">
        <ImageOff size={28} />
      </div>
    );

  if (onClick) {
    return (
      <button
        type="button"
        className={`ad-prod-detail-image ${className}`}
        onClick={onClick}
        aria-label="View product image"
      >
        {content}
      </button>
    );
  }

  return (
    <div className={`ad-prod-detail-image ${className}`}>
      {content}
    </div>
  );
};

// ==========================================
// IMAGE GALLERY
// ==========================================

const ImageGallery = ({
  images = [],
  onPreview,
}) => {
  if (!images.length) {
    return (
      <div className="ad-prod-small-empty">
        <ImageOff size={22} />
        <span>No images uploaded</span>
      </div>
    );
  }

  const sortedImages = [...images].sort(
    (a, b) =>
      (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
  );

  return (
    <div className="ad-prod-gallery-grid">
      {sortedImages.map((image) => (
        <div
          className="ad-prod-gallery-item"
          key={image.publicId || image.url}
        >
          <ProductImage
            image={image}
            onClick={() => onPreview(image)}
          />

          {image.isPrimary && (
            <span className="ad-prod-primary-image-label">
              <Star size={12} />
              Primary
            </span>
          )}
        </div>
      ))}
    </div>
  );
};

// ==========================================
// CENTERED NATIVE MODAL
// ==========================================

const Modal = ({
  title,
  children,
  onClose,
  busy = false,
  wide = false,
}) => {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      className={`ad-prod-modal ${
        wide ? "ad-prod-modal-wide" : ""
      }`}
      onCancel={(event) => {
        event.preventDefault();

        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (
          event.target === event.currentTarget &&
          !busy
        ) {
          const rect =
            event.currentTarget.getBoundingClientRect();

          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          ) {
            onClose();
          }
        }
      }}
    >
      <div className="ad-prod-modal-header">
        <h2>{title}</h2>

        <button
          type="button"
          className="ad-prod-icon-btn"
          aria-label="Close modal"
          disabled={busy}
          onClick={onClose}
        >
          <X size={21} />
        </button>
      </div>

      {children}
    </dialog>
  );
};

// ==========================================
// MAIN PRODUCT DETAILS COMPONENT
// ==========================================

const ProductDetails = () => {
  const { id: productId } = useParams();

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const mutationLock = useRef(false);

  // ========================================
  // REDUX STATE
  // ========================================

  const {
    selectedProduct,
    selectedProductId,
    isDetailsLoading,
    isUpdating,
    isCreating,
    detailsError,
    needsDetailsRefresh,
    successMessage,
  } = useSelector((state) => state.adminProduct);

  const product =
    String(selectedProductId) === String(productId)
      ? selectedProduct
      : null;

  // ========================================
  // LOCAL STATE
  // ========================================

  const [activeTab, setActiveTab] =
    useState("overview");

  const [statusModal, setStatusModal] =
    useState(false);

  const [nextStatus, setNextStatus] =
    useState("");

  const [statusError, setStatusError] =
    useState("");

  const [previewImage, setPreviewImage] =
    useState(null);

  const [variantSearch, setVariantSearch] =
    useState("");

  const [variantStatusFilter, setVariantStatusFilter] =
    useState("");

  const [masterData, setMasterData] = useState({
    category: null,
    brand: null,
    attributes: [],
  });

  const [masterWarning, setMasterWarning] =
    useState("");

  const [masterLoading, setMasterLoading] =
    useState(false);

  // ========================================
  // FETCH PRODUCT
  // ========================================

  useEffect(() => {
    setActiveTab("overview");
    setStatusModal(false);
    setPreviewImage(null);
    setVariantSearch("");
    setVariantStatusFilter("");
    setStatusError("");

    dispatch(clearProductMutation());

    if (productId) {
      dispatch(getProductById(productId));
    }

    return () => {
      dispatch(clearSelectedProduct());
    };
  }, [dispatch, productId]);

  // ========================================
  // REFRESH AFTER MUTATIONS
  // ========================================

  useEffect(() => {
    if (
      productId &&
      selectedProductId === productId &&
      needsDetailsRefresh &&
      !isDetailsLoading &&
      !isUpdating
    ) {
      dispatch(getProductById(productId));
    }
  }, [
    dispatch,
    productId,
    selectedProductId,
    needsDetailsRefresh,
    isDetailsLoading,
    isUpdating,
  ]);

  // ========================================
  // FETCH CATEGORY, BRAND AND ATTRIBUTES
  // ========================================

  const categoryId = getId(product?.productCategory);
  const brandId = getId(product?.productBrand);

  useEffect(() => {
    let cancelled = false;

    setMasterData({
      category: null,
      brand: null,
      attributes: [],
    });

    setMasterWarning("");

    if (!categoryId) {
      setMasterLoading(false);
      return;
    }

    const load = async () => {
      setMasterLoading(true);

      const categoryPath =
        `/categories/${encodeURIComponent(categoryId)}`;

      const results = await Promise.allSettled([
        adminApi.get(categoryPath),

        brandId
          ? adminApi.get(
              `/brands/${encodeURIComponent(brandId)}`,
            )
          : Promise.resolve(null),

        adminApi.get(
          `${categoryPath}/product-form`,
        ),
      ]);

      if (cancelled) return;

      const [category, brand, attributes] = results;

      setMasterData({
        category:
          category.status === "fulfilled"
            ? category.value?.data?.data
            : null,

        brand:
          brand.status === "fulfilled"
            ? brand.value?.data?.data
            : null,

        attributes:
          attributes.status === "fulfilled"
            ? attributes.value?.data?.data?.attributes || []
            : [],
      });

      if (
        results.some(
          (result) => result.status === "rejected",
        )
      ) {
        setMasterWarning(
          "Some category, brand or attribute names could not be loaded. Stored IDs and values are displayed where necessary.",
        );
      }

      setMasterLoading(false);
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [categoryId, brandId, productId]);

  // ========================================
  // ATTRIBUTE DISPLAY HELPERS
  // ========================================

  const getAttribute = (attributeId) =>
    masterData.attributes.find(
      (attribute) =>
        String(attribute.attributeId) ===
        String(getId(attributeId)),
    );

  const getAttributeName = (attributeId) =>
    getAttribute(attributeId)?.attributeName ||
    attributeId?.attributeName ||
    String(getId(attributeId) || "Unknown attribute");

  const getAttributeValue = (
    attributeId,
    value,
  ) => {
    const attribute = getAttribute(attributeId);

    if (Array.isArray(value)) {
      return value
        .map((item) =>
          getAttributeValue(attributeId, item),
        )
        .join(", ");
    }

    const options = [
      ...(attribute?.categoryOptions || []),
      ...(attribute?.otherGlobalOptions || []),
    ];

    const option = options.find(
      (item) => item.value === value,
    );

    const label = option?.label ?? formatValue(value);

    return (
      typeof value === "number" &&
      attribute?.attributeUnit
    )
      ? `${label} ${attribute.attributeUnit}`
      : label;
  };

  // ========================================
  // STATUS MODAL
  // ========================================

  const openStatusModal = () => {
    setStatusError("");
    setNextStatus("");
    setStatusModal(true);
  };

  const closeStatusModal = () => {
    if (mutationLock.current || isUpdating) return;

    setStatusModal(false);
    setStatusError("");
    setNextStatus("");
  };

  const handleStatusUpdate = async () => {
    if (
      mutationLock.current ||
      isUpdating ||
      isCreating ||
      !product
    ) {
      return;
    }

    setStatusError("");

    const allowed =
      PRODUCT_TRANSITIONS[product.productStatus] || [];

    if (!allowed.includes(nextStatus)) {
      setStatusError("Select a valid product status");
      return;
    }

    if (
      nextStatus === "Archived" &&
      (
        product.productTotalStock > 0 ||
        (product.variants || []).some(
          (variant) => variant.variantReservedStock > 0,
        )
      )
    ) {
      setStatusError(
        "Clear physical stock and reservations before archiving.",
      );

      return;
    }

    mutationLock.current = true;

    try {
      await dispatch(
        updateProductStatus({
          productId,
          productStatus: nextStatus,
        }),
      ).unwrap();

      setStatusModal(false);
      setNextStatus("");

      // Redux invalidation triggers a fresh GET request.
    } catch (error) {
      setStatusError(
        error.message || "Unable to update status",
      );
    } finally {
      mutationLock.current = false;
    }
  };

  // ========================================
  // LOADING STATE
  // ========================================

  if (!product && !detailsError) {
    return (
      <div className="ad-prod-page">
        <div className="ad-prod-empty">
          <LoaderCircle
            size={34}
            className="ad-prod-spin"
          />

          <h3>Loading product...</h3>

          <p>Fetching complete product information.</p>
        </div>
      </div>
    );
  }

  // ========================================
  // ERROR STATE
  // ========================================

  if (!product && detailsError) {
    return (
      <div className="ad-prod-page">
        <div className="ad-prod-empty">
          <AlertCircle size={36} />

          <h3>Unable to load product</h3>

          <p>{detailsError.message}</p>

          <div className="ad-prod-actions">
            <button
              type="button"
              className="ad-prod-secondary"
              onClick={() =>
                navigate("/admin/products")
              }
            >
              <ArrowLeft size={16} />
              All Products
            </button>

            <button
              type="button"
              className="ad-prod-primary"
              onClick={() =>
                dispatch(getProductById(productId))
              }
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
  // DERIVED PRODUCT INFORMATION
  // ========================================

  const variants = product.variants || [];

  const commonImages = product.productImages || [];

  const sharedImages =
    product.productAttributeImages || [];

  const isArchived =
    product.productStatus === "Archived";

  const isBusy =
    isUpdating || isCreating || isDetailsLoading;

  const primaryImage =
    commonImages.find((image) => image.isPrimary) ||
    commonImages[0];

  const defaultVariant = variants.find(
    (variant) => variant.isDefaultVariant,
  );

  const totalReservedStock = variants.reduce(
    (sum, variant) =>
      sum + (variant.variantReservedStock || 0),
    0,
  );

  const activeVariants = variants.filter(
    (variant) => variant.variantStatus === "Active",
  );

  const totalImages =
    commonImages.length +
    sharedImages.reduce(
      (sum, group) =>
        sum + (group.images?.length || 0),
      0,
    ) +
    variants.reduce(
      (sum, variant) =>
        sum + (variant.variantImages?.length || 0),
      0,
    );

  const lowStockVariants = activeVariants.filter(
    (variant) =>
      variant.variantAvailableStock <=
      variant.variantLowStockThreshold,
  );

  const filteredVariants = variants.filter(
    (variant) => {
      const search = variantSearch.trim().toLowerCase();

      const searchableText = [
        variant.variantName,
        variant.variantSKU,
        variant.variantBarcode,
        ...(variant.variantAttributes || []).map(
          (item) =>
            getAttributeValue(
              item.attributeId,
              item.value,
            ),
        ),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        (!search || searchableText.includes(search)) &&
        (
          !variantStatusFilter ||
          variant.variantStatus === variantStatusFilter
        )
      );
    },
  );

  // ========================================
  // MAIN RENDER
  // ========================================

  return (
    <div className="ad-prod-page ad-prod-details">

      {/* ==================================
          PAGE HEADER
      ================================== */}

      <div className="ad-prod-header">
        <div className="ad-prod-heading">

          <button
            type="button"
            className="ad-prod-secondary"
            disabled={isUpdating}
            onClick={() =>
              navigate("/admin/products")
            }
          >
            <ArrowLeft size={16} />
            All Products
          </button>

          <h1>Product Details</h1>

          <p>
            Manage product information, variants,
            images and inventory.
          </p>
        </div>

        <div className="ad-prod-actions">

          <button
            type="button"
            className="ad-prod-secondary"
            disabled={isBusy}
            onClick={() =>
              dispatch(getProductById(productId))
            }
          >
            <RefreshCw
              size={17}
              className={
                isDetailsLoading ? "ad-prod-spin" : ""
              }
            />
            Refresh
          </button>

          {!isArchived && (
            <button
              type="button"
              className="ad-prod-primary"
              disabled={isBusy}
              onClick={() =>
                navigate(
                  `/admin/products/${productId}/edit`,
                )
              }
            >
              <Pencil size={17} />
              Edit Product
            </button>
          )}

        </div>
      </div>

      {/* SUCCESS MESSAGE */}

      {successMessage && (
        <div
          className="ad-prod-success"
          role="status"
        >
          <Check size={19} />
          <span>{successMessage}</span>

          <button
            type="button"
            className="ad-prod-icon-btn"
            aria-label="Dismiss message"
            onClick={() =>
              dispatch(clearProductMutation())
            }
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* REFRESH ERROR */}

      {detailsError && (
        <div className="ad-prod-error" role="alert">
          <AlertCircle size={19} />
          <span>{detailsError.message}</span>

          <button
            type="button"
            className="ad-prod-secondary"
            onClick={() =>
              dispatch(getProductById(productId))
            }
          >
            Retry
          </button>
        </div>
      )}

      {/* ARCHIVED PRODUCT NOTICE */}

      {isArchived && (
        <div className="ad-prod-notice">
          <ShieldCheck size={19} />

          <span>
            This product is archived and read-only.
          </span>
        </div>
      )}

      {masterWarning && (
        <div className="ad-prod-notice">
          <Info size={18} />
          <span>{masterWarning}</span>
        </div>
      )}

      {/* ==================================
          PRODUCT SUMMARY
      ================================== */}

      <section className="ad-prod-summary-card">

        <ProductImage
          image={primaryImage}
          alt={product.productName}
          className="ad-prod-summary-image"
          onClick={
            primaryImage
              ? () => setPreviewImage(primaryImage)
              : undefined
          }
        />

        <div className="ad-prod-summary-content">

          <div className="ad-prod-summary-badges">
            <StatusBadge status={product.productStatus} />

            <span className="ad-prod-type">
              {product.productType === "Variable"
                ? <Layers size={14} />
                : <Package size={14} />}

              {product.productType}
            </span>

            {product.productFeatured && (
              <span className="ad-prod-featured">
                <Star size={13} />
                Featured
              </span>
            )}
          </div>

          <h2>{product.productName}</h2>

          <span className="ad-prod-code">
            {product.productCode}
          </span>

          <p>
            {product.productShortDescription ||
              "No short description provided."}
          </p>

          <div className="ad-prod-summary-meta">

            <span>
              Category:{" "}
              <strong>
                {masterData.category?.categoryName ||
                  (masterLoading ? "Loading..." : categoryId) ||
                  "—"}
              </strong>
            </span>

            <span>
              Brand:{" "}
              <strong>
                {masterData.brand?.brandName ||
                  (brandId
                    ? masterLoading
                      ? "Loading..."
                      : brandId
                    : "No brand")}
              </strong>
            </span>

          </div>

          {!isArchived && (
            <button
              type="button"
              className="ad-prod-secondary"
              disabled={isBusy}
              onClick={openStatusModal}
            >
              <Settings size={16} />
              Change Status
            </button>
          )}

        </div>
      </section>

      {/* ==================================
          STATISTICS
      ================================== */}

      <div className="ad-prod-stats">

        <StatCard
          label="Selling Price"
          value={formatPriceRange(
            product.productMinPrice,
            product.productMaxPrice,
          )}
          description="Active variant price range"
          icon={IndianRupee}
          tone="blue"
        />

        <StatCard
          label="Available Stock"
          value={formatNumber(
            product.productAvailableStock,
          )}
          description={`${formatNumber(
            product.productTotalStock,
          )} physical stock`}
          icon={Warehouse}
          tone="green"
        />

        <StatCard
          label="Variants"
          value={formatNumber(variants.length)}
          description={`${activeVariants.length} active variants`}
          icon={Layers}
          tone="orange"
        />

        <StatCard
          label="Product Images"
          value={formatNumber(totalImages)}
          description="Common, shared and variant images"
          icon={Images}
          tone="blue"
        />

      </div>

      {/* ==================================
          TABS
      ================================== */}

      <div
        className="ad-prod-tabs"
        aria-label="Product sections"
      >
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`ad-prod-tab ${
              activeTab === id ? "active" : ""
            }`}
            aria-pressed={activeTab === id}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={17} />
            {label}

            {id === "variants" && (
              <span>{variants.length}</span>
            )}

            {id === "images" && (
              <span>{totalImages}</span>
            )}
          </button>
        ))}
      </div>

      {/* ==================================
          TAB 1 — OVERVIEW
      ================================== */}

      {activeTab === "overview" && (
        <div className="ad-prod-tab-content">

          <Section title="Basic Information">

            <div className="ad-prod-info-grid">

              <InfoField label="Product Name">
                {product.productName}
              </InfoField>

              <InfoField label="Product Code">
                {product.productCode}
              </InfoField>

              <InfoField label="Product Slug">
                {product.productSlug}
              </InfoField>

              <InfoField label="Product Type">
                {product.productType}
              </InfoField>

              <InfoField label="Status">
                <StatusBadge
                  status={product.productStatus}
                />
              </InfoField>

              <InfoField label="Featured">
                {formatValue(product.productFeatured)}
              </InfoField>

              <InfoField label="Category">
                {masterData.category?.categoryName ||
                  categoryId}
              </InfoField>

              <InfoField label="Brand">
                {masterData.brand?.brandName ||
                  brandId ||
                  "No brand"}
              </InfoField>

              <InfoField label="GST">
                {product.productGST ?? 0}%
              </InfoField>

              <InfoField label="HSN Code">
                {product.productHSNCode || "—"}
              </InfoField>

            </div>

          </Section>

          <Section title="Product Description">

            <InfoField label="Short Description">
              <p className="ad-prod-description">
                {product.productShortDescription ||
                  "Not provided"}
              </p>
            </InfoField>

            <InfoField label="Full Description">
              <p className="ad-prod-description">
                {product.productDescription ||
                  "Not provided"}
              </p>
            </InfoField>

            <InfoField label="Product Tags">
              <div className="ad-prod-tags">
                {(product.productTags || []).map(
                  (tag) => (
                    <span key={tag}>{tag}</span>
                  ),
                )}

                {!product.productTags?.length && "—"}
              </div>
            </InfoField>

          </Section>

          <Section title="Product Attributes">

            {product.productAttributes?.length ? (
              <div className="ad-prod-info-grid">

                {product.productAttributes.map(
                  (attribute) => (
                    <InfoField
                      key={String(
                        getId(attribute.attributeId),
                      )}
                      label={getAttributeName(
                        attribute.attributeId,
                      )}
                    >
                      {getAttributeValue(
                        attribute.attributeId,
                        attribute.value,
                      )}
                    </InfoField>
                  ),
                )}

              </div>
            ) : (
              <p>No common product attributes.</p>
            )}

          </Section>

          <Section title="Variant Configuration">

            <div className="ad-prod-info-grid">

              <InfoField label="Variant Attributes">
                <div className="ad-prod-tags">

                  {(product.productVariantAttributes || [])
                    .map((attributeId) => (
                      <span key={String(getId(attributeId))}>
                        {getAttributeName(attributeId)}
                      </span>
                    ))}

                  {!product.productVariantAttributes?.length &&
                    "Simple product"}

                </div>
              </InfoField>

              <InfoField label="Default Variant">
                {defaultVariant?.variantName ||
                  defaultVariant?.variantSKU ||
                  "Not assigned"}
              </InfoField>

              <InfoField label="MRP Range">
                {formatPriceRange(
                  product.productMinMRP,
                  product.productMaxMRP,
                )}
              </InfoField>

              <InfoField label="Maximum Discount">
                {product.productMaxDiscount ?? 0}%
              </InfoField>

            </div>

          </Section>

        </div>
      )}

      {/* ==================================
          TAB 2 — VARIANTS
      ================================== */}

      {activeTab === "variants" && (
        <div className="ad-prod-tab-content">

          <Section
            title="Product Variants"
            description="View all variant combinations, including archived variants."
          >

            <div className="ad-prod-toolbar">

              <div className="ad-prod-search">
                <input
                  type="search"
                  aria-label="Search variants"
                  placeholder="Search variant name, SKU or barcode..."
                  value={variantSearch}
                  onChange={(event) =>
                    setVariantSearch(event.target.value)
                  }
                />
              </div>

              <select
                className="ad-prod-select"
                aria-label="Filter variant status"
                value={variantStatusFilter}
                onChange={(event) =>
                  setVariantStatusFilter(
                    event.target.value,
                  )
                }
              >
                <option value="">All statuses</option>
                <option value="Active">Active</option>
                <option value="Draft">Draft</option>
                <option value="Inactive">Inactive</option>
                <option value="Archived">Archived</option>
              </select>

            </div>

            <div className="ad-prod-table-wrap">

              <table className="ad-prod-table">

                <thead>
                  <tr>
                    <th>Variant</th>
                    <th>SKU / Barcode</th>
                    <th>MRP</th>
                    <th>Selling Price</th>
                    <th>Stock</th>
                    <th>Reserved</th>
                    <th>Available</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>

                  {filteredVariants.map((variant) => (
                    <tr key={variant._id}>

                      <td>
                        <div className="ad-prod-cell-stack">

                          <strong>
                            {variant.variantName ||
                              variant.variantSKU}
                          </strong>

                          {(variant.variantAttributes || [])
                            .map((attribute) => (
                              <span
                                key={String(
                                  getId(attribute.attributeId),
                                )}
                              >
                                {getAttributeName(
                                  attribute.attributeId,
                                )}
                                :{" "}
                                {getAttributeValue(
                                  attribute.attributeId,
                                  attribute.value,
                                )}
                              </span>
                            ))}

                          {variant.isDefaultVariant && (
                            <span className="ad-prod-featured">
                              <Star size={12} />
                              Default
                            </span>
                          )}

                        </div>
                      </td>

                      <td>
                        <div className="ad-prod-cell-stack">
                          <strong>{variant.variantSKU}</strong>
                          <span>
                            {variant.variantBarcode || "—"}
                          </span>
                        </div>
                      </td>

                      <td>
                        {formatMoney(variant.variantMRP)}
                      </td>

                      <td>
                        <div className="ad-prod-cell-stack">

                          <strong className="ad-prod-price">
                            {formatMoney(
                              variant.variantSellingPrice,
                            )}
                          </strong>

                          {variant.variantDiscount > 0 && (
                            <span className="ad-prod-discount">
                              {variant.variantDiscount}% off
                            </span>
                          )}

                        </div>
                      </td>

                      <td>
                        {formatNumber(variant.variantStock)}
                      </td>

                      <td>
                        {formatNumber(
                          variant.variantReservedStock,
                        )}
                      </td>

                      <td>
                        <strong
                          className={
                            variant.variantAvailableStock > 0
                              ? "ad-prod-stock-available"
                              : "ad-prod-stock-unavailable"
                          }
                        >
                          {formatNumber(
                            variant.variantAvailableStock,
                          )}
                        </strong>
                      </td>

                      <td>
                        <StatusBadge
                          status={variant.variantStatus}
                        />
                      </td>

                    </tr>
                  ))}

                  {!filteredVariants.length && (
                    <tr>
                      <td colSpan={8}>
                        <div className="ad-prod-small-empty">
                          No matching variants found.
                        </div>
                      </td>
                    </tr>
                  )}

                </tbody>
              </table>

            </div>

          </Section>

          <Section title="Variant Shipping Information">

            {variants.map((variant) => (
              <details
                key={variant._id}
                className="ad-prod-advanced"
              >
                <summary>
                  {variant.variantName ||
                    variant.variantSKU}
                </summary>

                <div className="ad-prod-info-grid">

                  <InfoField label="Weight">
                    {variant.variantShipping?.weightInGrams ?? 0} g
                  </InfoField>

                  <InfoField label="Length">
                    {variant.variantShipping?.lengthInCM ?? 0} cm
                  </InfoField>

                  <InfoField label="Width">
                    {variant.variantShipping?.widthInCM ?? 0} cm
                  </InfoField>

                  <InfoField label="Height">
                    {variant.variantShipping?.heightInCM ?? 0} cm
                  </InfoField>

                  <InfoField label="Low Stock Threshold">
                    {variant.variantLowStockThreshold}
                  </InfoField>

                </div>
              </details>
            ))}

          </Section>

        </div>
      )}

      {/* ==================================
          TAB 3 — IMAGES
      ================================== */}

      {activeTab === "images" && (
        <div className="ad-prod-tab-content">

          <Section
            title="Common Product Images"
            description="General images used across product variants."
          >
            <ImageGallery
              images={commonImages}
              onPreview={setPreviewImage}
            />
          </Section>

          <Section
            title="Shared Attribute Images"
            description="Images shared by variants with the same attribute value."
          >

            {sharedImages.map((group) => (
              <div
                key={JSON.stringify([
                  getId(group.attributeId),
                  group.attributeValue,
                ])}
                className="ad-prod-image-group"
              >
                <h3>
                  {getAttributeName(group.attributeId)}
                  :{" "}
                  {getAttributeValue(
                    group.attributeId,
                    group.attributeValue,
                  )}
                </h3>

                <ImageGallery
                  images={group.images}
                  onPreview={setPreviewImage}
                />
              </div>
            ))}

            {!sharedImages.length && (
              <p>No shared attribute images.</p>
            )}

          </Section>

          <Section title="Individual Variant Images">

            {variants
              .filter(
                (variant) =>
                  variant.variantImages?.length > 0,
              )
              .map((variant) => (
                <div
                  key={variant._id}
                  className="ad-prod-image-group"
                >
                  <h3>
                    {variant.variantName ||
                      variant.variantSKU}
                  </h3>

                  <ImageGallery
                    images={variant.variantImages}
                    onPreview={setPreviewImage}
                  />
                </div>
              ))}

            {!variants.some(
              (variant) =>
                variant.variantImages?.length,
            ) && (
              <p>No individual variant images.</p>
            )}

          </Section>

          <Section title="Image Resolution Priority">

            <div className="ad-prod-image-priority">
              <span>1. Individual variant images</span>

              {(product.productImageAttributePriority || [])
                .map((attributeId, index) => (
                  <span key={String(getId(attributeId))}>
                    {index + 2}. Shared{" "}
                    {getAttributeName(attributeId)} images
                  </span>
                ))}

              <span>
                {(product.productImageAttributePriority || [])
                  .length + 2}. Common product images
              </span>
            </div>

          </Section>

        </div>
      )}

      {/* ==================================
          TAB 4 — INVENTORY
      ================================== */}

      {activeTab === "inventory" && (
        <div className="ad-prod-tab-content">

          <div className="ad-prod-stats">

            <StatCard
              label="Physical Stock"
              value={formatNumber(
                product.productTotalStock,
              )}
              icon={Package}
            />

            <StatCard
              label="Reserved Stock"
              value={formatNumber(totalReservedStock)}
              icon={History}
              tone="orange"
            />

            <StatCard
              label="Available Stock"
              value={formatNumber(
                product.productAvailableStock,
              )}
              icon={Warehouse}
              tone="green"
            />

            <StatCard
              label="Low Stock Variants"
              value={lowStockVariants.length}
              description="Active variants only"
              icon={AlertCircle}
              tone="red"
            />

          </div>

          <Section title="Variant Stock Breakdown">

            <div className="ad-prod-table-wrap">

              <table className="ad-prod-table">

                <thead>
                  <tr>
                    <th>Variant</th>
                    <th>Physical Stock</th>
                    <th>Reserved Stock</th>
                    <th>Available Stock</th>
                    <th>Threshold</th>
                    <th>Stock Condition</th>
                  </tr>
                </thead>

                <tbody>

                  {variants.map((variant) => {
                    const available =
                      variant.variantAvailableStock;

                    const isLow =
                      available <=
                      variant.variantLowStockThreshold;

                    return (
                      <tr key={variant._id}>

                        <td>
                          <div className="ad-prod-cell-stack">
                            <strong>
                              {variant.variantName ||
                                variant.variantSKU}
                            </strong>
                            <span>{variant.variantSKU}</span>
                          </div>
                        </td>

                        <td>
                          {formatNumber(variant.variantStock)}
                        </td>

                        <td>
                          {formatNumber(
                            variant.variantReservedStock,
                          )}
                        </td>

                        <td>
                          {formatNumber(available)}
                        </td>

                        <td>
                          {formatNumber(
                            variant.variantLowStockThreshold,
                          )}
                        </td>

                        <td>
                          {variant.variantStatus !== "Active" ? (
                            <StatusBadge
                              status={variant.variantStatus}
                            />
                          ) : (
                            <span
                              className={
                                isLow
                                  ? "ad-prod-stock-unavailable"
                                  : "ad-prod-stock-available"
                              }
                            >
                              {available === 0
                                ? "Out of stock"
                                : isLow
                                  ? "Low stock"
                                  : "Healthy stock"}
                            </span>
                          )}
                        </td>

                      </tr>
                    );
                  })}

                </tbody>
              </table>

            </div>

          </Section>

        </div>
      )}

      {/* ==================================
          TAB 5 — SETTINGS
      ================================== */}

      {activeTab === "settings" && (
        <div className="ad-prod-tab-content">

          <Section title="Return & Replacement Policy">

            <div className="ad-prod-info-grid">

              <InfoField label="Returnable">
                {formatValue(
                  product.productReturnPolicy?.isReturnable ??
                    false,
                )}
              </InfoField>

              <InfoField label="Return Period">
                {product.productReturnPolicy?.returnDays ?? 0} days
              </InfoField>

              <InfoField label="Replaceable">
                {formatValue(
                  product.productReturnPolicy?.isReplaceable ??
                    false,
                )}
              </InfoField>

              <InfoField label="Replacement Period">
                {product.productReturnPolicy?.replacementDays ?? 0} days
              </InfoField>

            </div>

          </Section>

          <Section title="Search Engine Optimization">

            <InfoField label="Meta Title">
              {product.productSEO?.metaTitle || "Not configured"}
            </InfoField>

            <InfoField label="Meta Description">
              {product.productSEO?.metaDescription ||
                "Not configured"}
            </InfoField>

            <InfoField label="Meta Keywords">

              <div className="ad-prod-tags">

                {(product.productSEO?.metaKeywords || [])
                  .map((keyword) => (
                    <span key={keyword}>{keyword}</span>
                  ))}

                {!product.productSEO?.metaKeywords?.length &&
                  "Not configured"}

              </div>

            </InfoField>

          </Section>

          <Section title="Distributor & MLM Configuration">

            <div className="ad-prod-info-grid">

              <InfoField label="MLM Eligibility">
                {formatValue(
                  product.productMLM?.isEligible ?? false,
                )}
              </InfoField>

              <InfoField label="Business Volume">
                {product.productMLM?.businessVolume ?? 0}
              </InfoField>

              <InfoField label="Point Value">
                {product.productMLM?.pointValue ?? 0}
              </InfoField>

              <InfoField label="Commission Plan">
                {getId(product.productMLM?.commissionPlanId) ||
                  "Not assigned"}
              </InfoField>

            </div>

          </Section>

          <Section title="System Information">

            <div className="ad-prod-info-grid">

              <InfoField label="Product ID">
                {product._id}
              </InfoField>

              <InfoField label="Legacy Product ID">
                {product.legacyProductId || "—"}
              </InfoField>

              <InfoField label="Created At">
                {formatDate(product.createdAt)}
              </InfoField>

              <InfoField label="Last Updated">
                {formatDate(product.updatedAt)}
              </InfoField>

              <InfoField label="Published At">
                {formatDate(product.productPublishedAt)}
              </InfoField>

              <InfoField label="Created By">
                {getId(product.createdBy) || "—"}
              </InfoField>

              <InfoField label="Updated By">
                {getId(product.updatedBy) || "—"}
              </InfoField>

            </div>

          </Section>

        </div>
      )}

      {/* ==================================
          PRODUCT STATUS MODAL
      ================================== */}

      {statusModal && (
        <Modal
          title="Change Product Status"
          busy={isUpdating}
          onClose={closeStatusModal}
        >
          <div className="ad-prod-modal-body">

            <InfoField label="Current Status">
              <StatusBadge
                status={product.productStatus}
              />
            </InfoField>

            <div className="ad-prod-field">
              <label htmlFor="next-product-status">
                New Status
              </label>

              <select
                id="next-product-status"
                value={nextStatus}
                disabled={isUpdating}
                onChange={(event) => {
                  setNextStatus(event.target.value);
                  setStatusError("");
                }}
              >
                <option value="">
                  Select new status
                </option>

                {(PRODUCT_TRANSITIONS[
                  product.productStatus
                ] || []).map((status) => (
                  <option
                    key={status}
                    value={status}
                  >
                    {status}
                  </option>
                ))}
              </select>
            </div>

            {nextStatus === "Active" && (
              <div className="ad-prod-notice">
                <Info size={18} />
                <span>
                  The backend will validate product
                  attributes, images and the active
                  default variant before publishing.
                </span>
              </div>
            )}

            {nextStatus === "Inactive" && (
              <div className="ad-prod-notice">
                <Info size={18} />
                <span>
                  The product will be unavailable for
                  active sale until reactivated.
                </span>
              </div>
            )}

            {nextStatus === "Archived" && (
              <div className="ad-prod-error">
                <AlertCircle size={20} />

                <span>
                  Archiving is permanent. The product
                  becomes read-only. Clear physical stock
                  and reservations before proceeding.
                </span>
              </div>
            )}

            {statusError && (
              <div
                className="ad-prod-error"
                role="alert"
              >
                <AlertCircle size={18} />
                {statusError}
              </div>
            )}

          </div>

          <div className="ad-prod-modal-footer">

            <button
              type="button"
              className="ad-prod-secondary"
              disabled={isUpdating}
              onClick={closeStatusModal}
            >
              Cancel
            </button>

            <button
              type="button"
              className={
                nextStatus === "Archived"
                  ? "ad-prod-danger"
                  : "ad-prod-primary"
              }
              disabled={
                !nextStatus ||
                isUpdating ||
                isCreating ||
                isDetailsLoading
              }
              onClick={handleStatusUpdate}
            >
              {isUpdating ? (
                <LoaderCircle
                  size={17}
                  className="ad-prod-spin"
                />
              ) : (
                <Check size={17} />
              )}

              {isUpdating
                ? "Updating..."
                : "Confirm Status"}
            </button>

          </div>

        </Modal>
      )}

      {/* ==================================
          FULL IMAGE PREVIEW MODAL
      ================================== */}

      {previewImage && (
        <Modal
          title="Product Image Preview"
          wide
          onClose={() => setPreviewImage(null)}
        >
          <div className="ad-prod-modal-body">
            <ProductImage
              image={previewImage}
              className="ad-prod-full-image"
              alt={product.productName}
            />

            <p>
              {previewImage.altText ||
                product.productName}
            </p>
          </div>

          <div className="ad-prod-modal-footer">

            <button
              type="button"
              className="ad-prod-secondary"
              onClick={() => setPreviewImage(null)}
            >
              Close
            </button>

          </div>
        </Modal>
      )}

    </div>
  );
};

export default ProductDetails;
