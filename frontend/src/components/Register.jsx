import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import {
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  UserRound,
  X,
} from "lucide-react";

import { clearAuthError, registerUser } from "../features/auth/authSlice";

import logo from "../assets/logo.png";
import "../styling/Register.css";

export default function Register({ isOpen, onClose, onLogin }) {
  const dispatch = useDispatch();

  const { isLoading, error } = useSelector((state) => state.auth);

  const [showPassword, setShowPassword] = useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const timerRef = useRef(null);
  const submittingRef = useRef(false);
  const [registered, setRegistered] = useState(false);
  const busy = isLoading || registered;
  const callbacks = useRef({ onClose, onLogin });
  useEffect(() => {
    callbacks.current = { onClose, onLogin };
  }, [onClose, onLogin]);

  useEffect(() => {
    if (!isOpen) return;
    dispatch(clearAuthError());
    setMessage("");
    setMessageType("");
    setRegistered(false);
    setShowPassword(false);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(timerRef.current);
    };
  }, [isOpen, dispatch]);

  const handleClose = () => {
    if (busy || submittingRef.current) return;
    dispatch(clearAuthError());
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (event) => {
      if (event.key === "Escape" && !busy && !submittingRef.current) {
        dispatch(clearAuthError());
        callbacks.current.onClose();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, busy, dispatch]);

  const handleLoginSwitch = () => {
    if (busy || submittingRef.current) return;
    dispatch(clearAuthError());
    onLogin?.();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy || submittingRef.current) return;
    setMessage("");
    setMessageType("");
    dispatch(clearAuthError());

    const form = event.currentTarget;
    const formData = new FormData(form);
    const fullName = String(formData.get("fullName") || "").trim();
    const mobile = String(formData.get("mobile") || "").trim();
    const email = String(formData.get("email") || "")
      .trim()
      .toLowerCase();
    const password = String(formData.get("password") || "");
    const confirmPassword = String(formData.get("confirmPassword") || "");

    const showError = (text) => {
      setMessageType("error");
      setMessage(text);
    };

    if (!fullName || !mobile || !email || !password || !confirmPassword)
      return showError("Please complete all the required fields.");

    if (fullName.length < 2 || fullName.length > 30)
      return showError("Name must contain between 2 and 30 characters.");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return showError("Please enter a valid email address.");
    }
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      return showError("Please enter a valid 10-digit mobile number.");
    }

    if (password.length < 8)
      return showError("Password must contain at least 8 characters.");

    if (new TextEncoder().encode(password).length > 72)
      return showError("Password cannot exceed 72 bytes.");

    if (password !== confirmPassword)
      return showError("Passwords do not match.");
    
    if (formData.get("terms") !== "on")
      return showError("Please accept the Terms of Use and Privacy Policy.");

    submittingRef.current = true;
    try {
      const response = await dispatch(
        registerUser({
          userName: fullName,
          userMobile: mobile,
          userEmail: email,
          userPassword: password,
        }),
      ).unwrap();

      setRegistered(true);
      setMessageType("success");
      setMessage(
        response.message || "Registration successful. You can now sign in.",
      );
      form.reset();
      setShowPassword(false);
      timerRef.current = window.setTimeout(() => {
        setRegistered(false);
        if (callbacks.current.onLogin) callbacks.current.onLogin();
        else callbacks.current.onClose();
      }, 1500);
    } catch (registrationError) {
      showError(
        typeof registrationError === "string"
          ? registrationError
          : registrationError?.message ||
              "Registration failed. Please try again.",
      );
    } finally {
      submittingRef.current = false;
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="register-backdrop"
      role="presentation"
      onMouseDown={handleClose}>
      <section
        className="register-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="register-title"
        onMouseDown={(event) => event.stopPropagation()}>
        <button
          type="button"
          className="register-close"
          onClick={handleClose}
          aria-label="Close registration popup"
          disabled={busy}>
          <X size={22} />
        </button>

        <div className="register-visual">
          <div className="register-overlay" />

          <div className="register-logo-container">
            <img
              className="register-logo"
              src={logo}
              alt="The Shopers Choice"
            />
          </div>

          <div className="register-visual-content">
            <span>Join the community</span>

            <h2>Start your shopping journey.</h2>

            <p>
              Create an account to save favourites, view orders and enjoy a
              faster checkout experience.
            </p>
          </div>

          <div className="register-benefits">
            <span>Free shipping</span>
            <span>Secure checkout</span>
            <span>Easy returns</span>
          </div>
        </div>

        <div className="register-form-side">
          <div className="register-heading">
            <span>Become a member</span>

            <h2 id="register-title">Create your account</h2>

            <p>Add your details to get started.</p>
          </div>

          <form className="register-form" onSubmit={handleSubmit} noValidate>
            <div className="register-two-columns">
              <div className="register-field">
                <label htmlFor="register-name">Full name</label>

                <div className="register-input-wrapper">
                  <UserRound size={18} />

                  <input
                    id="register-name"
                    name="fullName"
                    type="text"
                    placeholder="Your name"
                    autoComplete="name"
                    minLength={2}
                    maxLength={30}
                    autoFocus
                    disabled={busy}
                    required
                  />
                </div>
              </div>

              <div className="register-field">
                <label htmlFor="register-mobile">Mobile number</label>

                <div className="register-input-wrapper">
                  <Phone size={18} />

                  <input
                    id="register-mobile"
                    name="mobile"
                    type="tel"
                    placeholder="10-digit number"
                    autoComplete="tel"
                    inputMode="numeric"
                    maxLength={10}
                    disabled={busy}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="register-field">
              <label htmlFor="register-email">Email address</label>

              <div className="register-input-wrapper">
                <Mail size={18} />

                <input
                  id="register-email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  maxLength={254}
                  disabled={busy}
                  required
                />
              </div>
            </div>

            <div className="register-field">
              <label htmlFor="register-password">Password</label>

              <div className="register-input-wrapper">
                <LockKeyhole size={18} />

                <input
                  id="register-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Minimum 8 characters"
                  autoComplete="new-password"
                  minLength={8}
                  disabled={busy}
                  required
                />

                <button
                  type="button"
                  className="register-password-toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  disabled={busy}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="register-field">
              <label htmlFor="register-confirm-password">
                Confirm password
              </label>

              <div className="register-input-wrapper">
                <LockKeyhole size={18} />

                <input
                  id="register-confirm-password"
                  name="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter password again"
                  autoComplete="new-password"
                  minLength={8}
                  disabled={busy}
                  required
                />
              </div>
            </div>

            <label className="register-terms">
              <input type="checkbox" name="terms" disabled={busy} required />

              <span>I agree to the Terms of Use and Privacy Policy</span>
            </label>

            <button type="submit" className="register-submit" disabled={busy}>
              {registered
                ? "Account created"
                : isLoading
                  ? "Creating account..."
                  : "Create account"}

              {!busy && <span>→</span>}
            </button>
          </form>

          {(message || error) && (
            <div
              className={`register-message ${
                messageType || (error ? "error" : "")
              }`}
              role={messageType === "error" || error ? "alert" : "status"}>
              {message || error}
            </div>
          )}

          <div className="register-divider">
            <span>Already have an account?</span>
          </div>

          <button
            type="button"
            className="register-login-button"
            onClick={handleLoginSwitch}
            disabled={busy}>
            Sign in instead
          </button>
        </div>
      </section>
    </div>
  );
}
