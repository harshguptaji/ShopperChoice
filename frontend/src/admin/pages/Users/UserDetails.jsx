import { useEffect, useState, useRef } from "react";
import { Link, useParams } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowLeft,
  RefreshCw,
  Pencil,
  X,
  CheckCircle2,
  AlertCircle,
  UserRound,
  ShieldCheck,
  Coins,
} from "lucide-react";
import {
  getUserById,
  editUserById,
  clearSelectedUser,
  clearUpdateUserState,
  applyContactUpdate,
  applyRoleUpdate,
} from "../../../features/admin/users/adminUserSlice";

import {
  sendEmailChangeOTPAPI,
  editEmailByAdminAPI,
  sendMobileChangeOTPAPI,
  editMobileByAdminAPI,
  editUserRoleByAdminAPI,
} from "../../../features/admin/users/adminUserAPI";

const STAFF = [
  "Admin",
  "SubAdmin",
  "Financial",
  "OrderManager",
  "ProductManager",
  "UserManager",
  "DistributorManager",
  "SupportManager",
];
const EDITORS = ["Admin", "SubAdmin", "UserManager"];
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
function canEdit(admin, user, allowed = EDITORS) {
  const adminId = admin?.id || admin?._id;
  const roles = rolesOf(admin);
  const target = rolesOf(user);
  return Boolean(
    adminId &&
    user?._id &&
    String(adminId) !== String(user._id) &&
    roles.some((r) => allowed.includes(r)) &&
    !target.includes("Admin") &&
    (roles.includes("Admin") || !target.some((r) => STAFF.includes(r))),
  );
}
function canManageRoles(admin, user) {
  const actor = rolesOf(admin);
  const target = rolesOf(user);
  const adminId = admin?.id || admin?._id;
  return Boolean(
    adminId &&
    user?._id &&
    String(adminId) !== String(user._id) &&
    (actor.includes("Admin") || actor.includes("SubAdmin")) &&
    !target.includes("Admin") &&
    (actor.includes("Admin") || !target.includes("SubAdmin")),
  );
}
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
  const { isUpdatingUser } = useSelector((s) => s.adminUsers);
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
      await dispatch(editUserById({ userId: user._id, userData })).unwrap();
      onClose();
    } catch (err) {
      setError(
        typeof err === "string" ? err : err?.message || "Unable to update user",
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
export default function UserDetails() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const admin = useSelector((s) => s.adminAuth?.admin);
  const {
    selectedUser: user,
    isUserDetailsLoading,
    userDetailsError,
    isUpdatingUser,
    updateUserMessage,
  } = useSelector((s) => s.adminUsers);
  const [editingId, setEditingId] = useState(null);
  const [roleOpen, setRoleOpen] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState([]);
  const [rolePassword, setRolePassword] = useState("");
  const [roleError, setRoleError] = useState("");
  const roleDialog = useRef(null);
  const assignableRoles = rolesOf(admin).includes("Admin")
    ? STAFF
    : STAFF.filter((r) => r !== "Admin" && r !== "SubAdmin");
  const existingStaff = rolesOf(user).filter((r) =>
    assignableRoles.includes(r),
  );
  const addedRoles = selectedRoles.filter((r) => !existingStaff.includes(r));
  const removedRoles = existingStaff.filter((r) => !selectedRoles.includes(r));
  const rolesChanged = addedRoles.length > 0 || removedRoles.length > 0;
  useEffect(() => {
    if (!roleOpen) return;
    const el = roleDialog.current;
    if (el && !el.open) el.showModal();
    return () => {
      if (el?.open) el.close();
    };
  }, [roleOpen]);
  function resetRoles() {
    setRoleOpen(false);
    setSelectedRoles([]);
    setRolePassword("");
    setRoleError("");
  }
  function openRoles() {
    if (
      lock.current ||
      isUpdatingUser ||
      editingId ||
      channel ||
      !canManageRoles(admin, user)
    )
      return;
    dispatch(clearUpdateUserState());
    setSelectedRoles(existingStaff);
    setRolePassword("");
    setRoleError("");
    setRoleOpen(true);
  }
  async function saveRoles(e) {
    e.preventDefault();
    if (
      lock.current ||
      !roleOpen ||
      !rolesChanged ||
      !canManageRoles(admin, user)
    )
      return;
    if (!rolePassword || new TextEncoder().encode(rolePassword).length > 72) {
      setRoleError("Enter your valid admin password.");
      return;
    }
    if (!selectedRoles.every((r) => assignableRoles.includes(r))) {
      setRoleError("One or more roles cannot be assigned.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setRoleError("");
    const requestGeneration = generation.current;
    try {
      const response = await editUserRoleByAdminAPI(user._id, {
        userRole: selectedRoles,
        adminPassword: rolePassword,
      });
      if (
        !response.success ||
        response.data?._id !== user._id ||
        !Array.isArray(response.data.userRole)
      )
        throw new Error(response.message || "Unable to update roles");
      if (requestGeneration !== generation.current) return;
      dispatch(
        applyRoleUpdate({ data: response.data, message: response.message }),
      );
      resetRoles();
    } catch (error) {
      if (requestGeneration === generation.current)
        setRoleError(error.message || "Unable to update roles");
    } finally {
      lock.current = false;
      setBusy(false);
      setRolePassword("");
    }
  }
  const [channel, setChannel] = useState(null);
  const [contact, setContact] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState(null);
  const [clock, setClock] = useState(Date.now());
  const [contactError, setContactError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const generation = useRef(0);
  const dialog = useRef(null);
  const resendIn = Math.max(
    0,
    Math.ceil(((challenge?.resendAt || 0) - clock) / 1000),
  );
  const expiresIn = Math.max(
    0,
    Math.ceil(((challenge?.expiresAt || 0) - clock) / 1000),
  );
  useEffect(() => {
    if (!channel) return;
    const timer = setInterval(() => setClock(Date.now()), 1000);
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    return () => {
      clearInterval(timer);
      if (el?.open) el.close();
    };
  }, [channel]);
  function resetContact() {
    generation.current += 1;
    setChannel(null);
    setContact("");
    setOtp("");
    setPassword("");
    setChallenge(null);
    setContactError("");
  }
  function openContact(value) {
    if (lock.current || isUpdatingUser || roleOpen || editingId) return;
    resetContact();
    setEditingId(null);
    dispatch(clearUpdateUserState());
    setChannel(value);
  }
  async function sendContactOTP() {
    if (lock.current || resendIn > 0) return;
    const destination =
      channel === "Email" ? contact.trim().toLowerCase() : contact.trim();
    if (
      !destination ||
      (channel === "Email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination))
    ) {
      setContactError("Enter a valid new contact.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setContactError("");
    const requestGeneration = generation.current;
    try {
      const send =
        channel === "Email" ? sendEmailChangeOTPAPI : sendMobileChangeOTPAPI;
      const response = await send(user._id, destination);
      if (!response.success || !response.data?.challengeId)
        throw new Error(response.message || "Unable to send OTP");
      if (requestGeneration !== generation.current) return;
      const now = Date.now();
      setClock(now);
      setChallenge({
        id: response.data.challengeId,
        destination,
        expiresAt: now + response.data.expiresIn * 1000,
        resendAt: now + response.data.resendAfter * 1000,
      });
      setOtp("");
      setPassword("");
    } catch (error) {
      if (requestGeneration === generation.current)
        setContactError(error.message || "Unable to send OTP");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function verifyContact(e) {
    e.preventDefault();
    if (lock.current || !challenge || Date.now() >= challenge.expiresAt) return;
    if (!/^\d{6}$/.test(otp) || !password) {
      setContactError("Enter the six-digit OTP and your own password.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setContactError("");
    const requestGeneration = generation.current;
    try {
      const verify =
        channel === "Email" ? editEmailByAdminAPI : editMobileByAdminAPI;
      const response = await verify(user._id, {
        [channel === "Email" ? "newEmail" : "newMobile"]: challenge.destination,
        otp,
        challengeId: challenge.id,
        adminPassword: password,
      });
      if (!response.success || !response.data?._id)
        throw new Error(response.message || "Unable to update contact");
      if (requestGeneration !== generation.current) return;
      dispatch(
        applyContactUpdate({ data: response.data, message: response.message }),
      );
      resetContact();
    } catch (error) {
      if (requestGeneration === generation.current)
        setContactError(error.message || "Unable to verify OTP");
    } finally {
      lock.current = false;
      setBusy(false);
      setPassword("");
    }
  }
  useEffect(() => {
    if (!id) return;
    setEditingId(null);
    resetContact();
    resetRoles();
    dispatch(clearUpdateUserState());
    const request = dispatch(getUserById(id));
    return () => {
      generation.current += 1;
      request.abort();
      dispatch(clearSelectedUser());
    };
  }, [dispatch, id]);
  function refresh() {
    if (
      id &&
      !isUpdatingUser &&
      !isUserDetailsLoading &&
      !channel &&
      !roleOpen &&
      !busy
    ) {
      setEditingId(null);
      dispatch(clearUpdateUserState());
      dispatch(getUserById(id));
    }
  }
  const back = (
    <Link to="/admin/users" className="ad-ud-back">
      <ArrowLeft size={18} /> Back to All Users
    </Link>
  );
  if (!id || userDetailsError)
    return (
      <div className="ad-ud-state">
        {back}
        <AlertCircle size={32} />
        <h3>{userDetailsError || "Invalid user ID"}</h3>
        <button
          className="ad-ud-primary"
          onClick={refresh}
          disabled={!id || isUpdatingUser}>
          Try Again
        </button>
      </div>
    );
  if (
    isUserDetailsLoading ||
    !user ||
    String(user._id).toLowerCase() !== String(id).toLowerCase()
  )
    return (
      <div className="ad-ud-state">
        {back}
        <RefreshCw className="ad-ud-spin" size={30} />
        <p>Loading user details...</p>
      </div>
    );
  const roles = rolesOf(user);
  const editable = canEdit(admin, user);
  const contactEditable = canEdit(admin, user, [...EDITORS, "SupportManager"]);
  return (
    <div className="ad-ud-page">
      {back}
      <div className="ad-ud-header">
        <div>
          <h1>User Details</h1>
          <p>View and manage user account information.</p>
        </div>
        <button
          className="ad-ud-primary"
          onClick={refresh}
          disabled={isUpdatingUser || !!channel || roleOpen || busy}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>
      {updateUserMessage && (
        <div className="ad-ud-success" role="status">
          <CheckCircle2 size={20} />
          {updateUserMessage}
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => dispatch(clearUpdateUserState())}>
            <X size={18} />
          </button>
        </div>
      )}
      <section className="ad-ud-card ad-ud-profile">
        <div className="ad-ud-avatar">
          {(user.userName || "U")
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w.charAt(0).toUpperCase())
            .join("") || "U"}
        </div>
        <div className="ad-ud-profile-info">
          <h2>{user.userName}</h2>
          <p>{user.userEmail}</p>
          <div className="ad-ud-badges">
            <Status value={user.userStatus} />
            {roles.map((r) => (
              <span className="ad-ud-role" key={r}>
                {r}
              </span>
            ))}
          </div>
        </div>
        <div className="ad-ud-profile-date">
          Member Since <strong>{formatDate(user.createdAt)}</strong>
        </div>
      </section>
      <section className="ad-ud-card">
        <div className="ad-ud-card-heading">
          <UserRound size={20} />
          <h2>Personal Information</h2>
          {editable && (
            <button
              className="ad-ud-primary"
              disabled={isUpdatingUser || !!channel || roleOpen || busy}
              onClick={() => {
                dispatch(clearUpdateUserState());
                setEditingId(user._id);
              }}>
              <Pencil size={15} /> Edit Information
            </button>
          )}
        </div>
        <div className="ad-ud-grid">
          <Field label="Full Name">{user.userName || "—"}</Field>
          <Field label="Account Status">
            <Status value={user.userStatus} />
          </Field>
          <Field label="Email Address">
            {user.userEmail || "—"}
            <Verified value={user.userEmailVerified} />
            {contactEditable && (
              <button
                type="button"
                className="ad-ud-primary"
                disabled={
                  isUpdatingUser || !!editingId || !!channel || roleOpen || busy
                }
                onClick={() => openContact("Email")}>
                <Pencil size={14} /> Change Email
              </button>
            )}
          </Field>
          <Field label="Mobile Number">
            {user.userMobile || "—"}
            <Verified value={user.userMobileVerified} />
            {contactEditable && (
              <button
                type="button"
                className="ad-ud-primary"
                disabled={
                  isUpdatingUser || !!editingId || !!channel || roleOpen || busy
                }
                onClick={() => openContact("Mobile")}>
                <Pencil size={14} /> Change Mobile
              </button>
            )}
          </Field>
        </div>
      </section>
      {channel && contactEditable && (
        <dialog
          ref={dialog}
          aria-labelledby="contact-change-title"
          onCancel={(e) => {
            e.preventDefault();
            if (!lock.current) resetContact();
          }}
          style={{
            width: "min(480px, 92vw)",
            maxHeight: "90vh",
            overflow: "auto",
            padding: 24,
            border: "1px solid #e5e5e5",
            borderRadius: 12,
            color: "#333",
            background: "white",
            margin: "auto",
            boxShadow: "0 12px 48px #0004",
          }}>
          <div className="ad-ud-card-heading">
            <h2 id="contact-change-title">Change {channel}</h2>
            <button
              type="button"
              className="ad-ud-secondary"
              aria-label="Close"
              disabled={busy}
              onClick={resetContact}>
              <X size={18} />
            </button>
          </div>
          <form onSubmit={verifyContact} style={{ display: "grid", gap: 14 }}>
            <Field label={`Current ${channel}`}>
              {channel === "Email" ? user.userEmail : user.userMobile}
            </Field>
            <label style={{ display: "grid", gap: 6 }}>
              New {channel}
              <input
                autoFocus
                type={channel === "Email" ? "email" : "tel"}
                value={contact}
                disabled={busy || !!challenge}
                onChange={(e) => setContact(e.target.value)}
                maxLength={channel === "Email" ? 254 : 25}
                style={{
                  padding: 12,
                  border: "1px solid #e5e5e5",
                  borderRadius: 6,
                  width: "100%",
                  boxSizing: "border-box",
                }}
              />
            </label>
            <button
              type="button"
              className="ad-ud-primary"
              disabled={busy || !contact.trim() || resendIn > 0}
              onClick={sendContactOTP}>
              {busy
                ? "Please wait..."
                : resendIn > 0
                  ? `Resend OTP in ${resendIn}s`
                  : challenge
                    ? "Resend OTP"
                    : "Send OTP"}
            </button>
            {challenge && (
              <>
                <p role="status">
                  {expiresIn > 0
                    ? `OTP expires in ${Math.floor(expiresIn / 60)}:${String(expiresIn % 60).padStart(2, "0")}`
                    : "OTP expired. Request a new OTP."}
                </p>
                <label style={{ display: "grid", gap: 6 }}>
                  6-digit OTP
                  <input
                    value={otp}
                    onChange={(e) =>
                      setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    disabled={busy}
                    maxLength={6}
                    style={{
                      padding: 12,
                      border: "1px solid #e5e5e5",
                      borderRadius: 6,
                    }}
                  />
                </label>
                <label style={{ display: "grid", gap: 6 }}>
                  Your Admin Password
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={busy}
                    style={{
                      padding: 12,
                      border: "1px solid #e5e5e5",
                      borderRadius: 6,
                    }}
                  />
                </label>
                <p>
                  Updating this contact will sign the user out of existing
                  sessions.
                </p>
              </>
            )}
            {contactError && (
              <p role="alert" style={{ color: "#dc2626" }}>
                {contactError}
              </p>
            )}
            <div className="ad-ud-actions">
              <button
                type="button"
                className="ad-ud-secondary"
                disabled={busy}
                onClick={resetContact}>
                Cancel
              </button>
              {challenge && (
                <button
                  type="submit"
                  className="ad-ud-primary"
                  disabled={
                    busy || expiresIn === 0 || otp.length !== 6 || !password
                  }>
                  Verify &amp; Update
                </button>
              )}
            </div>
          </form>
        </dialog>
      )}
      {editable && editingId === user._id && (
        <EditForm
          key={user._id}
          user={user}
          onClose={() => setEditingId(null)}
        />
      )}
      <section className="ad-ud-card">
        <div className="ad-ud-card-heading">
          <ShieldCheck size={20} />
          <h2>Roles &amp; Permissions</h2>
          {canManageRoles(admin, user) && (
            <button
              type="button"
              className="ad-ud-primary"
              disabled={
                isUpdatingUser || !!editingId || !!channel || roleOpen || busy
              }
              onClick={openRoles}>
              <Pencil size={15} /> Edit Roles
            </button>
          )}
        </div>
        <div className="ad-ud-grid">
          <Field label="Assigned Roles">
            <div className="ad-ud-badges">
              {roles.map((r) => (
                <span className="ad-ud-role" key={r}>
                  {r}
                </span>
              ))}
            </div>
          </Field>
          <Field label="Distributor Account">
            {roles.includes("Distributor") ? "Yes" : "No"}
          </Field>
        </div>
      </section>
      {roleOpen && canManageRoles(admin, user) && (
        <dialog
          ref={roleDialog}
          aria-labelledby="role-edit-title"
          onCancel={(e) => {
            e.preventDefault();
            if (!lock.current) resetRoles();
          }}
          style={{
            width: "min(520px, 92vw)",
            maxHeight: "90vh",
            overflow: "auto",
            padding: 24,
            border: "1px solid #e5e5e5",
            borderRadius: 12,
            color: "#333",
            background: "white",
            margin: "auto",
            boxShadow: "0 12px 48px #0004",
          }}>
          <div className="ad-ud-card-heading">
            <ShieldCheck size={20} />
            <h2 id="role-edit-title">Edit Roles &amp; Permissions</h2>
            <button
              type="button"
              className="ad-ud-secondary"
              aria-label="Close"
              disabled={busy}
              onClick={resetRoles}>
              <X size={18} />
            </button>
          </div>
          <form onSubmit={saveRoles} style={{ display: "grid", gap: 14 }}>
            <Field label="Account">{user.userName}</Field>
            <fieldset
              style={{
                border: "1px solid #e5e5e5",
                borderRadius: 8,
                padding: 12,
                display: "grid",
                gap: 8,
              }}>
              <legend>Protected roles</legend>
              <label>
                <input type="checkbox" checked disabled /> User (mandatory)
              </label>
              {roles.includes("Distributor") && (
                <label>
                  <input type="checkbox" checked disabled /> Distributor
                  (preserved)
                </label>
              )}
            </fieldset>
            <fieldset
              disabled={busy}
              style={{
                border: "1px solid #e5e5e5",
                borderRadius: 8,
                padding: 12,
                display: "grid",
                gap: 10,
              }}>
              <legend>Assignable staff roles</legend>
              {assignableRoles.map((role) => (
                <label
                  key={role}
                  style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="checkbox"
                    style={{ accentColor: "#ff6500" }}
                    checked={selectedRoles.includes(role)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSelectedRoles((old) =>
                        checked
                          ? [...new Set([...old, role])]
                          : old.filter((r) => r !== role),
                      );
                      setRoleError("");
                    }}
                  />{" "}
                  {role}
                </label>
              ))}
            </fieldset>
            <div aria-live="polite" style={{ display: "grid", gap: 6 }}>
              <p>Added: {addedRoles.join(", ") || "None"}</p>
              <p>Removed: {removedRoles.join(", ") || "None"}</p>
            </div>
            <label style={{ display: "grid", gap: 6 }}>
              Your Admin Password
              <input
                type="password"
                autoComplete="current-password"
                value={rolePassword}
                onChange={(e) => setRolePassword(e.target.value)}
                disabled={busy}
                required
                style={{
                  padding: 12,
                  border: "1px solid #e5e5e5",
                  borderRadius: 6,
                }}
              />
            </label>
            <p>
              Changing roles will invalidate the user's existing sessions.
              Removing all staff roles removes dashboard access.
            </p>
            {addedRoles.includes("Admin") && (
              <p role="alert">
                Admin accounts cannot be modified through this role management
                endpoint after promotion.
              </p>
            )}
            {roleError && (
              <p role="alert" style={{ color: "#dc2626" }}>
                {roleError}
              </p>
            )}
            <div className="ad-ud-actions">
              <button
                type="button"
                className="ad-ud-secondary"
                disabled={busy}
                onClick={resetRoles}>
                Cancel
              </button>
              <button
                type="submit"
                className="ad-ud-primary"
                disabled={busy || !rolesChanged || !rolePassword}>
                {busy ? "Updating..." : "Update Roles"}
              </button>
            </div>
          </form>
        </dialog>
      )}
      <section className="ad-ud-card">
        <div className="ad-ud-card-heading">
          <Coins size={20} />
          <h2>Account Information</h2>
        </div>
        <div className="ad-ud-grid">
          <Field label="Referral Code">{user.userReferralCode || "—"}</Field>
          <Field label="Available User Coins">
            {Number(user.userCoin ?? 0).toLocaleString("en-IN")}
          </Field>
          <Field label="Registration Date">{formatDate(user.createdAt)}</Field>
          <Field label="Last Updated">{formatDate(user.updatedAt)}</Field>
          <Field label="User ID">{user._id}</Field>
        </div>
      </section>
    </div>
  );
}
