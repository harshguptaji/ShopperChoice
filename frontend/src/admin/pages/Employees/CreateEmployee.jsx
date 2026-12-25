// frontend/src/admin/pages/Employees/CreateEmployee.jsx
import { useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, UserPlus } from "lucide-react";
import { useAdmin } from "../../components/AdminAuth";
import {
  createEmployee,
  selectEmployeeState,
  clearEmployeeFeedback,
} from "../../../features/admin/employees/employeeSlice";

const roles = [
  ["SubAdmin", "Sub Admin"],
  ["Financial", "Financial"],
  ["OrderManager", "Order Manager"],
  ["ProductManager", "Product Manager"],
  ["UserManager", "User Manager"],
  ["DistributorManager", "Distributor Manager"],
  ["SupportManager", "Support Manager"],
];

function readEmployee(form) {
  const userName = form.get("userName").trim();
  const userEmail = form.get("userEmail").trim().toLowerCase();
  const userMobile = form.get("userMobile").trim();
  const userPassword = form.get("userPassword");
  const confirmPassword = form.get("confirmPassword");
  const userRole = form.getAll("userRole");

  if (userName.length < 2 || userName.length > 30)
    throw new Error("Enter a name between 2 and 30 characters.");
  if (userEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail))
    throw new Error("Enter a valid email address.");
  if (!/^\+?[\d ()-]+$/.test(userMobile) || !/\d/.test(userMobile))
    throw new Error(
      "Enter a mobile number. Include the country code outside India.",
    );
  if (!userPassword.trim() || userPassword.length < 8)
    throw new Error("Enter a password of at least 8 characters.");
  if (new TextEncoder().encode(userPassword).length > 72)
    throw new Error("Password exceeds 72 bytes. Use a shorter password.");
  if (userPassword !== confirmPassword)
    throw new Error("The passwords do not match.");
  if (
    !userRole.length ||
    new Set(userRole).size !== userRole.length ||
    !userRole.every((value) => roles.some(([key]) => key === value))
  )
    throw new Error("Select at least one valid employee role.");

  return {
    userName,
    userEmail,
    userMobile,
    userPassword,
    confirmPassword,
    userRole,
  };
}

function PasswordField({ name, label }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="ec-field">
      <label htmlFor={name}>{label}</label>
      <div className="ec-password">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          minLength={8}
          required
          aria-describedby="ec-hint"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}>
          <Icon size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default function CreateEmployee() {
  const { admin } = useAdmin();
  const dispatch = useDispatch();
  const { pendingAction } = useSelector(selectEmployeeState);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);
  const [saving, setSaving] = useState(false);
  const locked = useRef(false);
  const feedback = useRef(null);
  const busy = saving || Boolean(pendingAction);

  useEffect(() => {
    if (error || created) feedback.current?.focus();
  }, [error, created]);

  if (!admin?.userRole?.includes("Admin")) {
    return <Navigate to="/admin/employees" replace />;
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || locked.current) return;
    const form = event.currentTarget;
    locked.current = true;
    setError("");
    try {
      const values = readEmployee(new FormData(form));
      setSaving(true);
      const result = await dispatch(createEmployee(values)).unwrap();
      form.reset();
      setCreated(result.data);
      dispatch(clearEmployeeFeedback());
    } catch (reason) {
      setError(
        typeof reason === "string"
          ? reason
          : reason?.message || "Unable to create employee.",
      );
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }

  return (
    <section className="ec-page">
      <style>{styles}</style>
      <div className="ad-heading">
        <div>
          <h1>Add Employee</h1>
          <p className="ad-muted">
            Create a staff account and select its dashboard permissions.
          </p>
        </div>
        {!saving && (
          <Link className="ad-button" to="/admin/employees">
            <ArrowLeft size={16} aria-hidden="true" /> All employees
          </Link>
        )}
      </div>

      {created ? (
        <div className="ad-card" ref={feedback} tabIndex={-1} role="status">
          <h2>
            <CheckCircle2 color="#16804c" size={20} aria-hidden="true" />{" "}
            Employee created
          </h2>
          <p>{created.userName} can now sign in to the admin dashboard.</p>
          <div className="ec-actions">
            <button type="button" onClick={() => setCreated(null)}>
              Add another employee
            </button>
            <Link
              className="ad-button ad-primary"
              to={`/admin/employees/${created._id}`}>
              View employee
            </Link>
          </div>
        </div>
      ) : (
        <form
          method="post"
          onSubmit={submit}
          aria-busy={saving}
          onChange={() => error && setError("")}>
          <fieldset
            className="ad-card"
            disabled={busy}
            aria-labelledby="ec-account">
            <h2 id="ec-account">Account details</h2>
            <p className="ad-muted">
              Use an email and mobile number that are not already registered.
            </p>
            <div className="ec-grid">
              <label className="ec-field">
                Full name
                <input
                  name="userName"
                  autoComplete="off"
                  minLength={2}
                  maxLength={30}
                  required
                />
              </label>
              <label className="ec-field">
                Mobile number
                <input
                  type="tel"
                  name="userMobile"
                  autoComplete="off"
                  maxLength={30}
                  placeholder="Mobile number with country code"
                  required
                />
              </label>
              <label className="ec-field ec-wide">
                Email address
                <input
                  type="email"
                  name="userEmail"
                  autoComplete="off"
                  maxLength={254}
                  required
                />
              </label>
              <PasswordField name="userPassword" label="Password" />
              <PasswordField name="confirmPassword" label="Confirm password" />
            </div>
            <small id="ec-hint" className="ad-muted">
              Use at least 8 characters and no more than 72 bytes.
            </small>
          </fieldset>

          <fieldset
            className="ad-card"
            disabled={busy}
            aria-labelledby="ec-roles">
            <h2 id="ec-roles">Employee roles</h2>
            <p className="ad-muted">
              Select one or more roles. Each grants access to its dashboard
              features.
            </p>
            <div className="ec-roles">
              {roles.map(([value, label]) => (
                <label key={value}>
                  <input type="checkbox" name="userRole" value={value} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          {error && (
            <p ref={feedback} tabIndex={-1} role="alert" className="ad-error">
              {error}
            </p>
          )}
          <div className="ec-actions">
            {!saving && (
              <Link className="ad-button" to="/admin/employees">
                Cancel
              </Link>
            )}
            <button className="ad-primary" type="submit" disabled={busy}>
              <UserPlus size={17} aria-hidden="true" />
              {saving ? "Creating…" : "Create Employee"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

// Scoped here so the page can be installed without a separate stylesheet.
const styles = `
  .ad-root .ec-page { max-width: 980px; margin: 0 auto; overflow-wrap: anywhere; }
  .ec-page h2 { display: flex; align-items: center; gap: 8px; font-size: 18px; margin: 0; }
  .ec-page fieldset.ad-card { min-width: 0; margin-inline: 0; }
  .ec-grid, .ec-roles { display: grid; gap: 16px; grid-template-columns: repeat(2,minmax(0,1fr)); }
  .ec-field { display: grid; gap: 7px; min-width: 0; font-size: 14px; font-weight: 600; }
  .ec-wide { grid-column: 1 / -1; }
  .ad-root .ec-page .ec-field input { width: 100%; min-width: 0; min-height: 44px; box-sizing: border-box; }
  .ec-password { position: relative; }
  .ad-root .ec-page .ec-password input { padding-right: 48px; }
  .ad-root .ec-page .ec-password button {
    position: absolute; right: 1px; top: 50%; transform: translateY(-50%);
    min-height: 40px; width: 42px; padding: 0; border: 0; background: transparent; color: #475569;
  }
  .ec-page #ec-hint { display: block; margin-top: 10px; }
  .ec-page .ec-roles { gap: 10px; grid-template-columns: repeat(auto-fit,minmax(min(210px,100%),1fr)); }
  .ec-page .ec-roles label {
    display: flex; gap: 10px; align-items: center; cursor: pointer; padding: 12px;
    border: 1px solid #d9dfe8; border-radius: 8px; font-size: 14px; font-weight: 600;
  }
  .ad-root .ec-page .ec-roles input {
    margin: 0; padding: 0; flex: none; width: 18px; height: 18px; min-height: 0; accent-color: #1557d5;
  }
  .ec-roles label:has(input:checked) { background: #eef5ff; color: #164398; border-color: #6596eb; }
  .ec-page .ec-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: flex-end; }
  .ec-page :focus-visible { outline: 2px solid #1557d5; outline-offset: 2px; }
  @media (max-width: 620px) {
    .ec-page .ec-grid { grid-template-columns: minmax(0,1fr); }
    .ad-root .ec-page .ec-field input { font-size: 16px; }
    .ec-page .ec-actions > * { flex: 1 1 auto; }
  }
`;
