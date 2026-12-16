import { useEffect, useState } from "react";

import {
  useDispatch,
  useSelector,
} from "react-redux";

import { useNavigate } from "react-router";

import {
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  X,
} from "lucide-react";

import {
  loginUser,
  clearAuthError,
  clearAuthMessage,
} from "../features/auth/authSlice";

import logo from "../assets/logo.png";
import "../styling/Login.css";

export default function Login({
  isOpen,
  onClose,
  onRegister,
}) {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const {
    isLoading,
    isSessionLoading,
    error,
  } = useSelector((state) => state.auth);

  const [showPassword, setShowPassword] =
    useState(false);

  const [message, setMessage] = useState("");

  const isBusy = isLoading || isSessionLoading;

  // ===========================================
  // RESET POPUP STATE
  // ===========================================

  useEffect(() => {
    if (!isOpen) return;

    dispatch(clearAuthError());
    dispatch(clearAuthMessage());

    setMessage("");
    setShowPassword(false);

  }, [isOpen, dispatch]);

  // ===========================================
  // LOCK BODY SCROLL AND HANDLE ESCAPE
  // ===========================================

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const handleEscape = (event) => {
      if (event.key === "Escape" && !isBusy) {
        onClose();
      }
    };

    window.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        "keydown",
        handleEscape
      );
    };

  }, [isOpen, isBusy, onClose]);

  // ===========================================
  // CLOSE POPUP
  // ===========================================

  const handleClose = () => {
    if (isBusy) return;

    setMessage("");
    setShowPassword(false);

    dispatch(clearAuthError());
    dispatch(clearAuthMessage());

    onClose();
  };

  // ===========================================
  // SWITCH TO REGISTRATION
  // ===========================================

  const handleRegisterSwitch = () => {
    if (isBusy) return;

    setMessage("");
    setShowPassword(false);

    dispatch(clearAuthError());
    dispatch(clearAuthMessage());

    onRegister?.();
  };

  // ===========================================
  // FORGOT PASSWORD
  // ===========================================

  const handleForgotPassword = () => {
    if (isBusy) return;

    handleClose();

    navigate("/forgot-password");
  };

  // ===========================================
  // LOGIN FORM SUBMISSION
  // ===========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (isBusy) return;

    setMessage("");

    dispatch(clearAuthError());
    dispatch(clearAuthMessage());

    const formData = new FormData(
      event.currentTarget
    );

    const email = String(
      formData.get("email") || ""
    )
      .trim()
      .toLowerCase();

    const password = String(
      formData.get("password") || ""
    );

    // Required fields.

    if (!email || !password) {
      setMessage(
        "Please provide both email and password."
      );

      return;
    }

    // Email validation.

    const emailRegex =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      !emailRegex.test(email) ||
      email.length > 254
    ) {
      setMessage(
        "Please enter a valid email address."
      );

      return;
    }

    // Backend request body.

    const loginData = {
      userEmail: email,
      userPassword: password,
    };

    try {
      await dispatch(
        loginUser(loginData)
      ).unwrap();

      // Login and GET /me completed successfully.

      setMessage("");
      setShowPassword(false);

      onClose();

      navigate("/");

    } catch {
      // Backend error is available in Redux.
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="login-backdrop"
      onMouseDown={handleClose}
      role="presentation"
    >
      <section
        className="login-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        onMouseDown={(event) =>
          event.stopPropagation()
        }
      >
        {/* Close button */}

        <button
          type="button"
          className="login-close"
          onClick={handleClose}
          aria-label="Close login popup"
          disabled={isBusy}
        >
          <X size={22} />
        </button>

        {/* Left visual section */}

        <div className="login-visual">
          <div className="login-overlay" />

          <img
            className="login-logo"
            src={logo}
            alt="The Shopers Choice"
          />

          <div className="login-visual-content">
            <span>Member benefits</span>

            <h2>
              Your favourites are waiting.
            </h2>

            <p>
              Sign in to save your wishlist and
              move through checkout faster.
            </p>
          </div>

          <div className="login-benefits">
            <span>Free shipping</span>
            <span>Secure checkout</span>
            <span>Easy returns</span>
          </div>
        </div>

        {/* Right form section */}

        <div className="login-form-side">
          <div className="login-heading">
            <span>Welcome back</span>

            <h2 id="login-title">
              Sign in to your account
            </h2>

            <p>
              Enter your details to continue
              shopping.
            </p>
          </div>

          <form
            className="login-form"
            onSubmit={handleSubmit}
            noValidate
          >
            {/* Email */}

            <label htmlFor="login-email">
              Email address
            </label>

            <div className="login-input-wrap">
              <Mail size={19} />

              <input
                id="login-email"
                name="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                maxLength={254}
                autoFocus
                disabled={isBusy}
                required
              />
            </div>

            {/* Password heading */}

            <div className="login-password-heading">
              <label htmlFor="login-password">
                Password
              </label>

              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={isBusy}
              >
                Forgot password?
              </button>
            </div>

            {/* Password input */}

            <div className="login-input-wrap login-password-field">
              <LockKeyhole size={19} />

              <input
                id="login-password"
                name="password"
                type={
                  showPassword
                    ? "text"
                    : "password"
                }
                placeholder="Enter your password"
                autoComplete="current-password"
                disabled={isBusy}
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() =>
                  setShowPassword(
                    (current) => !current
                  )
                }
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
                disabled={isBusy}
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>

            {/* Validation and backend errors */}

            {(message || error) && (
              <div
                className="login-message login-error"
                role="alert"
              >
                {message || error}
              </div>
            )}

            {/* Submit button */}

            <button
              className="login-submit"
              type="submit"
              disabled={isBusy}
            >
              {isLoading
                ? "Signing in..."
                : isSessionLoading
                  ? "Checking session..."
                  : "Sign in"}

              {!isBusy && <span>→</span>}
            </button>
          </form>

          {/* Registration switch */}

          <div className="login-divider">
            <span>
              New to TheShopersChoice?
            </span>
          </div>

          <button
            type="button"
            className="create-account-button"
            onClick={handleRegisterSwitch}
            disabled={isBusy}
          >
            Create an account
          </button>

          <p className="login-terms">
            By continuing, you agree to the
            Terms of Use and Privacy Policy.
          </p>
        </div>
      </section>
    </div>
  );
}