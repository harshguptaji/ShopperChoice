import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { useDispatch, useSelector } from "react-redux";

import {
  ArrowLeft,
  RefreshCw,
  Pencil,
  Plus,
  Save,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Info,
  LockKeyhole,
  X,
} from "lucide-react";

import {
  getAttributeById,
  editAttribute,
  updateAttributeStatus,
  addAttributeOptions,
  editAttributeOption,
  clearSelectedAttribute,
  clearUpdateAttributeState,
} from "../../../features/admin/attributes/adminAttributeSlice";

import "../../styling/Attributes.css";

// ==========================================
// CONSTANTS
// ==========================================

const OPTION_TYPES = ["Select", "MultiSelect", "Color"];

// ==========================================
// HELPERS
// ==========================================

const createEmptyOption = (sortOrder = 0) => ({
  id: crypto.randomUUID(),
  label: "",
  value: "",
  colorCode: "#808080",
  sortOrder: String(sortOrder),
  isActive: true,
  isValueEdited: false,
});

const normalizeOptionValue = (value) => value.trim().toLowerCase();

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function AttributeDetails() {
  const { id: attributeId } = useParams();

  const dispatch = useDispatch();

  const {
    selectedAttribute,
    isAttributeDetailsLoading,
    attributeDetailsError,
    isUpdatingAttribute,
    updateAttributeError,
    updateAttributeValidationErrors,
    updateAttributeMessage,
  } = useSelector((state) => state.adminAttribute);

  // ==========================================
  // LOCAL STATE
  // ==========================================

  const [mode, setMode] = useState(null);

  const [editForm, setEditForm] = useState(null);

  const [newOptions, setNewOptions] = useState([]);

  const [editingOption, setEditingOption] = useState(null);

  const [localError, setLocalError] = useState("");

  const submitLock = useRef(false);

  const generationRef = useRef(0);
  const optionDialogRef = useRef(null);
  const isOptionModalOpen = mode === "addOptions" || mode === "editOption";

  const attribute =
    selectedAttribute?._id === attributeId ? selectedAttribute : null;

  const options = attribute?.attributeOptions || [];

  const supportsOptions = OPTION_TYPES.includes(attribute?.attributeType);

  const isColor = attribute?.attributeType === "Color";

  const activeOptions = options.filter((option) => option.isActive).length;

  // ==========================================
  // FETCH ATTRIBUTE DETAILS
  // ==========================================

  useEffect(() => {
    generationRef.current += 1;

    setMode(null);
    setEditForm(null);
    setNewOptions([]);
    setEditingOption(null);
    setLocalError("");

    dispatch(clearSelectedAttribute());
    dispatch(clearUpdateAttributeState());

    dispatch(getAttributeById(attributeId));

    return () => {
      generationRef.current += 1;

      dispatch(clearSelectedAttribute());
      dispatch(clearUpdateAttributeState());
    };
  }, [dispatch, attributeId]);

  useEffect(() => {
    const dialog = optionDialogRef.current;
    if (!dialog || !isOptionModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [isOptionModalOpen, attributeId, Boolean(attribute)]);

  // ==========================================
  // CLEAR MESSAGES
  // ==========================================

  const clearMessages = () => {
    setLocalError("");
    dispatch(clearUpdateAttributeState());
  };

  // ==========================================
  // REFRESH
  // ==========================================

  const handleRefresh = () => {
    if (isUpdatingAttribute || submitLock.current) {
      return;
    }

    clearMessages();

    dispatch(getAttributeById(attributeId));
  };

  // ==========================================
  // CLOSE ACTIVE FORM
  // ==========================================

  const closeForm = () => {
    if (isUpdatingAttribute || submitLock.current) {
      return;
    }

    setMode(null);
    setEditForm(null);
    setNewOptions([]);
    setEditingOption(null);

    clearMessages();
  };

  // ==========================================
  // COMMON MUTATION HANDLER
  // ==========================================

  const runMutation = async (action) => {
    if (submitLock.current || isUpdatingAttribute) {
      return;
    }

    submitLock.current = true;

    const generation = generationRef.current;

    clearMessages();

    try {
      await dispatch(action).unwrap();

      if (generation !== generationRef.current) {
        return;
      }

      setMode(null);
      setEditForm(null);
      setNewOptions([]);
      setEditingOption(null);
      setLocalError("");
    } catch (error) {
      if (generation !== generationRef.current) {
        return;
      }

      // Redux handles backend errors.
      // Handle a rejected thunk condition separately.

      if (error?.name === "ConditionError") {
        setLocalError("Another attribute update is in progress.");
      }
    } finally {
      submitLock.current = false;
    }
  };

  // ==========================================
  // EDIT BASIC INFORMATION
  // ==========================================

  const openEditForm = () => {
    if (!attribute || isUpdatingAttribute) return;

    clearMessages();

    setEditForm({
      attributeName: attribute.attributeName,
      isFilterable: attribute.isFilterable,
      attributeSortOrder: String(attribute.attributeSortOrder ?? 0),
    });

    setMode("edit");
  };

  const handleEditField = (key, value) => {
    clearMessages();

    setEditForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const handleSaveDetails = async (event) => {
    event.preventDefault();

    if (!editForm) return;

    const attributeName = editForm.attributeName.trim();

    const attributeSortOrder = Number(editForm.attributeSortOrder);

    if (attributeName.length < 2 || attributeName.length > 100) {
      setLocalError("Attribute name must contain 2 to 100 characters.");

      return;
    }

    if (
      editForm.attributeSortOrder.trim() === "" ||
      !Number.isSafeInteger(attributeSortOrder) ||
      attributeSortOrder < 0
    ) {
      setLocalError("Sort order must be a non-negative integer.");

      return;
    }

    await runMutation(
      editAttribute({
        attributeId,
        attributeData: {
          attributeName,
          isFilterable: editForm.isFilterable,
          attributeSortOrder,
        },
      }),
    );
  };

  // ==========================================
  // ATTRIBUTE STATUS MANAGEMENT
  // ==========================================

  const handleStatusChange = async () => {
    if (!attribute) return;

    const nextStatus =
      attribute.attributeStatus === "Active" ? "Inactive" : "Active";

    await runMutation(
      updateAttributeStatus({
        attributeId,
        attributeStatus: nextStatus,
      }),
    );
  };

  // ==========================================
  // ADD NEW OPTIONS
  // ==========================================

  const openAddOptions = () => {
    if (!supportsOptions || options.length >= 500 || isUpdatingAttribute) {
      return;
    }

    clearMessages();

    setNewOptions([createEmptyOption(options.length)]);

    setMode("addOptions");
  };

  const handleAddOptionRow = () => {
    if (options.length + newOptions.length >= 500) {
      setLocalError("Maximum 500 options are allowed.");

      return;
    }

    clearMessages();

    setNewOptions((previous) => [
      ...previous,
      createEmptyOption(options.length + previous.length),
    ]);
  };

  const handleRemoveOptionRow = (id) => {
    clearMessages();

    setNewOptions((previous) => previous.filter((option) => option.id !== id));
  };

  const handleNewOptionChange = (id, key, value) => {
    clearMessages();

    setNewOptions((previous) =>
      previous.map((option) => {
        if (option.id !== id) return option;

        if (key === "label") {
          return {
            ...option,
            label: value,
            value: option.isValueEdited
              ? option.value
              : normalizeOptionValue(value),
          };
        }

        if (key === "value") {
          return {
            ...option,
            value,
            isValueEdited: true,
          };
        }

        return {
          ...option,
          [key]: value,
        };
      }),
    );
  };

  // ==========================================
  // VALIDATE OPTION
  // ==========================================

  const validateOption = (option, index = 0) => {
    const label = option.label.trim();

    const value = normalizeOptionValue(option.value);

    const sortOrder = Number(option.sortOrder);

    if (!label || label.length > 100) {
      throw new Error(`Option ${index + 1}: Invalid label.`);
    }

    if (!value || value.length > 100) {
      throw new Error(`Option ${index + 1}: Invalid value.`);
    }

    if (
      String(option.sortOrder).trim() === "" ||
      !Number.isSafeInteger(sortOrder) ||
      sortOrder < 0
    ) {
      throw new Error(`Option ${index + 1}: Invalid sort order.`);
    }

    let colorCode = null;

    if (isColor) {
      colorCode = option.colorCode?.trim().toUpperCase() || null;

      if (colorCode !== null && !/^#[0-9A-F]{6}$/.test(colorCode)) {
        throw new Error(`Option ${index + 1}: Invalid HEX colour code.`);
      }

      if (option.isActive && !colorCode) {
        throw new Error(
          `Option ${index + 1}: Active colours require a HEX code.`,
        );
      }
    }

    return {
      label,
      value,
      colorCode,
      sortOrder,
      isActive: option.isActive,
    };
  };

  // ==========================================
  // SAVE NEW OPTIONS
  // ==========================================

  const handleSaveNewOptions = async (event) => {
    event.preventDefault();

    if (newOptions.length === 0 || options.length + newOptions.length > 500) {
      setLocalError("Invalid number of attribute options.");

      return;
    }

    let payload;

    try {
      const existingValues = new Set(
        options.map((option) => normalizeOptionValue(option.value)),
      );

      payload = newOptions.map((option, index) => {
        const validated = validateOption(option, index);

        if (existingValues.has(validated.value)) {
          throw new Error(`Option "${validated.value}" already exists.`);
        }

        existingValues.add(validated.value);

        return validated;
      });
    } catch (error) {
      setLocalError(error.message);
      return;
    }

    await runMutation(
      addAttributeOptions({
        attributeId,
        options: payload,
      }),
    );
  };

  // ==========================================
  // EDIT EXISTING OPTION
  // ==========================================

  const openEditOption = (option) => {
    if (isUpdatingAttribute) return;

    clearMessages();

    setEditingOption({
      originalValue: option.value,
      label: option.label,
      value: option.value,
      colorCode: option.colorCode || "",
      sortOrder: String(option.sortOrder ?? 0),
      isActive: option.isActive,
      wasActive: option.isActive,
    });

    setMode("editOption");
  };

  const handleEditOptionChange = (key, value) => {
    clearMessages();

    setEditingOption((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const handleSaveEditedOption = async (event) => {
    event.preventDefault();

    if (!editingOption) return;

    if (
      editingOption.wasActive &&
      !editingOption.isActive &&
      activeOptions <= 1
    ) {
      setLocalError("At least one active option must remain.");

      return;
    }

    let validated;

    try {
      validated = validateOption(editingOption);
    } catch (error) {
      setLocalError(error.message);
      return;
    }

    await runMutation(
      editAttributeOption({
        attributeId,

        optionValue: editingOption.originalValue,

        optionData: {
          label: validated.label,
          colorCode: validated.colorCode,
          sortOrder: validated.sortOrder,
          isActive: validated.isActive,
        },
      }),
    );
  };

  // ==========================================
  // LOADING AND ERROR STATES
  // ==========================================

  if (isAttributeDetailsLoading && !attribute) {
    return (
      <div className="ad-attr-page">
        <div className="ad-attr-card">
          <div className="ad-attr-empty" role="status">
            <RefreshCw size={32} className="ad-attr-spin" />

            <h3>Loading attribute details...</h3>
          </div>
        </div>
      </div>
    );
  }

  if (!attribute) {
    return (
      <div className="ad-attr-page">
        <Link to="/admin/attributes" className="ad-attr-back">
          <ArrowLeft size={17} />
          Back to Attributes
        </Link>

        <div className="ad-attr-card">
          <div className="ad-attr-empty" role="alert">
            <AlertCircle size={32} />

            <h3>Unable to load attribute</h3>

            <p>
              {attributeDetailsError || "Attribute details are unavailable."}
            </p>

            <button
              type="button"
              className="ad-attr-primary"
              onClick={handleRefresh}>
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isActive = attribute.attributeStatus === "Active";

  const isBusy = isUpdatingAttribute || isAttributeDetailsLoading;

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="ad-attr-page">
      {/* BACK LINK */}

      <Link
        to="/admin/attributes"
        className="ad-attr-back"
        onClick={(event) => {
          if (isUpdatingAttribute) {
            event.preventDefault();
          }
        }}>
        <ArrowLeft size={17} />
        Back to Attributes
      </Link>

      {/* PAGE HEADER */}

      <div className="ad-attr-header">
        <div>
          <h1>{attribute.attributeName}</h1>

          <p>Manage attribute information, configuration and options.</p>
        </div>

        <div className="ad-attr-toolbar-actions">
          <button
            type="button"
            className="ad-attr-secondary"
            disabled={isBusy || Boolean(mode)}
            onClick={handleRefresh}>
            <RefreshCw
              size={17}
              className={isAttributeDetailsLoading ? "ad-attr-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            className={isActive ? "ad-attr-danger" : "ad-attr-primary"}
            disabled={isBusy || Boolean(mode)}
            onClick={() => {
              clearMessages();
              setMode("status");
            }}>
            {isActive ? "Deactivate" : "Activate"}
          </button>
        </div>
      </div>

      <div className="ad-attr-form">
        {/* ======================================
            MESSAGES
        ====================================== */}

        {updateAttributeMessage && (
          <div className="ad-attr-alert is-success" role="status">
            <CheckCircle2 size={20} />

            <div>{updateAttributeMessage}</div>
          </div>
        )}

        {!isOptionModalOpen &&
          (localError || updateAttributeError || attributeDetailsError) && (
            <div className="ad-attr-alert is-error" role="alert">
              <AlertCircle size={20} />

              <div>
                <strong>
                  {localError || updateAttributeError || attributeDetailsError}
                </strong>

                {!localError && updateAttributeValidationErrors.length > 0 && (
                  <ul>
                    {updateAttributeValidationErrors.map((error, index) => (
                      <li key={index}>{error}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

        {/* ======================================
            STATUS CONFIRMATION
        ====================================== */}

        {mode === "status" && (
          <section className="ad-attr-form-section">
            <div className="ad-attr-section-heading">
              <div>
                <h2>Confirm {isActive ? "Deactivation" : "Activation"}</h2>
              </div>
            </div>

            <div className="ad-attr-alert is-warning">
              <AlertCircle size={20} />

              <div>
                {isActive
                  ? "This attribute may be referenced by existing categories and products. Deactivating it could affect product configuration and filtering."
                  : "This will mark the attribute as active again."}
              </div>
            </div>

            <div className="ad-attr-form-actions" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="ad-attr-secondary"
                disabled={isBusy}
                onClick={closeForm}>
                Cancel
              </button>

              <button
                type="button"
                className={isActive ? "ad-attr-danger" : "ad-attr-primary"}
                disabled={isBusy}
                onClick={handleStatusChange}>
                {isUpdatingAttribute
                  ? "Updating..."
                  : isActive
                    ? "Confirm Deactivation"
                    : "Confirm Activation"}
              </button>
            </div>
          </section>
        )}

        {/* ======================================
            BASIC INFORMATION
        ====================================== */}

        <section className="ad-attr-form-section">
          <div className="ad-attr-section-heading">
            <div>
              <h2>Basic Information</h2>

              <p>Global attribute configuration.</p>
            </div>

            <button
              type="button"
              className="ad-attr-secondary"
              disabled={isBusy || Boolean(mode)}
              onClick={openEditForm}>
              <Pencil size={16} />
              Edit Details
            </button>
          </div>

          {mode === "edit" && editForm ? (
            <form
              className="ad-attr-form"
              onSubmit={handleSaveDetails}
              noValidate>
              <div className="ad-attr-form-grid">
                <div className="ad-attr-field">
                  <label htmlFor="edit-attr-name">Attribute Name</label>

                  <input
                    id="edit-attr-name"
                    value={editForm.attributeName}
                    maxLength={100}
                    disabled={isBusy}
                    onChange={(event) =>
                      handleEditField("attributeName", event.target.value)
                    }
                  />
                </div>

                <div className="ad-attr-field">
                  <label htmlFor="edit-attr-sort">Sort Order</label>

                  <input
                    id="edit-attr-sort"
                    type="number"
                    min={0}
                    step={1}
                    value={editForm.attributeSortOrder}
                    disabled={isBusy}
                    onChange={(event) =>
                      handleEditField("attributeSortOrder", event.target.value)
                    }
                  />
                </div>
              </div>

              <label className="ad-attr-checkbox-card">
                <input
                  type="checkbox"
                  checked={editForm.isFilterable}
                  disabled={isBusy}
                  onChange={(event) =>
                    handleEditField("isFilterable", event.target.checked)
                  }
                />

                <div>
                  <strong>Enable Product Filtering</strong>

                  <small>
                    Allow this attribute to be used for category product
                    filters.
                  </small>
                </div>
              </label>

              <div className="ad-attr-alert is-info">
                <Info size={18} />

                <div>
                  Attribute code, type, numeric configuration and variant
                  settings cannot be changed through general editing.
                </div>
              </div>

              <div className="ad-attr-form-actions">
                <button
                  type="button"
                  className="ad-attr-secondary"
                  disabled={isBusy}
                  onClick={closeForm}>
                  Cancel
                </button>

                <button
                  type="submit"
                  className="ad-attr-primary"
                  disabled={isBusy}>
                  <Save size={17} />

                  {isUpdatingAttribute ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          ) : (
            <div className="ad-attr-details-grid">
              <DetailItem
                label="Attribute Name"
                value={attribute.attributeName}
              />

              <DetailItem
                label="Attribute Code"
                value={attribute.attributeCode}
                locked
              />

              <DetailItem
                label="Attribute Type"
                value={attribute.attributeType}
                locked
              />

              <DetailItem
                label="Sort Order"
                value={attribute.attributeSortOrder}
              />

              <DetailItem
                label="Filterable"
                value={attribute.isFilterable ? "Enabled" : "Disabled"}
              />

              <DetailItem
                label="Variant Attribute"
                value={attribute.isVariantAttribute ? "Enabled" : "Disabled"}
                locked
              />

              <DetailItem
                label="Status"
                value={
                  <span
                    className={`ad-attr-status ${
                      isActive ? "is-active" : "is-inactive"
                    }`}>
                    {attribute.attributeStatus}
                  </span>
                }
              />
            </div>
          )}
        </section>

        {/* ======================================
            NUMERIC CONFIGURATION
        ====================================== */}

        {attribute.attributeType === "Number" && (
          <section className="ad-attr-form-section">
            <div className="ad-attr-section-heading">
              <div>
                <h2>Numeric Configuration</h2>

                <p>Read-only structural settings.</p>
              </div>

              <LockKeyhole size={18} />
            </div>

            <div className="ad-attr-details-grid">
              <DetailItem
                label="Measurement Unit"
                value={attribute.attributeUnit || "Not specified"}
                locked
              />

              <DetailItem
                label="Minimum Value"
                value={attribute.attributeMin ?? "No minimum"}
                locked
              />

              <DetailItem
                label="Maximum Value"
                value={attribute.attributeMax ?? "No maximum"}
                locked
              />
            </div>
          </section>
        )}

        {/* ======================================
            ATTRIBUTE OPTIONS
        ====================================== */}

        {supportsOptions && (
          <section className="ad-attr-form-section">
            <div className="ad-attr-section-heading">
              <div>
                <h2>Attribute Options</h2>

                <p>
                  {options.length} total options · {activeOptions} active ·{" "}
                  {options.length - activeOptions} inactive
                </p>
              </div>

              <button
                type="button"
                className="ad-attr-primary"
                disabled={isBusy || Boolean(mode) || options.length >= 500}
                onClick={openAddOptions}>
                <Plus size={17} />
                Add Options
              </button>
            </div>

            {/* OPTION TABLE */}

            <div className="ad-attr-table-wrapper">
              <table className="ad-attr-table" style={{ minWidth: 650 }}>
                <thead>
                  <tr>
                    <th>S.No.</th>
                    <th>Label</th>
                    <th>Value</th>

                    {isColor && <th>Colour</th>}

                    <th>Sort Order</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {[...options]
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((option, index) => (
                      <tr key={option.value}>
                        <td>{index + 1}</td>

                        <td>
                          <strong>{option.label}</strong>
                        </td>

                        <td>{option.value}</td>

                        {isColor && (
                          <td>
                            <div className="ad-attr-color-field">
                              {option.colorCode && (
                                <span
                                  className="ad-attr-color-preview"
                                  style={{
                                    backgroundColor: option.colorCode,
                                  }}
                                />
                              )}

                              {option.colorCode || "—"}
                            </div>
                          </td>
                        )}

                        <td>{option.sortOrder}</td>

                        <td>
                          <span
                            className={`ad-attr-status ${
                              option.isActive ? "is-active" : "is-inactive"
                            }`}>
                            {option.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td>
                          <button
                            type="button"
                            className="ad-attr-secondary"
                            disabled={isBusy || Boolean(mode)}
                            onClick={() => openEditOption(option)}>
                            <Pencil size={14} />
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ======================================
            RECORD INFORMATION
        ====================================== */}

        <section className="ad-attr-form-section">
          <div className="ad-attr-section-heading">
            <div>
              <h2>Record Information</h2>

              <p>Attribute creation and update history.</p>
            </div>
          </div>

          <div className="ad-attr-details-grid">
            <DetailItem label="Attribute ID" value={attribute._id} />

            <DetailItem
              label="Created At"
              value={formatDate(attribute.createdAt)}
            />

            <DetailItem
              label="Last Updated"
              value={formatDate(attribute.updatedAt)}
            />

            <DetailItem label="Created By" value={attribute.createdBy || "—"} />

            <DetailItem label="Updated By" value={attribute.updatedBy || "—"} />
          </div>
        </section>
      </div>

      <dialog
        ref={optionDialogRef}
        className="ad-attr-option-modal"
        aria-labelledby="attribute-option-modal-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!isBusy) closeForm();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget && !isBusy) closeForm();
        }}>
        {isOptionModalOpen && (
          <form
            className="ad-attr-modal-content"
            noValidate
            onSubmit={
              mode === "addOptions"
                ? handleSaveNewOptions
                : handleSaveEditedOption
            }>
            <div className="ad-attr-modal-header">
              <div>
                <h2 id="attribute-option-modal-title">
                  {mode === "addOptions" ? "Add New Options" : "Edit Option"}
                </h2>
                <p>
                  {mode === "addOptions"
                    ? `Add options to ${attribute.attributeName}.`
                    : `Editing: ${editingOption?.originalValue}`}
                </p>
              </div>
              <button
                type="button"
                className="ad-attr-modal-close"
                aria-label="Close popup"
                disabled={isBusy}
                onClick={closeForm}>
                <X size={22} />
              </button>
            </div>
            <div className="ad-attr-modal-body">
              {mode === "addOptions" && (
                <>
                  <div className="ad-attr-modal-toolbar">
                    <div>
                      <strong>New Options</strong>
                      <p>
                        {options.length} existing · {newOptions.length} new
                      </p>
                    </div>
                  </div>
                  <div className="ad-attr-modal-options">
                    {newOptions.map((option, index) => (
                      <div
                        key={option.id}
                        className="ad-attr-modal-option-card">
                        <div className="ad-attr-modal-option-heading">
                          <strong>Option {index + 1}</strong>
                        </div>
                        <OptionFields
                          option={option}
                          isColor={isColor}
                          disabled={isBusy}
                          onChange={(key, value) =>
                            handleNewOptionChange(option.id, key, value)
                          }
                          onRemove={() => handleRemoveOptionRow(option.id)}
                          canRemove={newOptions.length > 1}
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="ad-attr-modal-add-more"
                    disabled={
                      isBusy || options.length + newOptions.length >= 500
                    }
                    onClick={handleAddOptionRow}>
                    <Plus size={17} /> Add Another Option
                  </button>
                  <div className="ad-attr-alert is-info">
                    <Info size={18} />
                    <div>
                      Existing options will remain unchanged. Option values
                      cannot be changed after creation.
                    </div>
                  </div>
                </>
              )}
              {mode === "editOption" && editingOption && (
                <>
                  <div className="ad-attr-modal-option-card">
                    <OptionFields
                      option={editingOption}
                      isColor={isColor}
                      disabled={isBusy}
                      isEditing
                      preventDeactivation={
                        editingOption.wasActive && activeOptions <= 1
                      }
                      onChange={handleEditOptionChange}
                    />
                  </div>
                  <div className="ad-attr-alert is-info">
                    <LockKeyhole size={18} />
                    <div>
                      The stored option value cannot be changed because products
                      and categories may reference it.
                    </div>
                  </div>
                  {editingOption.wasActive && !editingOption.isActive && (
                    <div className="ad-attr-alert is-warning">
                      <AlertCircle size={18} />
                      <div>
                        Deactivating this option may affect existing product
                        configurations.
                      </div>
                    </div>
                  )}
                </>
              )}
              {(localError || updateAttributeError) && (
                <div className="ad-attr-alert is-error" role="alert">
                  <AlertCircle size={20} />
                  <div>
                    <strong>{localError || updateAttributeError}</strong>
                    {!localError &&
                      updateAttributeValidationErrors.length > 0 && (
                        <ul>
                          {updateAttributeValidationErrors.map(
                            (error, index) => (
                              <li key={index}>{error}</li>
                            ),
                          )}
                        </ul>
                      )}
                  </div>
                </div>
              )}
            </div>
            <div className="ad-attr-modal-footer">
              <button
                type="button"
                className="ad-attr-secondary"
                disabled={isBusy}
                onClick={closeForm}>
                Cancel
              </button>
              <button
                type="submit"
                className="ad-attr-primary"
                disabled={isBusy}>
                {isUpdatingAttribute ? (
                  <RefreshCw size={17} className="ad-attr-spin" />
                ) : (
                  <Save size={17} />
                )}
                {isUpdatingAttribute
                  ? "Saving..."
                  : mode === "addOptions"
                    ? "Save Options"
                    : "Save Changes"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}

// ==========================================
// DETAIL ITEM COMPONENT
// ==========================================

function DetailItem({ label, value, locked = false }) {
  return (
    <div className="ad-attr-detail-item">
      <span>
        {label}

        {locked && (
          <LockKeyhole
            size={12}
            style={{
              marginLeft: 6,
              verticalAlign: "middle",
            }}
          />
        )}
      </span>

      <strong>{value ?? "—"}</strong>
    </div>
  );
}

// ==========================================
// REUSABLE OPTION FIELDS
// ==========================================

function OptionFields({
  option,
  isColor,
  disabled,
  isEditing = false,
  preventDeactivation = false,
  onChange,
  onRemove,
  canRemove = false,
}) {
  const fieldId = option.id || "existing-option";

  return (
    <div className="ad-attr-option-row">
      {/* LABEL */}

      <div className="ad-attr-field">
        <label htmlFor={`${fieldId}-label`}>Label *</label>

        <input
          id={`${fieldId}-label`}
          type="text"
          value={option.label}
          maxLength={100}
          placeholder="Option label"
          disabled={disabled}
          onChange={(event) => onChange("label", event.target.value)}
        />
      </div>

      {/* VALUE */}

      <div className="ad-attr-field">
        <label htmlFor={`${fieldId}-value`}>
          Value *
          {isEditing && <LockKeyhole size={12} style={{ marginLeft: 5 }} />}
        </label>

        <input
          id={`${fieldId}-value`}
          type="text"
          value={option.value}
          maxLength={100}
          placeholder="Option value"
          disabled={disabled || isEditing}
          onChange={(event) => onChange("value", event.target.value)}
        />
      </div>

      {/* COLOUR */}

      {isColor && (
        <div className="ad-attr-field">
          <label htmlFor={`${fieldId}-hex`}>HEX Colour</label>

          <div className="ad-attr-color-field">
            <input
              type="color"
              aria-label="Choose option colour"
              value={
                /^#[0-9a-fA-F]{6}$/.test(option.colorCode)
                  ? option.colorCode
                  : "#808080"
              }
              disabled={disabled}
              onChange={(event) =>
                onChange("colorCode", event.target.value.toUpperCase())
              }
            />

            <input
              id={`${fieldId}-hex`}
              type="text"
              value={option.colorCode}
              maxLength={7}
              placeholder="#FF0000"
              disabled={disabled}
              onChange={(event) =>
                onChange("colorCode", event.target.value.toUpperCase())
              }
            />
          </div>
        </div>
      )}

      {/* SORT ORDER */}

      <div className="ad-attr-field">
        <label htmlFor={`${fieldId}-sort`}>Sort Order</label>

        <input
          id={`${fieldId}-sort`}
          type="number"
          min={0}
          step={1}
          value={option.sortOrder}
          disabled={disabled}
          onChange={(event) => onChange("sortOrder", event.target.value)}
        />
      </div>

      {/* STATUS */}

      <div className="ad-attr-field">
        <label htmlFor={`${fieldId}-status`}>Status</label>

        <select
          id={`${fieldId}-status`}
          value={option.isActive ? "true" : "false"}
          disabled={disabled}
          onChange={(event) =>
            onChange("isActive", event.target.value === "true")
          }>
          <option value="true">Active</option>

          <option value="false" disabled={preventDeactivation}>
            Inactive
          </option>
        </select>
      </div>

      {/* REMOVE UNSAVED OPTION */}

      {!isEditing && (
        <button
          type="button"
          className="ad-attr-icon-button"
          aria-label="Remove unsaved option"
          title="Remove option"
          disabled={disabled || !canRemove}
          onClick={onRemove}>
          <Trash2 size={17} />
        </button>
      )}
    </div>
  );
}
