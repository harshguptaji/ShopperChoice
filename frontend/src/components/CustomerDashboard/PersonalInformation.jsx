import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { CheckCircle2, AlertCircle, Pencil } from "lucide-react";

import {
  editUserDetails,
  clearAuthError,
  clearAuthMessage,
} from "../../features/auth/authSlice";

import ContactChangeModal from "./ContactChangeModal";

export default function PersonalInformation() {
  const dispatch = useDispatch();

  const {
    user,
    isUpdatingProfile,
    isChangingPassword,
    isLoggingOut,
    isSessionLoading,
    isSendingEmailChangeOTP,
    isVerifyingEmailChangeOTP,
    isSendingMobileChangeOTP,
    isVerifyingMobileChangeOTP,
  } = useSelector((state) => state.auth);

  const [name, setName] = useState(user?.userName || "");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [contactModal, setContactModal] = useState(null);

  const busy =
    isUpdatingProfile ||
    isChangingPassword ||
    isLoggingOut ||
    isSessionLoading ||
    isSendingEmailChangeOTP ||
    isVerifyingEmailChangeOTP ||
    isSendingMobileChangeOTP ||
    isVerifyingMobileChangeOTP;

  // Synchronize user details
  useEffect(() => {
    setName(user?.userName || "");
  }, [user?.userName]);

  const hasChanges = name.trim() !== (user?.userName || "");

  // Open contact change modal
  const openContactModal = (channel) => {
    if (busy) return;

    setError("");
    setMessage("");

    dispatch(clearAuthError());
    dispatch(clearAuthMessage());

    setContactModal(channel);
  };

  // Update user name
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (busy || !user || contactModal) return;

    setError("");
    setMessage("");

    dispatch(clearAuthError());
    dispatch(clearAuthMessage());

    const updatedName = name.trim();

    if (updatedName.length < 2 || updatedName.length > 30) {
      setError("Name must be between 2 and 30 characters");
      return;
    }

    if (updatedName === user.userName) {
      setMessage("No changes detected");
      return;
    }

    try {
      const response = await dispatch(
        editUserDetails({
          userName: updatedName,
        }),
      ).unwrap();

      setName(response.user.userName);

      setMessage(response.message || "User details updated successfully");
    } catch (error) {
      setError(
        typeof error === "string"
          ? error
          : error?.message || "Unable to update user details",
      );
    }
  };

  if (!user) return null;

  return (
    <>
      <h1>Personal Information</h1>

      <section className="cd-card">
        <form onSubmit={handleSubmit}>
          {/* Full name */}
          <label>
            Full name
            <input
              type="text"
              required
              minLength={2}
              maxLength={30}
              autoComplete="name"
              value={name}
              disabled={busy || !!contactModal}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
                setMessage("");
              }}
            />
          </label>

          {/* Email address */}
          <div className="cd-contact-field">
            <label htmlFor="profile-email">Email address</label>

            <div className="cd-contact-input-row">
              <input
                id="profile-email"
                type="email"
                readOnly
                value={user.userEmail || ""}
              />

              <button
                type="button"
                className="cd-contact-change-btn"
                disabled={busy || !!contactModal}
                onClick={() => openContactModal("Email")}>
                <Pencil size={15} />
                Change
              </button>
            </div>

            <p
              className={`cd-contact-status ${
                user.userEmailVerified
                  ? "cd-contact-verified"
                  : "cd-contact-unverified"
              }`}>
              {user.userEmailVerified ? (
                <>
                  <CheckCircle2 size={14} />
                  Verified
                </>
              ) : (
                <>
                  <AlertCircle size={14} />
                  Not verified
                </>
              )}
            </p>
          </div>

          {/* Mobile number */}
          <div className="cd-contact-field">
            <label htmlFor="profile-mobile">Mobile number</label>

            <div className="cd-contact-input-row">
              <input
                id="profile-mobile"
                type="tel"
                readOnly
                value={user.userMobile || ""}
              />

              <button
                type="button"
                className="cd-contact-change-btn"
                disabled={busy || !!contactModal}
                onClick={() => openContactModal("Mobile")}>
                <Pencil size={15} />
                Change
              </button>
            </div>

            <p
              className={`cd-contact-status ${
                user.userMobileVerified
                  ? "cd-contact-verified"
                  : "cd-contact-unverified"
              }`}>
              {user.userMobileVerified ? (
                <>
                  <CheckCircle2 size={14} />
                  Verified
                </>
              ) : (
                <>
                  <AlertCircle size={14} />
                  Not verified
                </>
              )}
            </p>
          </div>

          {/* Security notice */}
          <p className="cd-notice">
            For your account security, changing your email address or mobile
            number requires OTP verification and your current password.
          </p>

          {/* Error message */}
          {error && (
            <p className="cd-error" role="alert">
              {error}
            </p>
          )}

          {/* Success message */}
          {message && (
            <p className="cd-success" role="status">
              {message}
            </p>
          )}

          {/* Save name */}
          <button
            type="submit"
            className="cd-primary"
            disabled={busy || !hasChanges || !!contactModal}>
            {isUpdatingProfile ? "Saving changes..." : "Save changes"}
          </button>
        </form>
      </section>

      {/* Email and mobile change modal */}
      {contactModal && (
        <ContactChangeModal
          key={contactModal}
          channel={contactModal}
          currentContact={
            contactModal === "Email" ? user.userEmail : user.userMobile
          }
          onClose={() => setContactModal(null)}
        />
      )}
    </>
  );
}
