import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router";
import {
  Mail,
  ShieldCheck,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
import {
  forgotPasswordAPI,
  verifyForgotPasswordOTPAPI,
  resetPasswordAPI,
} from "../features/auth/authAPI";
import { clearAuthSession } from "../features/auth/authSlice";
import logo from "../assets/logo.png";
import "../styling/ForgotPassword.css";

const secondsLeft = (deadline, now) =>
  Math.max(0, Math.ceil((deadline - now) / 1000));
const formatTime = (seconds) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

export default function ForgotPassword() {
  const dispatch = useDispatch();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [expiresAt, setExpiresAt] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const lock = useRef(false);
  const expiresIn = secondsLeft(expiresAt, now);
  const resendIn = secondsLeft(resendAt, now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const run = async (operation) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const restart = () => {
    if (lock.current) return;
    setStep(1);
    setOtp("");
    setResetToken("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirm(false);
    setExpiresAt(0);
    setError("");
    setMessage("");
  };

  const sendOTP = () =>
    run(async () => {
      const normalized = email.trim().toLowerCase();
      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ||
        normalized.length > 254
      )
        throw new Error("Please enter a valid email address.");
      if (Date.now() < resendAt)
        throw new Error("Please wait before requesting another OTP.");
      const response = await forgotPasswordAPI({ userEmail: normalized });
      if (!response.success)
        throw new Error(response.message || "Unable to request OTP.");
      const time = Date.now();
      setEmail(normalized);
      setOtp("");
      setNow(time);
      setExpiresAt(time + (response.expiresIn ?? 300) * 1000);
      setResendAt(time + (response.resendAfter ?? 60) * 1000);
      setMessage(
        "If an eligible account exists, a verification code will be sent to your email.",
      );
      setStep(2);
    });

  const verifyOTP = () =>
    run(async () => {
      if (Date.now() >= expiresAt)
        throw new Error("OTP expired. Please request a new code.");
      if (!/^\d{6}$/.test(otp))
        throw new Error("Enter the six-digit verification code.");
      const response = await verifyForgotPasswordOTPAPI({
        userEmail: email,
        otp,
      });
      if (
        !response.success ||
        !/^[a-f0-9]{64}$/.test(response.resetToken || "")
      )
        throw new Error(response.message || "Unable to verify OTP.");
      const time = Date.now();
      setResetToken(response.resetToken);
      setOtp("");
      setNow(time);
      setExpiresAt(time + (response.expiresIn ?? 600) * 1000);
      setStep(3);
    });

  const reset = () =>
    run(async () => {
      if (!resetToken || Date.now() >= expiresAt)
        throw new Error("Reset authorization expired. Please start again.");
      if (password.length < 8)
        throw new Error("Password must contain at least 8 characters.");
      if (new TextEncoder().encode(password).length > 72)
        throw new Error("Password cannot exceed 72 bytes.");
      if (password !== confirmPassword)
        throw new Error("Passwords do not match.");
      const response = await resetPasswordAPI({
        userEmail: email,
        resetToken,
        newPassword: password,
      });
      if (!response.success)
        throw new Error(response.message || "Unable to reset password.");
      dispatch(clearAuthSession());
      setResetToken("");
      setPassword("");
      setConfirmPassword("");
      setOtp("");
      setEmail("");
      setShowPassword(false);
      setShowConfirm(false);
      setExpiresAt(0);
      setStep(4);
    });

  const submit = (event) => {
    event.preventDefault();
    if (step === 1) sendOTP();
    else if (step === 2) verifyOTP();
    else if (step === 3) reset();
  };

  const headings = [
    "Forgot password?",
    "Verify your email",
    "Create new password",
    "Password reset successful",
  ];
  return (
    <main className="fp-page">
      <section className="fp-card" aria-labelledby="fp-title">
        <img className="fp-logo" src={logo} alt="The Shopers Choice" />
        <div className="fp-icon">
          {step === 4 ? (
            <CheckCircle2 />
          ) : step === 2 ? (
            <ShieldCheck />
          ) : (
            <LockKeyhole />
          )}
        </div>
        <h1 id="fp-title">{headings[step - 1]}</h1>
        <p className="fp-description">
          {
            [
              "Enter your registered email address to recover your account.",
              `Enter the six-digit code sent to ${email}.`,
              "Choose a strong new password for your account.",
              "Your password has been changed. Sign in again using your new password.",
            ][step - 1]
          }
        </p>
        {step < 4 && (
          <div className="fp-steps" aria-label={`Step ${step} of 3`}>
            {[1, 2, 3].map((number) => (
              <span
                key={number}
                className={number <= step ? "fp-step active" : "fp-step"}>
                {number < step ? "✓" : number}
              </span>
            ))}
          </div>
        )}
        {step < 4 && (
          <form className="fp-form" onSubmit={submit} noValidate>
            {step === 1 && (
              <>
                <label htmlFor="fp-email">Email address</label>
                <div className="fp-input">
                  <Mail size={19} />
                  <input
                    id="fp-email"
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={busy}
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </>
            )}
            {step === 2 && (
              <>
                <label htmlFor="fp-otp">Verification code</label>
                <input
                  className="fp-otp"
                  id="fp-otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  disabled={busy}
                  placeholder="000000"
                  required
                />
                <p className="fp-timer">
                  {expiresIn
                    ? `Code expires in ${formatTime(expiresIn)}`
                    : "Code expired"}
                </p>
              </>
            )}
            {step === 3 && (
              <>
                <label htmlFor="fp-password">New password</label>
                <div className="fp-input">
                  <LockKeyhole size={19} />
                  <input
                    id="fp-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={busy}
                    required
                  />
                  <button
                    type="button"
                    className="fp-toggle"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    onClick={() => setShowPassword(!showPassword)}
                    disabled={busy}>
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
                <label htmlFor="fp-confirm">Confirm password</label>
                <div className="fp-input">
                  <LockKeyhole size={19} />
                  <input
                    id="fp-confirm"
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={busy}
                    required
                  />
                  <button
                    type="button"
                    className="fp-toggle"
                    aria-label={
                      showConfirm ? "Hide confirmation" : "Show confirmation"
                    }
                    onClick={() => setShowConfirm(!showConfirm)}
                    disabled={busy}>
                    {showConfirm ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
                <p className="fp-hint">
                  At least 8 characters, maximum 72 UTF-8 bytes.
                </p>
                <p className="fp-timer">
                  {expiresIn
                    ? `Reset authorization expires in ${formatTime(expiresIn)}`
                    : "Reset authorization expired"}
                </p>
              </>
            )}
            {error && (
              <p className="fp-error" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="fp-message" role="status">
                {message}
              </p>
            )}
            <button
              className="fp-primary"
              type="submit"
              disabled={busy || (step === 1 ? resendIn > 0 : expiresIn === 0)}>
              {busy
                ? "Please wait..."
                : step === 1
                  ? resendIn
                    ? `Wait ${resendIn}s`
                    : "Send verification code"
                  : step === 2
                    ? "Verify OTP"
                    : "Reset password"}
            </button>
            {step === 2 && (
              <button
                className="fp-text-button"
                type="button"
                disabled={busy || resendIn > 0}
                onClick={sendOTP}>
                {resendIn ? `Resend code in ${resendIn}s` : "Resend code"}
              </button>
            )}
            {step > 1 && (
              <button
                className="fp-text-button"
                type="button"
                disabled={busy}
                onClick={restart}>
                {step === 2 ? "Change email address" : "Start again"}
              </button>
            )}
          </form>
        )}
        {!busy && (
          <Link
            className={step === 4 ? "fp-primary fp-home" : "fp-back"}
            to="/">
            <ArrowLeft size={17} />
            {step === 4 ? "Continue to homepage" : "Back to shopping"}
          </Link>
        )}
      </section>
    </main>
  );
}
