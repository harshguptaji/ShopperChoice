
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Image,
  Images,
  UploadCloud,
  Trash2,
  X,
  Plus,
  Star,
  Layers,
  Package,
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  ZoomIn,
} from "lucide-react";

import {
  getProductByIdAPI,
  addProductImagesAPI,
  deleteProductImageAPI,
  addProductAttributeImagesAPI,
  deleteProductAttributeImageAPI,
  addVariantImagesAPI,
  deleteVariantImageAPI,
} from "../../../features/admin/products/adminProductAPI";

import adminApi from "../../../features/admin/auth/adminAuthAPI";

import "../../styling/Products.css";

// ==========================================
// IMAGE CONFIGURATION
// ==========================================

const MAX_IMAGES = 10;

const MAX_FILE_SIZE = 8 * 1024 * 1024;

const MAX_PIXELS = 25_000_000;

const MIN_WIDTH = 500;

const MIN_HEIGHT = 500;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

const getId = (value) =>
  typeof value === "object"
    ? value?._id
    : value;

const getError = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Something went wrong";

const groupKey = (attributeId, value) =>
  JSON.stringify([
    String(getId(attributeId)),
    value,
  ]);

const formatSize = (bytes) =>
  `${(bytes / 1024 / 1024).toFixed(2)} MB`;

// ==========================================
// VALIDATE IMAGE FILE
// ==========================================

const validateImage = async (file) => {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error(
      `${file.name}: Only JPEG, PNG, WebP and AVIF are supported`,
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error(
      `${file.name}: Image cannot exceed 8 MB`,
    );
  }

  const url = URL.createObjectURL(file);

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
              `${file.name}: Invalid image file`,
            ),
          );

        image.src = url;
      },
    );

    if (
      dimensions.width < MIN_WIDTH ||
      dimensions.height < MIN_HEIGHT
    ) {
      throw new Error(
        `${file.name}: Minimum dimensions are 500 × 500 pixels`,
      );
    }

    if (
      dimensions.width * dimensions.height >
      MAX_PIXELS
    ) {
      throw new Error(
        `${file.name}: Image exceeds 25 megapixels`,
      );
    }

    return dimensions;
  } finally {
    URL.revokeObjectURL(url);
  }
};

// ==========================================
// CENTERED MODAL
// ==========================================

const ImageModal = ({
  title,
  busy = false,
  onClose,
  children,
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
      className="ad-prod-modal ad-prod-image-modal"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();

        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (
          event.target === event.currentTarget &&
          !busy
        ) {
          onClose();
        }
      }}
    >
      <div className="ad-prod-modal-header">
        <h2>{title}</h2>

        <button
          type="button"
          className="ad-prod-icon-btn"
          disabled={busy}
          aria-label="Close modal"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      {children}
    </dialog>
  );
};

// ==========================================
// IMAGE GALLERY
// ==========================================

const ImageGallery = ({
  images = [],
  busy,
  readOnly,
  onDelete,
  onPreview,
}) => {
  const sortedImages = [...images].sort(
    (a, b) =>
      (a.sortOrder ?? 0) -
      (b.sortOrder ?? 0),
  );

  if (!sortedImages.length) {
    return (
      <div className="ad-prod-image-empty">
        <Images size={34} />

        <h3>No images uploaded</h3>

        <p>Images will appear here after uploading.</p>
      </div>
    );
  }

  return (
    <div className="ad-prod-image-grid">
      {sortedImages.map((image, index) => (
        <div
          className="ad-prod-image-card"
          key={image.publicId}
        >
          <div className="ad-prod-image-thumbnail">
            <img
              src={image.url}
              alt={image.altText || "Product image"}
              loading="lazy"
            />

            {image.isPrimary && (
              <span className="ad-prod-image-primary">
                <Star size={12} />
                Primary
              </span>
            )}

            <button
              type="button"
              className="ad-prod-image-preview-btn"
              aria-label="Preview image"
              onClick={() => onPreview(image)}
            >
              <ZoomIn size={17} />
            </button>
          </div>

          <div className="ad-prod-image-card-footer">
            <span>Image {index + 1}</span>

            {!readOnly && (
              <button
                type="button"
                className="ad-prod-image-delete-btn"
                disabled={busy}
                aria-label={`Delete image ${index + 1}`}
                onClick={() => onDelete(image)}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

// ==========================================
// MAIN COMPONENT
// ==========================================

const ProductImageManager = ({
  productId,
  onRefresh,
}) => {
  const requestRef = useRef(0);

  const mutationLock = useRef(false);

  const [product, setProduct] = useState(null);

  const [attributes, setAttributes] = useState([]);

  const [activeTab, setActiveTab] =
    useState("common");

  const [selectedGroup, setSelectedGroup] =
    useState("");

  const [selectedVariant, setSelectedVariant] =
    useState("");

  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const [warning, setWarning] = useState("");

  const [modal, setModal] = useState(null);

  const [modalError, setModalError] =
    useState("");

  const [files, setFiles] = useState([]);

  const [previews, setPreviews] = useState([]);

  const [validating, setValidating] =
    useState(false);

  const [reloadKey, setReloadKey] = useState(0);

  // ========================================
  // LOAD PRODUCT
  // ========================================

  useEffect(() => {
    const request = ++requestRef.current;

    const load = async () => {
      setLoading(true);
      setProduct(null);
      setError("");
      setSuccess("");
      setWarning("");
      setAttributes([]);
      setModal(null);
      setFiles([]);
      setSelectedGroup("");
      setSelectedVariant("");

      try {
        const response =
          await getProductByIdAPI(productId);

        if (requestRef.current !== request) {
          return;
        }

        const data = response.data;

        setProduct(data);

        const categoryId = getId(
          data.productCategory,
        );

        try {
          const categoryResponse =
            await adminApi.get(
              `/categories/${encodeURIComponent(categoryId)}/product-form`,
            );

          if (requestRef.current !== request) {
            return;
          }

          setAttributes(
            categoryResponse.data.data.attributes ||
              [],
          );
        } catch {
          if (requestRef.current === request) {
            setWarning(
              "Category labels could not be loaded. Existing image groups are still available.",
            );
          }
        }
      } catch (err) {
        if (requestRef.current === request) {
          setError(getError(err));
        }
      } finally {
        if (requestRef.current === request) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      requestRef.current += 1;
    };
  }, [productId, reloadKey]);

  // ========================================
  // LOCAL IMAGE PREVIEWS
  // ========================================

  useEffect(() => {
    const nextPreviews = files.map((file) => ({
      file,
      url: URL.createObjectURL(file),
    }));

    setPreviews(nextPreviews);

    return () => {
      nextPreviews.forEach((preview) =>
        URL.revokeObjectURL(preview.url),
      );
    };
  }, [files]);

  // ========================================
  // ATTRIBUTE LABEL HELPERS
  // ========================================

  const getAttributeLabel = (attributeId) =>
    attributes.find(
      (attribute) =>
        String(attribute.attributeId) ===
        String(getId(attributeId)),
    )?.attributeName ||
    String(getId(attributeId));

  const getValueLabel = (attributeId, value) => {
    const attribute = attributes.find(
      (item) =>
        String(item.attributeId) ===
        String(getId(attributeId)),
    );

    const option = (
      attribute?.categoryOptions || []
    ).find((item) => item.value === value);

    return option?.label || String(value);
  };

  // ========================================
  // AVAILABLE ATTRIBUTE IMAGE GROUPS
  // ========================================

  const groupMap = new Map();

  // Preserve existing image groups, including
  // groups no longer available for new uploads.

  for (
    const group of
    product?.productAttributeImages || []
  ) {
    const key = groupKey(
      group.attributeId,
      group.attributeValue,
    );

    groupMap.set(key, {
      key,
      attributeId: getId(group.attributeId),
      attributeValue: group.attributeValue,
      images: group.images || [],
      canUpload: false,
    });
  }

  // Generate available groups from existing
  // non-archived variant combinations.

  for (const variant of product?.variants || []) {
    if (variant.variantStatus === "Archived") {
      continue;
    }

    for (
      const item of variant.variantAttributes || []
    ) {
      const key = groupKey(
        item.attributeId,
        item.value,
      );

      const existing = groupMap.get(key);

      groupMap.set(key, {
        key,
        attributeId: getId(item.attributeId),
        attributeValue: item.value,
        images: existing?.images || [],
        canUpload: true,
      });
    }
  }

  const groups = [...groupMap.values()];

  const variants = product?.variants || [];

  const currentGroup =
    groups.find(
      (group) => group.key === selectedGroup,
    ) || groups[0];

  const currentVariant =
    variants.find(
      (variant) =>
        variant._id === selectedVariant,
    ) || variants[0];

  // ========================================
  // CURRENT IMAGE TARGET
  // ========================================

  let target = null;

  if (product && activeTab === "common") {
    target = {
      type: "common",
      title: "Common Product Images",
      images: product.productImages || [],
      canUpload: true,
      readOnly: false,
    };
  }

  if (
    activeTab === "attribute" &&
    currentGroup
  ) {
    target = {
      type: "attribute",

      title:
        `${getAttributeLabel(currentGroup.attributeId)}: ` +
        getValueLabel(
          currentGroup.attributeId,
          currentGroup.attributeValue,
        ),

      attributeId: currentGroup.attributeId,

      attributeValue:
        currentGroup.attributeValue,

      images: currentGroup.images,

      canUpload: currentGroup.canUpload,

      readOnly: false,
    };
  }

  if (
    activeTab === "variant" &&
    currentVariant
  ) {
    target = {
      type: "variant",

      title:
        currentVariant.variantName ||
        currentVariant.variantSKU,

      variantId: currentVariant._id,

      images:
        currentVariant.variantImages || [],

      canUpload:
        currentVariant.variantStatus !==
        "Archived",

      readOnly:
        currentVariant.variantStatus ===
        "Archived",
    };
  }

  const archived =
    product?.productStatus === "Archived";

  const remainingSlots = target
    ? Math.max(
        0,
        MAX_IMAGES - target.images.length,
      )
    : 0;

  const commonCount =
    product?.productImages?.length || 0;

  const attributeCount = (
    product?.productAttributeImages || []
  ).reduce(
    (total, group) =>
      total + (group.images?.length || 0),
    0,
  );

  const variantCount = variants.reduce(
    (total, variant) =>
      total + (variant.variantImages?.length || 0),
    0,
  );

  // ========================================
  // REFRESH AFTER MUTATION
  // ========================================

  const refreshProduct = async (request) => {
    const response =
      await getProductByIdAPI(productId);

    if (requestRef.current !== request) {
      return;
    }

    setProduct(response.data);

    // Notify the parent page so its product
    // details can also remain synchronized.

    if (typeof onRefresh === "function") {
      try {
        await onRefresh(response.data);
      } catch {
        if (requestRef.current === request) {
          setWarning(
            "Images were updated, but the parent page could not refresh.",
          );
        }
      }
    }
  };

  // ========================================
  // OPEN UPLOAD MODAL
  // ========================================

  const openUpload = () => {
    if (
      archived ||
      busy ||
      !target?.canUpload ||
      remainingSlots === 0
    ) {
      return;
    }

    setFiles([]);
    setModalError("");

    setModal({
      type: "upload",
      target: { ...target },
    });
  };

  const closeModal = () => {
    if (
      busy ||
      validating ||
      mutationLock.current
    ) {
      return;
    }

    setModal(null);
    setFiles([]);
    setModalError("");
  };

  // ========================================
  // SELECT AND VALIDATE FILES
  // ========================================

  const handleFiles = async (incomingFiles) => {
    if (
      validating ||
      busy ||
      modal?.type !== "upload"
    ) {
      return;
    }

    const selected = Array.from(incomingFiles);

    if (!selected.length) return;

    const available =
      MAX_IMAGES - modal.target.images.length;

    if (
      files.length + selected.length >
      available
    ) {
      setModalError(
        `You can upload a maximum of ${available} additional images`,
      );

      return;
    }

    const request = requestRef.current;

    setValidating(true);
    setModalError("");

    try {
      const accepted = [];

      const signatures = new Set(
        files.map(
          (file) =>
            `${file.name}-${file.size}-${file.lastModified}`,
        ),
      );

      for (const file of selected) {
        const signature =
          `${file.name}-${file.size}-${file.lastModified}`;

        if (signatures.has(signature)) {
          throw new Error(
            `${file.name} has already been selected`,
          );
        }

        await validateImage(file);

        signatures.add(signature);
        accepted.push(file);
      }

      if (requestRef.current === request) {
        setFiles((previous) => [
          ...previous,
          ...accepted,
        ]);
      }
    } catch (err) {
      if (requestRef.current === request) {
        setModalError(getError(err));
      }
    } finally {
      setValidating(false);
    }
  };

  // ========================================
  // MUTATION HANDLER
  // ========================================

  const runMutation = async (
    callback,
    message,
  ) => {
    if (
      mutationLock.current ||
      archived
    ) {
      return;
    }

    mutationLock.current = true;

    const request = requestRef.current;

    setBusy(true);
    setError("");
    setSuccess("");
    setModalError("");

    try {
      await callback();

      if (requestRef.current !== request) {
        return;
      }

      setModal(null);
      setFiles([]);
      setSuccess(message);

      try {
        await refreshProduct(request);
      } catch {
        if (requestRef.current === request) {
          setError(
            "Changes were saved, but refreshing failed. Refresh the product before continuing.",
          );

          // Prevent additional mutations using
          // outdated image counts.

          setProduct(null);
        }
      }
    } catch (err) {
      if (requestRef.current === request) {
        setModalError(getError(err));
      }
    } finally {
      mutationLock.current = false;
      setBusy(false);
    }
  };

  // ========================================
  // UPLOAD IMAGES
  // ========================================

  const handleUpload = async (event) => {
    event.preventDefault();

    if (
      !files.length ||
      busy ||
      validating ||
      modal?.type !== "upload"
    ) {
      return;
    }

    const destination = modal.target;

    if (
      destination.readOnly ||
      !destination.canUpload
    ) {
      setModalError(
        "Images cannot be uploaded to this group",
      );

      return;
    }

    if (
      destination.images.length +
        files.length >
      MAX_IMAGES
    ) {
      setModalError(
        "Maximum 10 images per group",
      );

      return;
    }

    await runMutation(
      async () => {
        switch (destination.type) {
          case "common":
            return addProductImagesAPI(
              productId,
              files,
            );

          case "attribute":
            return addProductAttributeImagesAPI(
              productId,
              destination.attributeId,
              destination.attributeValue,
              files,
            );

          case "variant":
            return addVariantImagesAPI(
              productId,
              destination.variantId,
              files,
            );

          default:
            throw new Error(
              "Invalid image destination",
            );
        }
      },

      "Images uploaded successfully",
    );
  };

  // ========================================
  // DELETE IMAGE CONFIRMATION
  // ========================================

  const openDelete = (image) => {
    if (
      archived ||
      busy ||
      !target ||
      target.readOnly
    ) {
      return;
    }

    setModalError("");

    setModal({
      type: "delete",
      image,
      target: { ...target },
    });
  };

  const handleDelete = async () => {
    if (
      modal?.type !== "delete" ||
      busy
    ) {
      return;
    }

    const destination = modal.target;

    const publicId = modal.image.publicId;

    if (destination.readOnly) {
      return;
    }

    // An active product must always have
    // at least one common product image.

    if (
      destination.type === "common" &&
      product.productStatus === "Active" &&
      destination.images.length <= 1
    ) {
      setModalError(
        "An active product must have at least one common image",
      );

      return;
    }

    await runMutation(
      async () => {
        switch (destination.type) {
          case "common":
            return deleteProductImageAPI(
              productId,
              publicId,
            );

          case "attribute":
            return deleteProductAttributeImageAPI(
              productId,
              destination.attributeId,
              destination.attributeValue,
              publicId,
            );

          case "variant":
            return deleteVariantImageAPI(
              productId,
              destination.variantId,
              publicId,
            );

          default:
            throw new Error(
              "Invalid image destination",
            );
        }
      },

      "Image removed successfully",
    );
  };

  // ========================================
  // LOADING STATE
  // ========================================

  if (loading) {
    return (
      <div className="ad-prod-image-manager">
        <div className="ad-prod-empty">
          <LoaderCircle
            size={32}
            className="ad-prod-spin"
          />

          <h3>Loading product images...</h3>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="ad-prod-image-manager">
        <div className="ad-prod-empty">
          <AlertCircle size={32} />

          <h3>Unable to load product images</h3>

          <p>{error}</p>

          <button
            type="button"
            className="ad-prod-secondary"
            disabled={busy}
            onClick={() =>
              setReloadKey((previous) => previous + 1)
            }
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>
    );
  }

  // ========================================
  // MAIN RENDER
  // ========================================

  return (
    <div className="ad-prod-image-manager">

      {/* HEADER */}

      <div className="ad-prod-section-heading">
        <div>
          <h2>Product Image Management</h2>

          <p>
            Manage common, attribute and variant
            images.
          </p>
        </div>

        <button
          type="button"
          className="ad-prod-secondary"
          disabled={busy || validating}
          onClick={() =>
            setReloadKey((previous) => previous + 1)
          }
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* IMAGE STATISTICS */}

      <div className="ad-prod-image-stats">
        {[
          ["Common Images", commonCount, Image],
          ["Attribute Images", attributeCount, Layers],
          ["Variant Images", variantCount, Package],
          [
            "Total Images",
            commonCount + attributeCount + variantCount,
            Images,
          ],
        ].map(([label, count, Icon]) => (
          <div
            className="ad-prod-image-stat"
            key={label}
          >
            <div className="ad-prod-image-stat-icon">
              <Icon size={21} />
            </div>

            <div>
              <span>{label}</span>
              <strong>{count}</strong>
            </div>
          </div>
        ))}
      </div>

      {/* MESSAGES */}

      {error && (
        <div className="ad-prod-error" role="alert">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {success && (
        <div className="ad-prod-success" role="status">
          <CheckCircle2 size={17} />
          {success}
        </div>
      )}

      {warning && (
        <div className="ad-prod-notice">
          <AlertCircle size={17} />
          {warning}
        </div>
      )}

      {archived && (
        <div className="ad-prod-notice">
          This product is archived. Images are
          available in read-only mode.
        </div>
      )}

      {/* IMAGE TABS */}

      <div className="ad-prod-tabs">
        {[
          ["common", "Common Images", Image],
          ["attribute", "Attribute Images", Layers],
          ["variant", "Variant Images", Package],
        ].map(([id, label, Icon]) => (
          <button
            type="button"
            key={id}
            disabled={busy}
            className={`ad-prod-tab ${
              activeTab === id ? "active" : ""
            }`}
            onClick={() => {
              setActiveTab(id);
              setError("");
              setSuccess("");
            }}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
      </div>

      {/* ATTRIBUTE GROUP SELECTOR */}

      {activeTab === "attribute" &&
        groups.length > 0 && (
          <div className="ad-prod-field">
            <label>Select Attribute Group</label>

            <select
              disabled={busy}
              value={currentGroup?.key || ""}
              onChange={(event) =>
                setSelectedGroup(event.target.value)
              }
            >
              {groups.map((group) => (
                <option
                  key={group.key}
                  value={group.key}
                >
                  {getAttributeLabel(group.attributeId)}
                  {" — "}
                  {getValueLabel(
                    group.attributeId,
                    group.attributeValue,
                  )}
                  {" ("}
                  {group.images.length}
                  {" images)"}
                </option>
              ))}
            </select>

            <small>
              Shared images apply to variants
              containing the selected attribute value.
            </small>
          </div>
        )}

      {/* VARIANT SELECTOR */}

      {activeTab === "variant" &&
        variants.length > 0 && (
          <div className="ad-prod-field">
            <label>Select Product Variant</label>

            <select
              disabled={busy}
              value={currentVariant?._id || ""}
              onChange={(event) =>
                setSelectedVariant(event.target.value)
              }
            >
              {variants.map((variant) => (
                <option
                  key={variant._id}
                  value={variant._id}
                >
                  {variant.variantName ||
                    variant.variantSKU}
                  {" — "}
                  {variant.variantStatus}
                  {" ("}
                  {variant.variantImages?.length || 0}
                  {" images)"}
                </option>
              ))}
            </select>

            <small>
              Variant images have the highest
              display priority.
            </small>
          </div>
        )}

      {/* IMAGE GALLERY */}

      {target ? (
        <section className="ad-prod-form-section">
          <div className="ad-prod-section-heading">
            <div>
              <h2>{target.title}</h2>

              <p>
                {target.images.length} / {MAX_IMAGES}
                {" images"}
              </p>
            </div>

            {!archived &&
              target.canUpload &&
              !target.readOnly && (
                <button
                  type="button"
                  className="ad-prod-primary"
                  disabled={
                    busy || remainingSlots === 0
                  }
                  onClick={openUpload}
                >
                  <Plus size={17} />
                  Upload Images
                </button>
              )}
          </div>

          <div className="ad-prod-section-body">

            {!target.canUpload &&
              !target.readOnly && (
                <div className="ad-prod-notice">
                  This group has no matching
                  non-archived variant. New uploads
                  are disabled.
                </div>
              )}

            {target.readOnly && (
              <div className="ad-prod-notice">
                Archived variant images are read-only.
              </div>
            )}

            <ImageGallery
              images={target.images}
              busy={busy}
              readOnly={archived || target.readOnly}
              onDelete={openDelete}
              onPreview={(image) =>
                setModal({
                  type: "preview",
                  image,
                })
              }
            />

            {remainingSlots === 0 && (
              <div className="ad-prod-notice">
                Maximum image limit reached.
              </div>
            )}

          </div>
        </section>
      ) : (
        <div className="ad-prod-empty">
          <Images size={36} />

          <h3>No image groups available</h3>

          <p>
            {activeTab === "attribute"
              ? "Create a variable product with variant attributes to use shared attribute images."
              : "No product variants are available."}
          </p>
        </div>
      )}

      {/* IMAGE REQUIREMENTS */}

      <div className="ad-prod-image-guidelines">
        <h3>Image Requirements</h3>

        <p>Supported formats: JPEG, PNG, WebP, AVIF</p>

        <p>Maximum file size: 8 MB per image</p>

        <p>Minimum dimensions: 500 × 500 pixels</p>

        <p>Maximum resolution: 25 megapixels</p>

        <p>Maximum images: 10 per image group</p>

        <p>
          Images are optimized by the backend
          before Cloudinary storage.
        </p>
      </div>

      {/* ==================================
          UPLOAD MODAL
      ================================== */}

      {modal?.type === "upload" && (
        <ImageModal
          title="Upload Product Images"
          busy={busy || validating}
          onClose={closeModal}
        >
          <form onSubmit={handleUpload}>
            <div className="ad-prod-modal-body">

              <div className="ad-prod-notice">
                <Images size={18} />

                Uploading to: {modal.target.title}
              </div>

              <label
                className="ad-prod-upload-zone"
                onDragOver={(event) =>
                  event.preventDefault()
                }
                onDrop={(event) => {
                  event.preventDefault();

                  handleFiles(
                    event.dataTransfer.files,
                  );
                }}
              >
                <input
                  type="file"
                  multiple
                  hidden
                  accept={ALLOWED_TYPES.join(",")}
                  disabled={busy || validating}
                  onChange={(event) => {
                    const selected = Array.from(
                      event.target.files || [],
                    );

                    event.target.value = "";

                    handleFiles(selected);
                  }}
                />

                {validating ? (
                  <LoaderCircle
                    size={36}
                    className="ad-prod-spin"
                  />
                ) : (
                  <UploadCloud size={36} />
                )}

                <strong>
                  {validating
                    ? "Validating images..."
                    : "Click to upload or drag and drop"}
                </strong>

                <span>
                  JPEG, PNG, WebP or AVIF
                </span>

                <small>
                  Maximum 8 MB per image
                </small>
              </label>

              {previews.length > 0 && (
                <>
                  <div className="ad-prod-section-heading">
                    <h3>
                      Selected Images ({files.length})
                    </h3>

                    <button
                      type="button"
                      className="ad-prod-secondary"
                      disabled={busy || validating}
                      onClick={() => setFiles([])}
                    >
                      Clear All
                    </button>
                  </div>

                  <div className="ad-prod-image-grid">
                    {previews.map((preview, index) => (
                      <div
                        className="ad-prod-image-card"
                        key={preview.url}
                      >
                        <div className="ad-prod-image-thumbnail">
                          <img
                            src={preview.url}
                            alt={preview.file.name}
                          />

                          <button
                            type="button"
                            className="ad-prod-image-remove-preview"
                            aria-label="Remove selected image"
                            disabled={busy || validating}
                            onClick={() =>
                              setFiles((previous) =>
                                previous.filter(
                                  (_, i) => i !== index,
                                ),
                              )
                            }
                          >
                            <X size={16} />
                          </button>
                        </div>

                        <div className="ad-prod-image-file-info">
                          <strong title={preview.file.name}>
                            {preview.file.name}
                          </strong>

                          <small>
                            {formatSize(preview.file.size)}
                          </small>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <small>
                {files.length} /{" "}
                {MAX_IMAGES - modal.target.images.length}
                {" additional images selected"}
              </small>

              {modalError && (
                <div
                  className="ad-prod-error"
                  role="alert"
                >
                  <AlertCircle size={17} />
                  {modalError}
                </div>
              )}

            </div>

            <div className="ad-prod-modal-footer">
              <button
                type="button"
                className="ad-prod-secondary"
                disabled={busy || validating}
                onClick={closeModal}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="ad-prod-primary"
                disabled={
                  busy ||
                  validating ||
                  files.length === 0
                }
              >
                {busy ? (
                  <LoaderCircle
                    size={17}
                    className="ad-prod-spin"
                  />
                ) : (
                  <UploadCloud size={17} />
                )}

                {busy
                  ? "Uploading..."
                  : `Upload ${files.length} Images`}
              </button>
            </div>
          </form>
        </ImageModal>
      )}

      {/* ==================================
          DELETE CONFIRMATION MODAL
      ================================== */}

      {modal?.type === "delete" && (
        <ImageModal
          title="Remove Product Image"
          busy={busy}
          onClose={closeModal}
        >
          <div className="ad-prod-modal-body">
            <div className="ad-prod-delete-image-preview">
              <img
                src={modal.image.url}
                alt={modal.image.altText || "Selected image"}
              />
            </div>

            <p>
              Are you sure you want to remove this
              image from {modal.target.title}?
            </p>

            {modal.image.isPrimary && (
              <div className="ad-prod-notice">
                <Star size={17} />

                This is the primary image.
                If other images remain, the backend
                will select a replacement primary image.
              </div>
            )}

            <small>
              This removes the image from the product
              gallery. Cloudinary asset cleanup is
              managed separately by the backend.
            </small>

            {modalError && (
              <div
                className="ad-prod-error"
                role="alert"
              >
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
              onClick={closeModal}
            >
              Cancel
            </button>

            <button
              type="button"
              className="ad-prod-danger"
              disabled={busy}
              onClick={handleDelete}
            >
              {busy ? (
                <LoaderCircle
                  size={17}
                  className="ad-prod-spin"
                />
              ) : (
                <Trash2 size={17} />
              )}

              {busy ? "Removing..." : "Remove Image"}
            </button>
          </div>
        </ImageModal>
      )}

      {/* ==================================
          FULL IMAGE PREVIEW
      ================================== */}

      {modal?.type === "preview" && (
        <ImageModal
          title="Image Preview"
          onClose={closeModal}
        >
          <div className="ad-prod-modal-body">
            <div className="ad-prod-full-image-preview">
              <img
                src={modal.image.url}
                alt={modal.image.altText || "Product image"}
              />
            </div>

            {modal.image.altText && (
              <p>{modal.image.altText}</p>
            )}
          </div>

          <div className="ad-prod-modal-footer">
            <button
              type="button"
              className="ad-prod-secondary"
              onClick={closeModal}
            >
              Close Preview
            </button>
          </div>
        </ImageModal>
      )}

    </div>
  );
};

export default ProductImageManager;
