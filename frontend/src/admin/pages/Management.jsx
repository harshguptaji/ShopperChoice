import { useState } from "react";
import { Link, useParams } from "react-router";
import { adminService, roles, uid } from "../services/adminService";
import { useAdmin } from "../components/AdminAuth";
import {
  Table,
  Badge,
  Heading,
  Modal,
  useRecords,
  money,
} from "../components/Common";

const config = {
  users: ["User", "userName", "userStatus"],
  products: ["Product", "productName", "productStatus"],
  categories: ["Category", "categoryName", "categoryStatus"],
  attributes: ["Attribute", "attributeName", "attributeStatus"],
  brands: ["Brand", "brandName", "brandStatus"],
};

const slug = (s) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const statuses = (m) =>
  m === "users"
    ? ["Active", "Inactive", "Suspended"]
    : m === "products"
      ? ["Draft", "Active", "Inactive", "Archived"]
      : ["Active", "Inactive"];

export function Management({ module }) {
  const { data, loading, error, reload } = useRecords(module),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("All"),
    [create, setCreate] = useState(false),
    [role, setRole] = useState("All"),
    [page, setPage] = useState(1);
  const [title, name, status] = config[module];
  const filtered = data.filter(
    (x) =>
      JSON.stringify(x).toLowerCase().includes(search.toLowerCase()) &&
      (filter === "All" || x[status] === filter) &&
      (module !== "users" || role === "All" || x.userRole.includes(role)),
  );
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / 10)));
  return (
    <>
      <Heading
        title={title + " Management"}
        description="Search and manage records.">
        {module === "products" ? (
          <Link className="ad-button ad-primary" to="/admin/products/create">
            + Add product
          </Link>
        ) : (
          module !== "users" && (
            <button className="ad-primary" onClick={() => setCreate(true)}>
              + Add {title.toLowerCase()}
            </button>
          )
        )}
      </Heading>
      <div className="ad-card ad-toolbar">
        <input
          aria-label="Search"
          placeholder="Search records…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          aria-label="Status"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(1);
          }}>
          {["All", ...statuses(module)].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {module === "users" && (
          <select
            aria-label="Role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}>
            {["All", "User", "Distributor", ...roles].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        )}
      </div>
      {loading ? (
        "Loading…"
      ) : error ? (
        <p role="alert">{error}</p>
      ) : (
        <Table
          headers={[title, "Details", "Status", "Actions"]}
          rows={filtered.slice((current - 1) * 10, current * 10).map((x) => [
            <strong>{x[name]}</strong>,
            module === "users"
              ? x.userEmail
              : module === "products"
                ? x.productCode
                : module === "attributes"
                  ? x.attributeType
                  : x[module === "brands" ? "brandSlug" : "categorySlug"],
            <Badge value={x[status]} />,
            <Link className="ad-button" to={"/admin/" + module + "/" + x._id}>
              Manage
            </Link>,
          ])}
        />
      )}
      <div className="ad-card ad-tabs">
        <button disabled={current === 1} onClick={() => setPage(current - 1)}>
          Previous
        </button>
        <span>
          Page {current} of {Math.max(1, Math.ceil(filtered.length / 10))} ·{" "}
          {filtered.length} records
        </span>
        <button
          disabled={current * 10 >= filtered.length}
          onClick={() => setPage(current + 1)}>
          Next
        </button>
      </div>
      {create && (
        <Editor
          module={module}
          onClose={() => setCreate(false)}
          onSaved={() => {
            setCreate(false);
            reload();
          }}
        />
      )}
    </>
  );
}

export function RecordDetail({ module }) {
  const { id } = useParams(),
    { data, loading, reload } = useRecords(module),
    { admin } = useAdmin(),
    [edit, setEdit] = useState(false),
    [action, setAction] = useState("");
  const x = data.find((r) => r._id === id),
    [title, name, status] = config[module];
  if (loading) return "Loading…";
  if (!x) return <Link to={"/admin/" + module}>Record not found. Go back</Link>;
  const locked =
    module === "users" &&
    (x._id === admin._id ||
      x.userRole.includes("Admin") ||
      (!admin.userRole.includes("Admin") &&
        x.userRole.some((r) => roles.includes(r))));
  return (
    <>
      <Heading title={x[name]} description={title + " details"}>
        <Link className="ad-button" to={"/admin/" + module}>
          Back to list
        </Link>
      </Heading>
      <section className="ad-card">
        <div className="ad-heading">
          <h2>Information</h2>
          {!locked &&
            (module === "products" ? (
              <Link
                className="ad-button ad-primary"
                to={"/admin/products/" + id + "/edit"}>
                Edit product
              </Link>
            ) : (
              <button onClick={() => setEdit(true)}>Edit</button>
            ))}
        </div>
        <Badge value={x[status]} />
        {Object.entries(x)
          .filter(
            ([k, v]) =>
              !["_id", name, status].includes(k) && typeof v !== "object",
          )
          .map(([k, v]) => (
            <div className="ad-line" key={k}>
              <span>{k.replace(/([A-Z])/g, " $1")}</span>
              <strong>{String(v)}</strong>
            </div>
          ))}
      </section>
      {module === "users" && (
        <section className="ad-card">
          <h2>Roles and verification</h2>
          <p>{x.userRole.join(", ")}</p>
          {!locked &&
            admin.userRole.some((r) => ["Admin", "SubAdmin"].includes(r)) && (
              <button onClick={() => setAction("roles")}>Manage roles</button>
            )}{" "}
          {!locked && (
            <>
              <button onClick={() => setAction("Email")}>Change email</button>{" "}
              <button onClick={() => setAction("Mobile")}>Change mobile</button>
            </>
          )}
        </section>
      )}
      {module === "products" && (
        <section className="ad-card">
          <h2>Variants</h2>
          <Table
            headers={[
              "SKU",
              "Attributes",
              "MRP",
              "Selling price",
              "Available",
              "Actions",
            ]}
            rows={x.variants.map((v) => [
              v.variantSKU,
              v.variantAttributes.map((a) => a.value).join(" / ") || "Default",
              money(v.variantMRP),
              money(v.variantSellingPrice),
              v.variantStock - v.variantReservedStock,
              <button onClick={() => setAction(v._id)}>Edit variant</button>,
            ])}
          />
          <Link className="ad-button" to={"/admin/products/" + id + "/edit"}>
            Manage variants, images and inventory
          </Link>
        </section>
      )}
      {module === "attributes" && (
        <section className="ad-card">
          <h2>Options</h2>
          <Table
            headers={["Label", "Value", "Status"]}
            rows={x.attributeOptions.map((o) => [
              o.label,
              o.value,
              <Badge value={o.isActive ? "Active" : "Inactive"} />,
            ])}
          />
          {["Select", "MultiSelect", "Color"].includes(x.attributeType) && (
            <button onClick={() => setAction("option")}>Add option</button>
          )}
        </section>
      )}
      {module === "categories" && (
        <section className="ad-card">
          <h2>Attribute mappings</h2>
          <Table
            headers={["Attribute ID", "Required", "Variant", "Options"]}
            rows={x.categoryAttributes.map((a) => [
              a.attributeId,
              String(a.isRequired),
              String(a.isVariantAttribute),
              a.allowedOptions.join(", ") || "All active options",
            ])}
          />
          <button onClick={() => setAction("mapping")}>Assign attribute</button>
        </section>
      )}
      {edit && (
        <Editor
          module={module}
          record={x}
          onClose={() => setEdit(false)}
          onSaved={() => {
            setEdit(false);
            reload();
          }}
        />
      )}
      {action && (
        <Action
          module={module}
          record={x}
          action={action}
          onClose={() => setAction("")}
          onSaved={() => {
            setAction("");
            reload();
          }}
        />
      )}
    </>
  );
}

function Editor({ module, record, onClose, onSaved }) {
  const [title, name, status] = config[module],
    { data: categories } = useRecords("categories"),
    { data: brands } = useRecords("brands"),
    [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.target),
      n = String(f.get("name")).trim();
    try {
      if (n.length < 2) throw Error("Name is too short");
      let patch = { [name]: n };
      if (module !== "products") patch[status] = f.get("status");
      if (module === "products") {
        patch.productGST = Number(f.get("gst"));
        if (patch.productGST < 0 || patch.productGST > 100)
          throw Error("Invalid GST");
        if (!record) {
          const mrp = Math.round(Number(f.get("mrp")) * 100),
            price = Math.round(Number(f.get("price")) * 100),
            stock = Number(f.get("stock"));
          if (
            price <= 0 ||
            price > mrp ||
            !Number.isSafeInteger(stock) ||
            stock < 0
          )
            throw Error("Invalid price or stock");
          const cat = categories.find((c) => c._id === f.get("category"));
          if (!cat || cat.categoryAttributes.some((a) => a.isRequired))
            throw Error(
              "Choose a category without required attributes for quick creation",
            );
          const code = "PRD-" + uid().slice(0, 8).toUpperCase();
          Object.assign(patch, {
            productCode: code,
            productSlug: slug(n),
            productCategory: cat._id,
            productBrand: f.get("brand") || null,
            productType: "Simple",
            productStatus: "Draft",
            productImages: [],
            productAttributes: [],
            productVariantAttributes: [],
            variants: [
              {
                _id: uid(),
                variantSKU: code + "-001",
                variantMRP: mrp,
                variantSellingPrice: price,
                variantStock: stock,
                variantReservedStock: 0,
                variantStatus: "Draft",
                variantAttributes: [],
                isDefaultVariant: true,
                variantLowStockThreshold: 5,
              },
            ],
          });
        }
      }
      if (module === "categories" && !record)
        Object.assign(patch, {
          categorySlug: slug(n),
          parentCategory: f.get("parent") || null,
          categoryAttributes: [],
        });
      if (module === "brands") {
        patch.brandFeatured = f.has("featured");
        if (!record) patch.brandSlug = slug(n);
      }
      if (module === "attributes" && !record) {
        const type = f.get("type"),
          opts = String(f.get("options"))
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        if (["Select", "MultiSelect", "Color"].includes(type) && !opts.length)
          throw Error("Options required");
        Object.assign(patch, {
          attributeCode: f.get("code"),
          attributeType: type,
          isFilterable: true,
          isVariantAttribute: f.has("variant"),
          attributeOptions: ["Select", "MultiSelect", "Color"].includes(type)
            ? opts.map((s) => ({
                label: s,
                value: s.toLowerCase(),
                isActive: true,
                ...(type === "Color" ? { colorCode: "#808080" } : {}),
              }))
            : [],
        });
      }
      await adminService.save(module, record?._id, patch);
      onSaved();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <Modal title={(record ? "Edit " : "Add ") + title} onClose={onClose}>
      <form onSubmit={submit}>
        <label>
          Name
          <input name="name" required defaultValue={record?.[name]} />
        </label>
        {module !== "products" && (
          <label>
            Status
            <select name="status" defaultValue={record?.[status] || "Active"}>
              {statuses(module).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        )}
        {module === "products" && (
          <>
            <label>
              GST (%)
              <input
                name="gst"
                type="number"
                min="0"
                max="100"
                step="any"
                defaultValue={record?.productGST || 0}
              />
            </label>
            {!record && (
              <>
                <label>
                  Category
                  <select name="category" required>
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.categoryName}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Brand
                  <select name="brand">
                    <option value="">No brand</option>
                    {brands.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.brandName}
                      </option>
                    ))}
                  </select>
                </label>
                {["mrp", "price", "stock"].map((k) => (
                  <label key={k}>
                    {k === "stock" ? "Opening stock" : k + " (₹)"}
                    <input
                      name={k}
                      type="number"
                      min="0"
                      step={k === "stock" ? 1 : 0.01}
                      required
                    />
                  </label>
                ))}
                <p className="ad-muted">Quick creation saves a simple draft.</p>
              </>
            )}
          </>
        )}
        {module === "categories" && !record && (
          <label>
            Parent
            <select name="parent">
              <option value="">Root</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.categoryName}
                </option>
              ))}
            </select>
          </label>
        )}
        {module === "brands" && (
          <label className="ad-check">
            <input
              type="checkbox"
              name="featured"
              defaultChecked={record?.brandFeatured}
            />
            Featured
          </label>
        )}
        {module === "attributes" && !record && (
          <>
            <label>
              Code
              <input name="code" required pattern="[a-z][a-z0-9_]*" />
            </label>
            <label>
              Type
              <select name="type">
                {[
                  "Select",
                  "MultiSelect",
                  "Color",
                  "Number",
                  "Boolean",
                  "Text",
                ].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Options (comma separated)
              <input name="options" />
            </label>
            <label className="ad-check">
              <input type="checkbox" name="variant" />
              Variant attribute
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="ad-error">
            {error}
          </p>
        )}
        <button className="ad-primary ad-full">Save changes</button>
      </form>
    </Modal>
  );
}

function Action({ module, record: x, action, onClose, onSaved }) {
  const { admin } = useAdmin(),
    { data: attrs } = useRecords("attributes"),
    [error, setError] = useState(""),
    [contact, setContact] = useState(""),
    [challenge, setChallenge] = useState("");
  const v = x.variants?.find((v) => v._id === action),
    isContact = ["Email", "Mobile"].includes(action);
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      let patch = {};
      if (action === "roles") {
        if (f.get("password") !== "Admin@123")
          throw Error("Incorrect demo password");
        patch.userRole = [
          "User",
          ...(x.userRole.includes("Distributor") ? ["Distributor"] : []),
          ...f.getAll("role"),
        ];
      } else if (isContact) {
        if (!challenge) {
          const next = String(f.get("contact")).trim();
          if (action === "Mobile" && !/^\+?[1-9]\d{7,14}$/.test(next))
            throw Error("Enter valid mobile with country code");
          setContact(action === "Email" ? next.toLowerCase() : next);
          setChallenge(uid());
          return;
        }
        if (f.get("otp") !== "123456" || f.get("password") !== "Admin@123")
          throw Error("Invalid demo OTP or password");
        const users = (await adminService.list("users")).data;
        if (
          users.some((u) => u._id !== x._id && u["user" + action] === contact)
        )
          throw Error("Contact already in use");
        patch["user" + action] = contact;
        patch["user" + action + "Verified"] = true;
      } else if (v) {
        const mrp = Math.round(Number(f.get("mrp")) * 100),
          price = Math.round(Number(f.get("price")) * 100);
        if (price <= 0 || price > mrp) throw Error("Invalid prices");
        patch.variants = x.variants.map((a) =>
          a._id === v._id
            ? { ...a, variantMRP: mrp, variantSellingPrice: price }
            : a,
        );
      } else if (action === "option") {
        const value = String(f.get("value")).trim().toLowerCase();
        if (x.attributeOptions.some((o) => o.value === value))
          throw Error("Duplicate option");
        patch.attributeOptions = [
          ...x.attributeOptions,
          {
            label: f.get("label"),
            value,
            isActive: true,
            colorCode: f.get("color") || null,
          },
        ];
      } else if (action === "mapping") {
        const a = attrs.find((a) => a._id === f.get("attribute"));
        if (!a || x.categoryAttributes.some((m) => m.attributeId === a._id))
          throw Error("Choose an unassigned attribute");
        patch.categoryAttributes = [
          ...x.categoryAttributes,
          {
            attributeId: a._id,
            isRequired: f.has("required"),
            isFilterable: true,
            isVariantAttribute: a.isVariantAttribute && f.has("variant"),
            allowedOptions: [],
          },
        ];
      }
      await adminService.save(module, x._id, patch);
      onSaved();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <Modal
      title={
        v
          ? "Edit variant"
          : isContact
            ? "Change " + action
            : action === "roles"
              ? "Manage roles"
              : action === "option"
                ? "Add option"
                : "Assign attribute"
      }
      onClose={onClose}>
      <form onSubmit={submit}>
        {action === "roles" &&
          roles
            .filter(
              (r) =>
                admin.userRole.includes("Admin") ||
                !["Admin", "SubAdmin"].includes(r),
            )
            .map((r) => (
              <label className="ad-check" key={r}>
                <input
                  type="checkbox"
                  name="role"
                  value={r}
                  defaultChecked={x.userRole.includes(r)}
                />
                {r}
              </label>
            ))}
        {isContact &&
          (!challenge ? (
            <label>
              New {action}
              <input
                name="contact"
                type={action === "Email" ? "email" : "tel"}
                required
              />
            </label>
          ) : (
            <>
              <p>Mock challenge: {challenge}</p>
              <label>
                OTP (demo 123456)
                <input name="otp" required />
              </label>
            </>
          ))}
        {(action === "roles" || (isContact && challenge)) && (
          <label>
            Admin password
            <input name="password" type="password" required />
          </label>
        )}
        {v && (
          <>
            <label>
              MRP (₹)
              <input
                name="mrp"
                type="number"
                step="0.01"
                defaultValue={v.variantMRP / 100}
              />
            </label>
            <label>
              Selling price (₹)
              <input
                name="price"
                type="number"
                step="0.01"
                defaultValue={v.variantSellingPrice / 100}
              />
            </label>
          </>
        )}
        {action === "option" && (
          <>
            <label>
              Label
              <input name="label" required />
            </label>
            <label>
              Value
              <input name="value" required />
            </label>
            {x.attributeType === "Color" && (
              <label>
                Color
                <input name="color" type="color" />
              </label>
            )}
          </>
        )}
        {action === "mapping" && (
          <>
            <label>
              Attribute
              <select name="attribute">
                {attrs
                  .filter(
                    (a) =>
                      !x.categoryAttributes.some(
                        (m) => m.attributeId === a._id,
                      ),
                  )
                  .map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.attributeName}
                    </option>
                  ))}
              </select>
            </label>
            <label className="ad-check">
              <input type="checkbox" name="required" />
              Required
            </label>
            <label className="ad-check">
              <input type="checkbox" name="variant" />
              Variant
            </label>
          </>
        )}
        {error && <p className="ad-error">{error}</p>}
        <button className="ad-primary ad-full">
          {isContact && !challenge ? "Send OTP" : "Save changes"}
        </button>
      </form>
    </Modal>
  );
}
