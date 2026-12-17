import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import {
  Mail,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  LoaderCircle,
} from "lucide-react";

import {
  sendEmailOTP,
  verifyEmailOTP,
  sendMobileOTP,
  verifyMobileOTP,
  clearVerificationState,
} from "../../features/auth/authSlice";

const getErrorMessage = (error) => {
  return typeof error === "string"
    ? error
    : error?.message || "Something went wrong";
};

const formatTime = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(
    2,
    "0",
  )}`;
};

export default function AccountVerification() {
  const dispatch = useDispatch();

  const {
    user,
    isLoading,
    isSendingEmailOTP,
    isVerifyingEmailOTP,
    isSendingMobileOTP,
    isVerifyingMobileOTP,
    isUpdatingProfile,
    isChangingPassword,
    isLoggingOut,
    isSessionLoading,
    isSendingEmailChangeOTP,
    isVerifyingEmailChangeOTP,
    isSendingMobileChangeOTP,
    isVerifyingMobileChangeOTP,
  } = useSelector((state) => state.auth);

  const requestInProgress = useRef(false);

  const [channel, setChannel] = useState("");
  const [otp, setOtp] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [messageChannel, setMessageChannel] = useState("");

  const [now, setNow] = useState(Date.now());

  const [otpTimers, setOtpTimers] = useState({
    Email: {
      resendAt: 0,
      expiresAt: null,
    },
    Mobile: {
      resendAt: 0,
      expiresAt: null,
    },
  });

  // Prevent simultaneous account operations
  const busy =
    isLoading ||
    isSendingEmailOTP ||
    isVerifyingEmailOTP ||
    isSendingMobileOTP ||
    isVerifyingMobileOTP ||
    isUpdatingProfile ||
    isChangingPassword ||
    isLoggingOut ||
    isSessionLoading ||
    isSendingEmailChangeOTP ||
    isVerifyingEmailChangeOTP ||
    isSendingMobileChangeOTP ||
    isVerifyingMobileChangeOTP;

  // Update OTP countdown
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // =============================================
  // SEND OTP
  // =============================================

  const handleSendOTP = async (selectedChannel) => {
    if (busy || !user || requestInProgress.current) return;

    const isEmail = selectedChannel === "Email";

    const alreadyVerified = isEmail
      ? user.userEmailVerified
      : user.userMobileVerified;

    if (alreadyVerified) return;

    if (otpTimers[selectedChannel].resendAt > Date.now()) {
      return;
    }

    requestInProgress.current = true;

    setError("");
    setMessage("");
    setMessageChannel(selectedChannel);

    dispatch(clearVerificationState());

    try {
      const response = isEmail
        ? await dispatch(sendEmailOTP()).unwrap()
        : await dispatch(sendMobileOTP()).unwrap();

      const currentTime = Date.now();

      const resendAfter = response.resendAfter ?? 60;
      const expiresIn = response.expiresIn ?? null;

      setOtpTimers((previous) => ({
        ...previous,
        [selectedChannel]: {
          resendAt: currentTime + resendAfter * 1000,
          expiresAt: expiresIn !== null ? currentTime + expiresIn * 1000 : null,
        },
      }));

      setNow(currentTime);
      setChannel(selectedChannel);
      setOtp("");

      setMessage(response.message || "OTP sent successfully");
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      requestInProgress.current = false;
    }
  };

  // =============================================
  // VERIFY OTP
  // =============================================

  const handleVerifyOTP = async (e, selectedChannel) => {
    e.preventDefault();

    if (
      busy ||
      !user ||
      requestInProgress.current ||
      channel !== selectedChannel
    ) {
      return;
    }

    setError("");
    setMessage("");
    setMessageChannel(selectedChannel);

    // Validate OTP
    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP");
      return;
    }

    const expiresAt = otpTimers[selectedChannel].expiresAt;

    if (expiresAt !== null && expiresAt <= Date.now()) {
      setError("OTP has expired. Please request a new OTP.");
      return;
    }

    requestInProgress.current = true;

    try {
      const response =
        selectedChannel === "Email"
          ? await dispatch(verifyEmailOTP({ otp })).unwrap()
          : await dispatch(verifyMobileOTP({ otp })).unwrap();

      setOtp("");
      setChannel("");

      setOtpTimers((previous) => ({
        ...previous,
        [selectedChannel]: {
          resendAt: 0,
          expiresAt: null,
        },
      }));

      setMessage(
        response.message || `${selectedChannel} verified successfully`,
      );
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      requestInProgress.current = false;
    }
  };

  // =============================================
  // CANCEL VERIFICATION
  // =============================================

  const handleCancel = () => {
    if (busy || requestInProgress.current) return;

    setChannel("");
    setOtp("");
    setError("");
    setMessage("");
    setMessageChannel("");

    dispatch(clearVerificationState());
  };

  if (!user) return null;

  const fullyVerified = user.userEmailVerified && user.userMobileVerified;

  return (
    <>
      <h1>Account Verification</h1>

      {/* Account verification summary */}

      <section className="cd-card cd-verification-summary">
        <div className="cd-verification-summary-icon">
          <ShieldCheck size={28} />
        </div>

        <div>
          <h2>
            {fullyVerified ? "Your account is verified" : "Secure your account"}
          </h2>

          <p>
            {fullyVerified
              ? "Your email address and mobile number have been successfully verified."
              : "Verify your email address and mobile number to improve your account security."}
          </p>

          <span className="cd-verification-count">
            {Number(!!user.userEmailVerified) +
              Number(!!user.userMobileVerified)}{" "}
            of 2 contacts verified
          </span>
        </div>
      </section>

      {/* Email and mobile verification cards */}

      {["Email", "Mobile"].map((c) => {
        const isEmail = c === "Email";

        const verified = isEmail
          ? user.userEmailVerified
          : user.userMobileVerified;

        const contact = isEmail ? user.userEmail : user.userMobile;

        const isSending = isEmail ? isSendingEmailOTP : isSendingMobileOTP;

        const isVerifying = isEmail
          ? isVerifyingEmailOTP
          : isVerifyingMobileOTP;

        const resendSeconds = Math.max(
          0,
          Math.ceil((otpTimers[c].resendAt - now) / 1000),
        );

        const expirySeconds =
          otpTimers[c].expiresAt !== null
            ? Math.max(0, Math.ceil((otpTimers[c].expiresAt - now) / 1000))
            : null;

        const otpExpired = expirySeconds === 0;

        return (
          <section className="cd-card cd-verification-card" key={c}>
            {/* Verification header */}

            <div className="cd-row cd-verification-header">
              <div className="cd-verification-title">
                <div className="cd-verification-icon">
                  {isEmail ? <Mail size={22} /> : <Smartphone size={22} />}
                </div>

                <h2>{c} verification</h2>
              </div>

              <span
                className={
                  "cd-status " + (verified ? "delivered" : "processing")
                }>
                {verified ? "Verified" : "Not verified"}
              </span>
            </div>

            {/* Registered contact */}

            <div className="cd-verification-contact">
              <span>
                Registered {isEmail ? "email address" : "mobile number"}
              </span>

              <strong>{contact || "Not available"}</strong>
            </div>

            {/* Already verified */}

            {verified ? (
              <div className="cd-verification-completed">
                <CheckCircle2 size={18} />

                <span>
                  Your {isEmail ? "email address" : "mobile number"} is
                  verified.
                </span>
              </div>
            ) : (
              <>
                {/* Send OTP */}

                {channel !== c && (
                  <button
                    type="button"
                    className="cd-primary cd-verification-button"
                    disabled={busy || !contact || resendSeconds > 0}
                    onClick={() => handleSendOTP(c)}>
                    {isSending ? (
                      <>
                        <LoaderCircle
                          size={17}
                          className="cd-verification-spinner"
                        />
                        Sending OTP...
                      </>
                    ) : resendSeconds > 0 ? (
                      `Send OTP in ${formatTime(resendSeconds)}`
                    ) : (
                      "Send OTP"
                    )}
                  </button>
                )}

                {/* OTP verification form */}

                {channel === c && (
                  <form
                    className="cd-verification-form"
                    onSubmit={(e) => handleVerifyOTP(e, c)}>
                    <p className="cd-muted">
                      Enter the 6-digit OTP sent to your registered{" "}
                      {isEmail ? "email address" : "mobile number"}.
                    </p>

                    <label>
                      Verification OTP
                      <input
                        type="text"
                        className="cd-verification-otp"
                        value={otp}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        pattern="[0-9]{6}"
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

                    <div className="cd-verification-timer">
                      <span>
                        {expirySeconds === null
                          ? "Enter your latest OTP"
                          : otpExpired
                            ? "OTP expired"
                            : `Expires in ${formatTime(expirySeconds)}`}
                      </span>

                      <button
                        type="button"
                        className="cd-verification-resend"
                        disabled={busy || resendSeconds > 0}
                        onClick={() => handleSendOTP(c)}>
                        {isSending
                          ? "Sending..."
                          : resendSeconds > 0
                            ? `Resend in ${formatTime(resendSeconds)}`
                            : "Resend OTP"}
                      </button>
                    </div>

                    {/* Verification actions */}

                    <div className="cd-verification-actions">
                      <button
                        type="submit"
                        className="cd-primary cd-verification-button"
                        disabled={busy || otp.length !== 6 || otpExpired}>
                        {isVerifying ? (
                          <>
                            <LoaderCircle
                              size={17}
                              className="cd-verification-spinner"
                            />
                            Verifying...
                          </>
                        ) : (
                          "Verify OTP"
                        )}
                      </button>

                      <button
                        type="button"
                        className="cd-verification-cancel"
                        disabled={busy}
                        onClick={handleCancel}>
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}

            {/* Error message */}

            {messageChannel === c && error && (
              <p className="cd-error" role="alert">
                {error}
              </p>
            )}

            {/* Success message */}

            {messageChannel === c && message && !error && (
              <p className="cd-success" role="status">
                {message}
              </p>
            )}
          </section>
        );
      })}
    </>
  );
}
