import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router";

import {
  changePassword,
  clearAuthError,
  clearAuthMessage,
} from "../../features/auth/authSlice";

export default function ChangePassword() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const {
    isChangingPassword,
    isUpdatingProfile,
    isLoggingOut,
    isSessionLoading,
    isLoading,
  } = useSelector((state) => state.auth);

  const [error, setError] = useState("");

  const busy =
    isChangingPassword ||
    isUpdatingProfile ||
    isLoggingOut ||
    isSessionLoading ||
    isLoading;

  // Handle password change
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (busy) return;

    setError("");

    dispatch(clearAuthError());
    dispatch(clearAuthMessage());

    const form = e.currentTarget;
    const formData = new FormData(form);

    const currentPassword = formData.get("currentPassword");
    const newPassword = formData.get("newPassword");
    const confirmPassword = formData.get("confirm");

    // Validate required fields
    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Please fill in all password fields");
      return;
    }

    // Validate minimum password length
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long");
      return;
    }

    // Validate bcrypt password limit
    if (new TextEncoder().encode(newPassword).length > 72) {
      setError("New password cannot exceed 72 bytes");
      return;
    }

    if (new TextEncoder().encode(currentPassword).length > 72) {
      setError("Invalid current password");
      return;
    }

    // Validate password confirmation
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    // Prevent reuse of current password
    if (currentPassword === newPassword) {
      setError(
        "New password must be different from current password",
      );
      return;
    }

    try {
      const response = await dispatch(
        changePassword({
          currentPassword,
          newPassword,
        }),
      ).unwrap();

      // Clear password fields
      form.reset();

      // Redirect to home after successful password change
      navigate("/", {
        replace: true,
        state: {
          message:
            response.message ||
            "Password changed successfully. Please login again",
        },
      });
    } catch (error) {
      setError(
        typeof error === "string"
          ? error
          : error?.message || "Unable to change password",
      );
    }
  };

  return (
    <>
      <h1>Password & Security</h1>

      <section className="cd-card">
        <h2>Change password</h2>

        <form onSubmit={handleSubmit}>
          {/* Current password */}
          <label>
            Current password
            <input
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              disabled={busy}
              onChange={() => setError("")}
            />
          </label>

          {/* New password */}
          <label>
            New password
            <input
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              disabled={busy}
              onChange={() => setError("")}
            />
          </label>

          {/* Confirm new password */}
          <label>
            Confirm new password
            <input
              name="confirm"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              disabled={busy}
              onChange={() => setError("")}
            />
          </label>

          {/* Password requirements */}
          <p className="cd-muted">
            Your new password must contain at least 8 characters.
          </p>

          {/* Session invalidation notice */}
          <p className="cd-notice">
            After changing your password, you will be signed out
            and required to log in again with your new password.
          </p>

          {/* Error message */}
          {error && (
            <p role="alert" className="cd-error">
              {error}
            </p>
          )}

          {/* Submit button */}
          <button
            type="submit"
            className="cd-primary"
            disabled={busy}
          >
            {isChangingPassword
              ? "Updating password..."
              : "Update password"}
          </button>
        </form>
      </section>
    </>
  );
}