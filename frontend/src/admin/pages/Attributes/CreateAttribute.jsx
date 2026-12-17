import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useDispatch, useSelector } from "react-redux";

import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  RefreshCw,
  AlertCircle,
  Info,
} from "lucide-react";

import {
  createAttribute,
  clearCreateAttributeState,
} from "../../../features/admin/attributes/adminAttributeSlice";

import "../../styling/Attributes.css";

// ==========================================
// CONSTANTS
// ==========================================

const ATTRIBUTE_TYPES = [
  "Select",
  "MultiSelect",
  "Number",
  "Boolean",
  "Text",
  "Color",
];

const OPTION_TYPES = [
  "Select",
  "MultiSelect",
  "Color",
];

const VARIANT_TYPES = [
  "Select",
  "Color",
  "Number",
  "Boolean",
];

const TYPE_DESCRIPTIONS = {
  Select: "Select one option from a predefined list.",
  MultiSelect: "Select multiple predefined options.",
  Number: "Enter a numeric value with optional limits.",
  Boolean: "Choose between true and false.",
  Text: "Enter a custom text value.",
  Color: "Select a colour with a HEX colour code.",
};

const INITIAL_FORM = {
  attributeName: "",
  attributeCode: "",
  attributeType: "Select",
  attributeUnit: "",
  attributeMin: "",
  attributeMax: "",
  isFilterable: true,
  isVariantAttribute: false,
  attributeStatus: "Active",
  attributeSortOrder: "0",
};

// ==========================================
// HELPERS
// ==========================================

const generateAttributeCode = (name) => {
  let code = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  if (/^[0-9]/.test(code)) {
    code = `attr_${code}`;
  }

  return code.slice(0, 60);
};

const normalizeOptionValue = (value) =>
  value.trim().toLowerCase();

const createEmptyOption = (sortOrder = 0) => ({
  id: crypto.randomUUID(),
  label: "",
  value: "",
  colorCode: "#808080",
  sortOrder: String(sortOrder),
  isActive: true,
  isValueEdited: false,
});

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function CreateAttribute() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const {
    isCreatingAttribute,
    createAttributeError,
    createAttributeValidationErrors,
  } = useSelector((state) => state.adminAttribute);

  // ==========================================
  // LOCAL STATE
  // ==========================================

  const [form, setForm] = useState({
    ...INITIAL_FORM,
  });

  const [options, setOptions] = useState(() => [
    createEmptyOption(),
  ]);

  const [isCodeEdited, setIsCodeEdited] =
    useState(false);

  const [localError, setLocalError] =
    useState("");

  const submitLock = useRef(false);
  const mountedRef = useRef(true);

  const supportsOptions = OPTION_TYPES.includes(
    form.attributeType
  );

  const supportsVariants = VARIANT_TYPES.includes(
    form.attributeType
  );

  const isNumber = form.attributeType === "Number";
  const isColor = form.attributeType === "Color";

  // ==========================================
  // INITIALIZE AND CLEANUP
  // ==========================================

  useEffect(() => {
    mountedRef.current = true;

    dispatch(clearCreateAttributeState());

    return () => {
      mountedRef.current = false;
      dispatch(clearCreateAttributeState());
    };
  }, [dispatch]);

  // ==========================================
  // CLEAR ERRORS
  // ==========================================

  const clearErrors = () => {
    setLocalError("");

    if (
      createAttributeError ||
      createAttributeValidationErrors.length > 0
    ) {
      dispatch(clearCreateAttributeState());
    }
  };

  // ==========================================
  // ATTRIBUTE NAME
  // ==========================================

  const handleNameChange = (value) => {
    clearErrors();

    setForm((previous) => ({
      ...previous,

      attributeName: value,

      attributeCode: isCodeEdited
        ? previous.attributeCode
        : generateAttributeCode(value),
    }));
  };

  // ==========================================
  // ATTRIBUTE CODE
  // ==========================================

  const handleCodeChange = (value) => {
    clearErrors();

    setIsCodeEdited(true);

    setForm((previous) => ({
      ...previous,
      attributeCode: value.toLowerCase(),
    }));
  };

  // ==========================================
  // GENERAL FIELD CHANGE
  // ==========================================

  const handleFieldChange = (key, value) => {
    clearErrors();

    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  // ==========================================
  // ATTRIBUTE TYPE CHANGE
  // ==========================================

  const handleTypeChange = (type) => {
    clearErrors();

    setForm((previous) => ({
      ...previous,

      attributeType: type,

      isVariantAttribute: VARIANT_TYPES.includes(type)
        ? previous.isVariantAttribute
        : false,

      attributeUnit:
        type === "Number"
          ? previous.attributeUnit
          : "",

      attributeMin:
        type === "Number"
          ? previous.attributeMin
          : "",

      attributeMax:
        type === "Number"
          ? previous.attributeMax
          : "",
    }));

    if (
      OPTION_TYPES.includes(type) &&
      options.length === 0
    ) {
      setOptions([createEmptyOption()]);
    }
  };

  // ==========================================
  // ADD OPTION
  // ==========================================

  const handleAddOption = () => {
    if (options.length >= 500) {
      setLocalError(
        "Maximum 500 options are allowed"
      );

      return;
    }

    clearErrors();

    setOptions((previous) => [
      ...previous,
      createEmptyOption(previous.length),
    ]);
  };

  // ==========================================
  // REMOVE OPTION
  // ==========================================

  const handleRemoveOption = (id) => {
    clearErrors();

    setOptions((previous) =>
      previous.filter((option) => option.id !== id)
    );
  };

  // ==========================================
  // UPDATE OPTION
  // ==========================================

  const handleOptionChange = (id, key, value) => {
    clearErrors();

    setOptions((previous) =>
      previous.map((option) => {
        if (option.id !== id) {
          return option;
        }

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
      })
    );
  };

  // ==========================================
  // BUILD AND VALIDATE API PAYLOAD
  // ==========================================

  const buildPayload = () => {
    const attributeName = form.attributeName.trim();

    const attributeCode = form.attributeCode
      .trim()
      .toLowerCase();

    if (
      attributeName.length < 2 ||
      attributeName.length > 100
    ) {
      throw new Error(
        "Attribute name must contain 2 to 100 characters"
      );
    }

    if (
      !/^[a-z][a-z0-9_]*$/.test(attributeCode) ||
      attributeCode.length > 60
    ) {
      throw new Error(
        "Attribute code must start with a letter and contain only lowercase letters, numbers and underscores"
      );
    }

    if (
      !ATTRIBUTE_TYPES.includes(form.attributeType)
    ) {
      throw new Error("Invalid attribute type");
    }

    if (
      !["Active", "Inactive"].includes(
        form.attributeStatus
      )
    ) {
      throw new Error("Invalid attribute status");
    }

    const attributeSortOrder = Number(
      form.attributeSortOrder
    );

    if (
      form.attributeSortOrder.trim() === "" ||
      !Number.isSafeInteger(attributeSortOrder) ||
      attributeSortOrder < 0
    ) {
      throw new Error(
        "Sort order must be a non-negative integer"
      );
    }

    // ========================================
    // NUMERIC CONFIGURATION
    // ========================================

    let attributeMin = null;
    let attributeMax = null;
    let attributeUnit = "";

    if (isNumber) {
      attributeUnit = form.attributeUnit.trim();

      if (attributeUnit.length > 30) {
        throw new Error(
          "Measurement unit cannot exceed 30 characters"
        );
      }

      attributeMin =
        form.attributeMin.trim() === ""
          ? null
          : Number(form.attributeMin);

      attributeMax =
        form.attributeMax.trim() === ""
          ? null
          : Number(form.attributeMax);

      if (
        attributeMin !== null &&
        !Number.isFinite(attributeMin)
      ) {
        throw new Error("Invalid minimum value");
      }

      if (
        attributeMax !== null &&
        !Number.isFinite(attributeMax)
      ) {
        throw new Error("Invalid maximum value");
      }

      if (
        attributeMin !== null &&
        attributeMax !== null &&
        attributeMin > attributeMax
      ) {
        throw new Error(
          "Minimum value cannot exceed maximum value"
        );
      }
    }

    // ========================================
    // OPTION VALIDATION
    // ========================================

    let attributeOptions = [];

    if (supportsOptions) {
      if (
        options.length === 0 ||
        options.length > 500
      ) {
        throw new Error(
          "Please provide between 1 and 500 options"
        );
      }

      if (
        !options.some((option) => option.isActive)
      ) {
        throw new Error(
          "At least one active option is required"
        );
      }

      const existingValues = new Set();

      attributeOptions = options.map(
        (option, index) => {
          const label = option.label.trim();

          const value = normalizeOptionValue(
            option.value
          );

          const sortOrder = Number(
            option.sortOrder
          );

          if (
            !label ||
            label.length > 100
          ) {
            throw new Error(
              `Option ${index + 1}: Enter a valid label`
            );
          }

          if (
            !value ||
            value.length > 100
          ) {
            throw new Error(
              `Option ${index + 1}: Enter a valid value`
            );
          }

          if (existingValues.has(value)) {
            throw new Error(
              `Duplicate option value: ${value}`
            );
          }

          existingValues.add(value);

          if (
            option.sortOrder.trim() === "" ||
            !Number.isSafeInteger(sortOrder) ||
            sortOrder < 0
          ) {
            throw new Error(
              `Option ${index + 1}: Invalid sort order`
            );
          }

          let colorCode = null;

          if (isColor) {
            colorCode =
              option.colorCode.trim().toUpperCase() ||
              null;

            if (
              colorCode !== null &&
              !/^#[0-9A-F]{6}$/.test(colorCode)
            ) {
              throw new Error(
                `Option ${index + 1}: Invalid HEX colour code`
              );
            }

            if (option.isActive && !colorCode) {
              throw new Error(
                `Option ${index + 1}: Active colours require a HEX code`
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
        }
      );
    }

    // ========================================
    // FINAL API PAYLOAD
    // ========================================

    return {
      attributeName,
      attributeCode,

      attributeType: form.attributeType,

      attributeOptions,
      attributeUnit,
      attributeMin,
      attributeMax,

      isFilterable: form.isFilterable,

      isVariantAttribute:
        supportsVariants && form.isVariantAttribute,

      attributeStatus: form.attributeStatus,

      attributeSortOrder,
    };
  };

  // ==========================================
  // SUBMIT ATTRIBUTE
  // ==========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (
      submitLock.current ||
      isCreatingAttribute
    ) {
      return;
    }

    clearErrors();

    let payload;

    try {
      payload = buildPayload();
    } catch (error) {
      setLocalError(error.message);
      return;
    }

    submitLock.current = true;

    try {
      const response = await dispatch(
        createAttribute(payload)
      ).unwrap();

      if (!mountedRef.current) return;

      if (response?.data?._id) {
        navigate(
          `/admin/attributes/${response.data._id}`,
          { replace: true }
        );
      } else {
        navigate("/admin/attributes", {
          replace: true,
        });
      }
    } catch {
      // Backend errors are managed by Redux.
    } finally {
      submitLock.current = false;
    }
  };

  // ==========================================
  // RESET FORM
  // ==========================================

  const handleReset = () => {
    if (
      isCreatingAttribute ||
      submitLock.current
    ) {
      return;
    }

    setForm({ ...INITIAL_FORM });

    setOptions([createEmptyOption()]);

    setIsCodeEdited(false);

    setLocalError("");

    dispatch(clearCreateAttributeState());
  };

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
          if (isCreatingAttribute) {
            event.preventDefault();
          }
        }}
      >
        <ArrowLeft size={17} />
        Back to Attributes
      </Link>

      {/* PAGE HEADER */}

      <div className="ad-attr-header">
        <div>
          <h1>Create Attribute</h1>

          <p>
            Configure a new global product attribute
            and its available options.
          </p>
        </div>
      </div>

      <form
        className="ad-attr-form"
        onSubmit={handleSubmit}
        noValidate
      >

        {/* ======================================
            BASIC INFORMATION
        ====================================== */}

        <section className="ad-attr-form-section">
          <div className="ad-attr-section-heading">
            <div>
              <h2>Basic Information</h2>

              <p>
                Define the attribute name, identifier
                and data type.
              </p>
            </div>
          </div>

          <div className="ad-attr-form-grid">

            {/* ATTRIBUTE NAME */}

            <div className="ad-attr-field">
              <label htmlFor="attributeName">
                Attribute Name{" "}
                <span className="ad-attr-required">
                  *
                </span>
              </label>

              <input
                id="attributeName"
                type="text"
                placeholder="e.g. Colour, Size, Material"
                value={form.attributeName}
                maxLength={100}
                disabled={isCreatingAttribute}
                onChange={(event) =>
                  handleNameChange(event.target.value)
                }
              />

              <small>
                Display name used throughout the
                product catalogue.
              </small>
            </div>

            {/* ATTRIBUTE CODE */}

            <div className="ad-attr-field">
              <label htmlFor="attributeCode">
                Attribute Code{" "}
                <span className="ad-attr-required">
                  *
                </span>
              </label>

              <input
                id="attributeCode"
                type="text"
                placeholder="e.g. colour"
                value={form.attributeCode}
                maxLength={60}
                disabled={isCreatingAttribute}
                onChange={(event) =>
                  handleCodeChange(event.target.value)
                }
              />

              <small>
                Unique identifier. Cannot be changed
                after creation.
              </small>
            </div>

            {/* ATTRIBUTE TYPE */}

            <div className="ad-attr-field">
              <label htmlFor="attributeType">
                Attribute Type{" "}
                <span className="ad-attr-required">
                  *
                </span>
              </label>

              <select
                id="attributeType"
                value={form.attributeType}
                disabled={isCreatingAttribute}
                onChange={(event) =>
                  handleTypeChange(event.target.value)
                }
              >
                {ATTRIBUTE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>

              <small>
                {TYPE_DESCRIPTIONS[form.attributeType]}
              </small>
            </div>

            {/* SORT ORDER */}

            <div className="ad-attr-field">
              <label htmlFor="attributeSortOrder">
                Sort Order
              </label>

              <input
                id="attributeSortOrder"
                type="number"
                min={0}
                step={1}
                value={form.attributeSortOrder}
                disabled={isCreatingAttribute}
                onChange={(event) =>
                  handleFieldChange(
                    "attributeSortOrder",
                    event.target.value
                  )
                }
              />

              <small>
                Lower numbers appear first.
              </small>
            </div>
          </div>
        </section>

        {/* ======================================
            ATTRIBUTE OPTIONS
        ====================================== */}

        {supportsOptions && (
          <section className="ad-attr-form-section">
            <div className="ad-attr-section-heading">
              <div>
                <h2>Attribute Options</h2>

                <p>
                  Configure the values available for
                  this attribute.
                </p>
              </div>

              <button
                type="button"
                className="ad-attr-secondary"
                disabled={
                  isCreatingAttribute ||
                  options.length >= 500
                }
                onClick={handleAddOption}
              >
                <Plus size={17} />
                Add Option
              </button>
            </div>

            <div className="ad-attr-option-list">
              {options.map((option, index) => (
                <div
                  key={option.id}
                  className="ad-attr-option-row"
                >

                  {/* OPTION LABEL */}

                  <div className="ad-attr-field">
                    <label
                      htmlFor={`label-${option.id}`}
                    >
                      Label *
                    </label>

                    <input
                      id={`label-${option.id}`}
                      type="text"
                      placeholder="e.g. Extra Large"
                      value={option.label}
                      maxLength={100}
                      disabled={isCreatingAttribute}
                      onChange={(event) =>
                        handleOptionChange(
                          option.id,
                          "label",
                          event.target.value
                        )
                      }
                    />
                  </div>

                  {/* OPTION VALUE */}

                  <div className="ad-attr-field">
                    <label
                      htmlFor={`value-${option.id}`}
                    >
                      Value *
                    </label>

                    <input
                      id={`value-${option.id}`}
                      type="text"
                      placeholder="e.g. xl"
                      value={option.value}
                      maxLength={100}
                      disabled={isCreatingAttribute}
                      onChange={(event) =>
                        handleOptionChange(
                          option.id,
                          "value",
                          event.target.value
                        )
                      }
                    />
                  </div>

                  {/* COLOUR PICKER */}

                  {isColor && (
                    <div className="ad-attr-field">
                      <label
                        htmlFor={`hex-${option.id}`}
                      >
                        HEX Colour
                      </label>

                      <div className="ad-attr-color-field">
                        <input
                          type="color"
                          aria-label={`Choose colour for option ${index + 1}`}
                          value={
                            /^#[0-9a-fA-F]{6}$/.test(
                              option.colorCode
                            )
                              ? option.colorCode
                              : "#808080"
                          }
                          disabled={isCreatingAttribute}
                          onChange={(event) =>
                            handleOptionChange(
                              option.id,
                              "colorCode",
                              event.target.value.toUpperCase()
                            )
                          }
                        />

                        <input
                          id={`hex-${option.id}`}
                          type="text"
                          placeholder="#FF0000"
                          value={option.colorCode}
                          maxLength={7}
                          disabled={isCreatingAttribute}
                          onChange={(event) =>
                            handleOptionChange(
                              option.id,
                              "colorCode",
                              event.target.value.toUpperCase()
                            )
                          }
                        />
                      </div>
                    </div>
                  )}

                  {/* OPTION SORT ORDER */}

                  <div className="ad-attr-field">
                    <label
                      htmlFor={`sort-${option.id}`}
                    >
                      Sort Order
                    </label>

                    <input
                      id={`sort-${option.id}`}
                      type="number"
                      min={0}
                      step={1}
                      value={option.sortOrder}
                      disabled={isCreatingAttribute}
                      onChange={(event) =>
                        handleOptionChange(
                          option.id,
                          "sortOrder",
                          event.target.value
                        )
                      }
                    />
                  </div>

                  {/* OPTION STATUS */}

                  <div className="ad-attr-field">
                    <label
                      htmlFor={`status-${option.id}`}
                    >
                      Status
                    </label>

                    <select
                      id={`status-${option.id}`}
                      value={
                        option.isActive
                          ? "true"
                          : "false"
                      }
                      disabled={isCreatingAttribute}
                      onChange={(event) =>
                        handleOptionChange(
                          option.id,
                          "isActive",
                          event.target.value === "true"
                        )
                      }
                    >
                      <option value="true">
                        Active
                      </option>

                      <option value="false">
                        Inactive
                      </option>
                    </select>
                  </div>

                  {/* REMOVE OPTION */}

                  <button
                    type="button"
                    className="ad-attr-icon-button"
                    aria-label={`Remove option ${index + 1}`}
                    title="Remove option"
                    disabled={
                      isCreatingAttribute ||
                      options.length <= 1
                    }
                    onClick={() =>
                      handleRemoveOption(option.id)
                    }
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>

            <div
              className="ad-attr-alert is-info"
              style={{ marginTop: 16 }}
            >
              <Info size={18} />

              <div>
                {options.length} / 500 options
                configured. Option values cannot be
                changed after creation.
              </div>
            </div>
          </section>
        )}

        {/* ======================================
            NUMERIC CONFIGURATION
        ====================================== */}

        {isNumber && (
          <section className="ad-attr-form-section">
            <div className="ad-attr-section-heading">
              <div>
                <h2>Numeric Configuration</h2>

                <p>
                  Define measurement units and
                  optional numeric limits.
                </p>
              </div>
            </div>

            <div className="ad-attr-form-grid">

              <div className="ad-attr-field ad-attr-full-width">
                <label htmlFor="attributeUnit">
                  Measurement Unit
                </label>

                <input
                  id="attributeUnit"
                  type="text"
                  placeholder="e.g. kg, cm, litre"
                  value={form.attributeUnit}
                  maxLength={30}
                  disabled={isCreatingAttribute}
                  onChange={(event) =>
                    handleFieldChange(
                      "attributeUnit",
                      event.target.value
                    )
                  }
                />
              </div>

              <div className="ad-attr-field">
                <label htmlFor="attributeMin">
                  Minimum Value
                </label>

                <input
                  id="attributeMin"
                  type="number"
                  step="any"
                  placeholder="Optional"
                  value={form.attributeMin}
                  disabled={isCreatingAttribute}
                  onChange={(event) =>
                    handleFieldChange(
                      "attributeMin",
                      event.target.value
                    )
                  }
                />
              </div>

              <div className="ad-attr-field">
                <label htmlFor="attributeMax">
                  Maximum Value
                </label>

                <input
                  id="attributeMax"
                  type="number"
                  step="any"
                  placeholder="Optional"
                  value={form.attributeMax}
                  disabled={isCreatingAttribute}
                  onChange={(event) =>
                    handleFieldChange(
                      "attributeMax",
                      event.target.value
                    )
                  }
                />
              </div>
            </div>
          </section>
        )}

        {/* ======================================
            ATTRIBUTE CONFIGURATION
        ====================================== */}

        <section className="ad-attr-form-section">
          <div className="ad-attr-section-heading">
            <div>
              <h2>Attribute Configuration</h2>

              <p>
                Control filtering, variant generation
                and attribute availability.
              </p>
            </div>
          </div>

          <div className="ad-attr-checkbox-group">

            {/* FILTERABLE */}

            <label className="ad-attr-checkbox-card">
              <input
                type="checkbox"
                checked={form.isFilterable}
                disabled={isCreatingAttribute}
                onChange={(event) =>
                  handleFieldChange(
                    "isFilterable",
                    event.target.checked
                  )
                }
              />

              <div>
                <strong>Enable Product Filtering</strong>

                <small>
                  Allow customers to filter products
                  using this attribute when enabled
                  for the relevant category.
                </small>
              </div>
            </label>

            {/* VARIANT ATTRIBUTE */}

            <label className="ad-attr-checkbox-card">
              <input
                type="checkbox"
                checked={form.isVariantAttribute}
                disabled={
                  isCreatingAttribute ||
                  !supportsVariants
                }
                onChange={(event) =>
                  handleFieldChange(
                    "isVariantAttribute",
                    event.target.checked
                  )
                }
              />

              <div>
                <strong>Enable Variant Generation</strong>

                <small>
                  {supportsVariants
                    ? "Allow this attribute to define product variants when enabled for a category."
                    : "This attribute type cannot be used for product variants."}
                </small>
              </div>
            </label>

            {/* ATTRIBUTE STATUS */}

            <div className="ad-attr-field">
              <label htmlFor="attributeStatus">
                Attribute Status
              </label>

              <select
                id="attributeStatus"
                value={form.attributeStatus}
                disabled={isCreatingAttribute}
                onChange={(event) =>
                  handleFieldChange(
                    "attributeStatus",
                    event.target.value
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
            </div>
          </div>
        </section>

        {/* ======================================
            ERROR MESSAGES
        ====================================== */}

        {(localError || createAttributeError) && (
          <div
            className="ad-attr-alert is-error"
            role="alert"
          >
            <AlertCircle size={20} />

            <div>
              <strong>
                {localError || createAttributeError}
              </strong>

              {!localError &&
                createAttributeValidationErrors.length > 0 && (
                  <ul>
                    {createAttributeValidationErrors.map(
                      (error, index) => (
                        <li key={index}>
                          {error}
                        </li>
                      )
                    )}
                  </ul>
                )}
            </div>
          </div>
        )}

        {/* ======================================
            FORM ACTIONS
        ====================================== */}

        <div className="ad-attr-form-actions">

          <button
            type="button"
            className="ad-attr-secondary"
            disabled={isCreatingAttribute}
            onClick={() =>
              navigate("/admin/attributes")
            }
          >
            Cancel
          </button>

          <button
            type="button"
            className="ad-attr-secondary"
            disabled={isCreatingAttribute}
            onClick={handleReset}
          >
            <RefreshCw size={17} />
            Reset
          </button>

          <button
            type="submit"
            className="ad-attr-primary"
            disabled={isCreatingAttribute}
          >
            {isCreatingAttribute ? (
              <>
                <RefreshCw
                  size={17}
                  className="ad-attr-spin"
                />

                Creating Attribute...
              </>
            ) : (
              <>
                <Save size={17} />
                Create Attribute
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}