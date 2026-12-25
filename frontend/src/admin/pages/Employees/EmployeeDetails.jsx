// frontend/src/admin/pages/Employees/EmployeeDetails.jsx
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowLeft,
  RefreshCw,
  Pencil,
  X,
  CheckCircle2,
  UserRound,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  selectEmployeeState,
  getEmployeeById,
  editEmployee,
  updateEmployeeRoles,
  deleteEmployee,
  clearEmployeeDetails,
  clearEmployeeFeedback,
} from "../../../features/admin/employees/employeeSlice";

const ASSIGNABLE = [
  "SubAdmin",
  "Financial",
  "OrderManager",
  "ProductManager",
  "UserManager",
  "DistributorManager",
  "SupportManager",
];

function permissions(admin, employee) {
  const actor = rolesOf(admin);
  const target = rolesOf(employee);
  const actorId = admin?.id || admin?._id;
  const canView = actor.includes("Admin") || actor.includes("SubAdmin");
  const canEdit = Boolean(
    canView &&
    actorId &&
    employee?._id &&
    String(actorId) !== String(employee._id) &&
    !target.includes("Admin") &&
    !target.includes("Distributor") &&
    target.some((role) => ASSIGNABLE.includes(role)),
  );
  return { canView, canEdit, canManage: canEdit && actor.includes("Admin") };
}

const STATUSES = ["Active", "Inactive", "Suspended"];
const rolesOf = (user) => (Array.isArray(user?.userRole) ? user.userRole : []);
const formatDate = (value) =>
  value && !Number.isNaN(new Date(value).getTime())
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";
function Field({ label, children }) {
  return (
    <div className="ad-ud-field">
      <span className="ad-ud-label">{label}</span>
      <div className="ad-ud-value">{children}</div>
    </div>
  );
}
function Status({ value }) {
  return (
    <span className={`ad-ud-status ${(value || "").toLowerCase()}`}>
      {value || "Unknown"}
    </span>
  );
}
function Verified({ value }) {
  return (
    <span className={`ad-ud-verification ${value ? "verified" : "unverified"}`}>
      {value ? "Verified" : "Not Verified"}
    </span>
  );
}
function EditForm({ user, onClose }) {
  const dispatch = useDispatch();
  const isUpdatingUser = Boolean(
    useSelector(selectEmployeeState).pendingAction,
  );
  const [name, setName] = useState(user.userName || "");
  const [status, setStatus] = useState(user.userStatus || "Active");
  const [error, setError] = useState("");
  const changed = name.trim() !== user.userName || status !== user.userStatus;
  async function save(e) {
    e.preventDefault();
    if (isUpdatingUser || !changed) return;
    if (
      name.trim().length < 2 ||
      name.trim().length > 30 ||
      !STATUSES.includes(status)
    ) {
      setError("Enter a valid name and status.");
      return;
    }
    const userData = {};
    if (name.trim() !== user.userName) userData.userName = name.trim();
    if (status !== user.userStatus) userData.userStatus = status;
    setError("");
    try {
      await dispatch(
        editEmployee({ employeeId: user._id, changes: userData }),
      ).unwrap();
      onClose();
    } catch (err) {
      setError(
        typeof err === "string"
          ? err
          : err?.message || "Unable to update employee",
      );
    }
  }
  return (
    <section className="ad-ud-card" style={{ border: "1px solid #ff6500" }}>
      <div className="ad-ud-card-heading">
        <Pencil size={20} />
        <h2>Edit Information</h2>
      </div>
      <form onSubmit={save} style={{ display: "grid", gap: 16 }}>
        <label style={{ display: "grid", gap: 6 }}>
          Full Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            minLength={2}
            maxLength={30}
            required
            disabled={isUpdatingUser}
            style={{
              padding: 12,
              border: "1px solid #e5e5e5",
              borderRadius: 6,
            }}
          />
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          Account Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            disabled={isUpdatingUser}
            style={{
              padding: 12,
              border: "1px solid #e5e5e5",
              borderRadius: 6,
            }}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {status !== user.userStatus && (
          <p>
            Changing account status will invalidate the user's existing
            sessions.
          </p>
        )}
        {error && (
          <p role="alert" style={{ color: "#dc2626" }}>
            {error}
          </p>
        )}
        <div className="ad-ud-actions">
          <button
            type="button"
            className="ad-ud-secondary"
            onClick={onClose}
            disabled={isUpdatingUser}>
            Cancel
          </button>
          <button
            type="submit"
            className="ad-ud-primary"
            disabled={isUpdatingUser || !changed}>
            {isUpdatingUser ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </section>
  );
}

function RoleForm({ employee, onClose }) {
  const dispatch = useDispatch();
  const { pendingAction } = useSelector(selectEmployeeState);
  const original = rolesOf(employee).filter((role) =>
    ASSIGNABLE.includes(role),
  );
  const [selected, setSelected] = useState(original);
  const [error, setError] = useState("");
  const changed =
    selected.length !== original.length ||
    selected.some((role) => !original.includes(role));
  const disabled = Boolean(pendingAction);

  async function save(event) {
    event.preventDefault();
    if (!selected.length || disabled || !changed) return;
    setError("");
    try {
      await dispatch(
        updateEmployeeRoles({
          employeeId: employee._id,
          userRole: selected,
        }),
      ).unwrap();
      onClose();
    } catch (reason) {
      setError(typeof reason === "string" ? reason : "Unable to update roles.");
    }
  }

  return (
    <form onSubmit={save}>
      <fieldset
        disabled={disabled}
        style={{ border: 0, padding: 0, minWidth: 0 }}>
        <legend>Select at least one employee role</legend>
        <div
          style={{
            display: "grid",
            gap: 10,
            marginBlock: 14,
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,200px),1fr))",
          }}>
          {ASSIGNABLE.map((role) => (
            <label
              key={role}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: 10,
                borderRadius: 8,
                border: "1px solid #dce2ea",
                cursor: "pointer",
              }}>
              <input
                type="checkbox"
                value={role}
                checked={selected.includes(role)}
                style={{
                  width: 18,
                  height: 18,
                  minHeight: 0,
                  margin: 0,
                  accentColor: "#1557d5",
                }}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setSelected((prev) =>
                    checked ? [...prev, role] : prev.filter((r) => r !== role),
                  );
                  setError("");
                }}
              />
              {role.replace(/([a-z])([A-Z])/g, "$1 $2")}
            </label>
          ))}
        </div>
      </fieldset>
      {rolesOf(employee).includes("User") && (
        <p>
          Saving an updated role selection will also remove the legacy User
          role.
        </p>
      )}
      <p className="ad-muted">
        Changing roles signs this employee out of existing sessions.
      </p>
      {error && (
        <p className="ad-error" role="alert">
          {error}
        </p>
      )}
      <div className="ad-ud-actions">
        <button type="button" disabled={disabled} onClick={onClose}>
          Cancel
        </button>
        <button
          type="submit"
          className="ad-ud-primary"
          disabled={disabled || !changed || !selected.length}>
          {disabled ? "Saving…" : "Save roles"}
        </button>
      </div>
    </form>
  );
}

function EmployeeProfile({ employee, admin, refresh, onDeleted }) {
  const dispatch = useDispatch();
  const { pendingAction, message } = useSelector(selectEmployeeState);
  const [editing, setEditing] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const { canEdit, canManage } = permissions(admin, employee);
  const busy = Boolean(pendingAction);
  const disabled = busy || Boolean(editing);
  const close = () => setEditing("");
  function open(section) {
    dispatch(clearEmployeeFeedback());
    setDeleteError("");
    setEditing(section);
  }

  async function remove() {
    if (!canManage || disabled) return;
    if (
      !window.confirm(
        `Permanently delete ${employee.userName} (${employee.userEmail})? This cannot be undone.`,
      )
    )
      return;
    setDeleteError("");
    try {
      await dispatch(deleteEmployee(employee._id)).unwrap();
      onDeleted();
    } catch (reason) {
      setDeleteError(
        typeof reason === "string" ? reason : "Unable to delete employee.",
      );
    }
  }

  return (
    <>
      <div className="ad-ud-header">
        <div>
          <h1>Employee Details</h1>
          <p>Staff profile and dashboard access</p>
        </div>
        <button className="ad-ud-primary" onClick={refresh} disabled={disabled}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>
      {message && (
        <div className="ad-ud-success" role="status">
          <CheckCircle2 size={18} /> {message}
          <button
            aria-label="Dismiss message"
            onClick={() => dispatch(clearEmployeeFeedback())}>
            <X size={18} />
          </button>
        </div>
      )}
      <section className="ad-ud-card ad-ud-profile">
        <div className="ad-ud-avatar" aria-hidden="true">
          {employee.userName
            ?.trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((word) => word[0])
            .join("")
            .toUpperCase() || "E"}
        </div>
        <div className="ad-ud-profile-info">
          <h2>{employee.userName}</h2>
          <p>{employee.userEmail}</p>
          <div className="ad-ud-badges">
            <Status value={employee.userStatus} />
          </div>
        </div>
        <div className="ad-ud-profile-date">
          Joined <strong>{formatDate(employee.createdAt)}</strong>
        </div>
      </section>
      <section className="ad-ud-card">
        <div className="ad-ud-card-heading">
          <UserRound size={20} />
          <h2>Account information</h2>
          {canEdit && (
            <button
              className="ad-ud-primary"
              disabled={disabled}
              onClick={() => open("profile")}>
              <Pencil size={15} /> Edit name and status
            </button>
          )}
        </div>
        <div className="ad-ud-grid">
          <Field label="Email address">
            {employee.userEmail} <Verified value={employee.userEmailVerified} />
          </Field>
          <Field label="Mobile number">
            {employee.userMobile}{" "}
            <Verified value={employee.userMobileVerified} />
          </Field>
          <Field label="Employee ID">{employee._id}</Field>
          <Field label="Last updated">{formatDate(employee.updatedAt)}</Field>
        </div>
      </section>
      {canEdit && editing === "profile" && (
        <EditForm user={employee} onClose={close} />
      )}
      <section className="ad-ud-card">
        <div className="ad-ud-card-heading">
          <ShieldCheck size={20} />
          <h2>Employee roles</h2>
          {canManage && (
            <button
              className="ad-ud-primary"
              disabled={disabled}
              onClick={() => open("roles")}>
              <Pencil size={15} /> Edit roles
            </button>
          )}
        </div>
        {canManage && editing === "roles" ? (
          <RoleForm employee={employee} onClose={close} />
        ) : (
          <div className="ad-ud-badges">
            {rolesOf(employee)
              .filter((role) => role !== "User")
              .map((role) => (
                <span key={role} className="ad-ud-role">
                  {role}
                </span>
              ))}
          </div>
        )}
      </section>
      {canManage && (
        <section className="ad-ud-card">
          <h2>Delete employee</h2>
          <p>This permanently removes the account and revokes access.</p>
          {deleteError && (
            <p role="alert" className="ad-error">
              {deleteError}
            </p>
          )}
          <button
            disabled={disabled}
            onClick={remove}
            style={{ color: "#b42318", borderColor: "#f2b7b1" }}>
            <Trash2 size={16} />{" "}
            {pendingAction === "delete" ? "Deleting…" : "Delete permanently"}
          </button>
        </section>
      )}
    </>
  );
}

export default function EmployeeDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const activeId = useRef(null);
  const dispatch = useDispatch();
  const admin = useSelector((state) => state.adminAuth.admin);
  const { selectedEmployee, detailsError, isDetailsLoading, selectedId } =
    useSelector(selectEmployeeState);
  const { canView } = permissions(admin, null);
  const [retry, setRetry] = useState(0);
  const employeeId = id?.toLowerCase();
  useEffect(() => {
    if (!canView || !employeeId) return;
    activeId.current = employeeId;
    dispatch(clearEmployeeFeedback());
    const request = dispatch(getEmployeeById(employeeId));
    return () => {
      activeId.current = null;
      request.abort();
      dispatch(clearEmployeeDetails());
    };
  }, [dispatch, employeeId, canView, retry]);
  function onDeleted() {
    if (activeId.current === employeeId)
      navigate("/admin/employees", { replace: true });
  }
  const refresh = () => setRetry((value) => value + 1);
  const ready = selectedEmployee?._id === employeeId && !isDetailsLoading;
  return (
    <div className="ad-ud-page">
      <Link className="ad-ud-back" to="/admin/employees">
        <ArrowLeft size={18} /> Back to All Employees
      </Link>
      {!canView || !employeeId ? (
        <p role="alert">Employee details are unavailable.</p>
      ) : selectedId === employeeId && detailsError ? (
        <div className="ad-ud-state">
          <p className="ad-error" role="alert">
            {detailsError}
          </p>
          <button onClick={refresh}>Try again</button>
        </div>
      ) : ready ? (
        <EmployeeProfile
          key={employeeId}
          employee={selectedEmployee}
          admin={admin}
          refresh={refresh}
          onDeleted={onDeleted}
        />
      ) : (
        <div className="ad-ud-state" role="status">
          <RefreshCw className="ad-ud-spin" size={30} /> Loading employee
          details…
        </div>
      )}
    </div>
  );
}
