import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router";

import {
  X,
  Mail,
  Smartphone,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowLeft,
  LoaderCircle,
} from "lucide-react";

import {
  sendEmailChangeOTP,
  verifyEmailChangeOTP,
  sendMobileChangeOTP,
  verifyMobileChangeOTP,
  clearContactChangeState,
} from "../../features/auth/authSlice";

const getErrorMessage = (error) => {
  return typeof error === "string"
    ? error
    : error?.message || "Something went wrong";
};

const formatTime = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds,
  ).padStart(2, "0")}`;
};

export default function ContactChangeModal({
  channel,
  currentContact,
  onClose,
}) {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const dialogRef = useRef(null);
  const requestInProgress = useRef(false);

  const isEmail = channel === "Email";

  const contactLabel = isEmail ? "email address" : "mobile number";

  const {
    isSendingEmailChangeOTP,
    isVerifyingEmailChangeOTP,
    isSendingMobileChangeOTP,
    isVerifyingMobileChangeOTP,
  } = useSelector((state) => state.auth);

  const isSending = isEmail
    ? isSendingEmailChangeOTP
    : isSendingMobileChangeOTP;

  const isVerifying = isEmail
    ? isVerifyingEmailChangeOTP
    : isVerifyingMobileChangeOTP;

  const busy = isSending || isVerifying;

  // Step 1: Enter new contact
  // Step 2: Verify OTP and password
  const [step, setStep] = useState(1);

  const [newContact, setNewContact] = useState("");
  const [verifiedDestination, setVerifiedDestination] = useState("");

  const [otp, setOtp] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [resendAt, setResendAt] = useState(0);
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(Date.now());

  const resendSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));

  const expirySeconds = Math.max(0, Math.ceil((expiresAt - now) / 1000));

  // Open native modal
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

  // Countdown based on actual time
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Normalize contact before sending
  const normalizeContact = (value) => {
    if (isEmail) {
      return value.trim().toLowerCase();
    }

    return value.trim().replace(/[\s()-]/g, "");
  };

  // Validate new contact
  const validateContact = (value) => {
    if (!value) {
      return `Please enter your new ${contactLabel}`;
    }

    if (isEmail) {
      if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        return "Please enter a valid email address";
      }
    } else {
      if (!/^\+?[1-9]\d{9,14}$/.test(value)) {
        return "Please enter a valid mobile number";
      }
    }

    if (value === normalizeContact(currentContact || "")) {
      return `New ${contactLabel} must be different from the current one`;
    }

    return null;
  };

  // Close modal
  const handleClose = () => {
    if (busy || requestInProgress.current) return;

    setOtp("");
    setCurrentPassword("");

    dispatch(clearContactChangeState());

    onClose();
  };

  // Send OTP
  const handleSendOTP = async (isResend = false) => {
    if (busy || requestInProgress.current) return;

    if (isResend && resendSeconds > 0) return;

    setError("");
    setMessage("");

    const destination = isResend
      ? verifiedDestination
      : normalizeContact(newContact);

    const validationError = validateContact(destination);

    if (validationError) {
      setError(validationError);
      return;
    }

    requestInProgress.current = true;

    try {
      const response = isEmail
        ? await dispatch(
            sendEmailChangeOTP({
              newEmail: destination,
            }),
          ).unwrap()
        : await dispatch(
            sendMobileChangeOTP({
              newMobile: destination,
            }),
          ).unwrap();

      // Use normalized destination returned by backend
      const returnedDestination = isEmail
        ? response.data?.newEmail
        : response.data?.newMobile;

      const confirmedDestination = returnedDestination || destination;

      setNewContact(confirmedDestination);
      setVerifiedDestination(confirmedDestination);

      setOtp("");
      setCurrentPassword("");
      setShowPassword(false);

      const currentTime = Date.now();

      setNow(currentTime);

      setResendAt(currentTime + (response.data?.resendAfter ?? 60) * 1000);

      setExpiresAt(currentTime + (response.data?.expiresIn ?? 300) * 1000);

      setStep(2);

      setMessage(response.message || "OTP sent successfully");
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      requestInProgress.current = false;
    }
  };

  // Verify OTP and update contact
  const handleVerifyOTP = async (e) => {
    e.preventDefault();

    if (busy || requestInProgress.current) return;

    setError("");
    setMessage("");

    if (expirySeconds === 0) {
      setError("OTP has expired. Please request a new OTP.");
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP");
      return;
    }

    if (!currentPassword) {
      setError("Please enter your current password");
      return;
    }

    if (new TextEncoder().encode(currentPassword).length > 72) {
      setError("Invalid current password");
      return;
    }

    requestInProgress.current = true;

    try {
      const response = isEmail
        ? await dispatch(
            verifyEmailChangeOTP({
              newEmail: verifiedDestination,
              otp,
              currentPassword,
            }),
          ).unwrap()
        : await dispatch(
            verifyMobileChangeOTP({
              newMobile: verifiedDestination,
              otp,
              currentPassword,
            }),
          ).unwrap();

      // Redux session is already cleared by authSlice.
      setOtp("");
      setCurrentPassword("");

      onClose();

      navigate("/", {
        replace: true,
        state: {
          message:
            response.message ||
            "Contact updated successfully. Please login again.",
        },
      });
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      requestInProgress.current = false;
    }
  };

  // Return to contact input
  const handleBack = () => {
    if (busy || requestInProgress.current) return;

    setStep(1);

    setOtp("");
    setCurrentPassword("");
    setShowPassword(false);

    setError("");
    setMessage("");
  };

  return (
    <dialog
      ref={dialogRef}
      className="cd-contact-modal"
      aria-labelledby="contact-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}>
      {/* Header */}
      <div className="cd-contact-modal-header">
        <div className="cd-contact-modal-icon">
          {isEmail ? <Mail size={24} /> : <Smartphone size={24} />}
        </div>

        <button
          type="button"
          className="cd-contact-close-btn"
          aria-label="Close contact change"
          disabled={busy}
          onClick={handleClose}>
          <X size={22} />
        </button>
      </div>

      <h2 id="contact-modal-title">Change {contactLabel}</h2>

      <p className="cd-contact-modal-description">
        {step === 1
          ? `Enter your new ${contactLabel} to receive a verification OTP.`
          : `Enter the OTP sent to your new ${contactLabel} and confirm your current password.`}
      </p>

      {/* Progress indicator */}
      <div className="cd-contact-steps">
        <span className="cd-contact-step-active">
          1. New {isEmail ? "email" : "mobile"}
        </span>

        <span className={step === 2 ? "cd-contact-step-active" : ""}>
          2. Verification
        </span>
      </div>

      {/* Current contact */}
      <div className="cd-current-contact">
        <span>Current {contactLabel}</span>
        <strong>{currentContact}</strong>
      </div>

      {/* STEP 1 */}
      {step === 1 && (
        <form
          className="cd-contact-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleSendOTP();
          }}>
          <label>
            New {contactLabel}
            <input
              type={isEmail ? "email" : "tel"}
              value={newContact}
              autoComplete={isEmail ? "email" : "tel"}
              maxLength={isEmail ? 254 : 20}
              placeholder={
                isEmail ? "Enter new email address" : "Enter new mobile number"
              }
              disabled={busy}
              required
              onChange={(e) => {
                setNewContact(e.target.value);
                setError("");
                setMessage("");
              }}
            />
          </label>

          {!isEmail && (
            <p className="cd-contact-help">
              Enter your 10-digit Indian mobile number or include the
              international country code.
            </p>
          )}

          {error && (
            <p className="cd-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="cd-primary cd-contact-submit"
            disabled={busy || !newContact.trim() || resendSeconds > 0}>
            {isSending ? (
              <>
                <LoaderCircle size={17} className="cd-contact-spinner" />
                Sending OTP...
              </>
            ) : resendSeconds > 0 ? (
              `Send OTP in ${formatTime(resendSeconds)}`
            ) : (
              "Send OTP"
            )}
          </button>
        </form>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <form className="cd-contact-form" onSubmit={handleVerifyOTP}>
          <div className="cd-new-contact">
            <div>
              <span>New {contactLabel}</span>
              <strong>{verifiedDestination}</strong>
            </div>

            <button
              type="button"
              className="cd-contact-text-btn"
              disabled={busy}
              onClick={handleBack}>
              Edit
            </button>
          </div>

          {/* OTP input */}
          <label>
            Verification OTP
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              className="cd-contact-otp-input"
              maxLength={6}
              value={otp}
              placeholder="000000"
              disabled={busy}
              required
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));

                setError("");
              }}
            />
          </label>

          {/* OTP timer */}
          <div className="cd-contact-timer">
            <span>
              {expirySeconds > 0
                ? `Expires in ${formatTime(expirySeconds)}`
                : "OTP expired"}
            </span>

            <button
              type="button"
              className="cd-contact-text-btn"
              disabled={busy || resendSeconds > 0}
              onClick={() => handleSendOTP(true)}>
              {isSending
                ? "Sending..."
                : resendSeconds > 0
                  ? `Resend in ${formatTime(resendSeconds)}`
                  : "Resend OTP"}
            </button>
          </div>

          {/* Current password */}
          <label htmlFor="contact-current-password">Current password</label>

          <div className="cd-contact-password-wrapper">
            <input
              id="contact-current-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={currentPassword}
              placeholder="Enter current password"
              disabled={busy}
              required
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                setError("");
              }}
            />

            <button
              type="button"
              className="cd-contact-password-toggle"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((previous) => !previous)}>
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>

          {/* Security notice */}
          <div className="cd-contact-security-notice">
            <ShieldCheck size={21} />

            <p>
              For security reasons, you will be signed out after successfully
              changing your {contactLabel}. Please login again.
            </p>
          </div>

          {error && (
            <p className="cd-error" role="alert">
              {error}
            </p>
          )}

          {message && !error && (
            <p className="cd-success" role="status">
              {message}
            </p>
          )}

          {/* Verify button */}
          <button
            type="submit"
            className="cd-primary cd-contact-submit"
            disabled={
              busy ||
              otp.length !== 6 ||
              !currentPassword ||
              expirySeconds === 0
            }>
            {isVerifying ? (
              <>
                <LoaderCircle size={17} className="cd-contact-spinner" />
                Verifying...
              </>
            ) : (
              `Verify & Change ${channel}`
            )}
          </button>

          <button
            type="button"
            className="cd-contact-back-btn"
            disabled={busy}
            onClick={handleBack}>
            <ArrowLeft size={16} />
            Back
          </button>
        </form>
      )}
    </dialog>
  );
}
