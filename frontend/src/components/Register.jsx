import { useEffect, useState } from "react";
import {
  useDispatch,
  useSelector,
} from "react-redux";

import {
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  UserRound,
  X,
} from "lucide-react";

import {
  clearAuthError,
  registerUser,
} from "../features/auth/authSlice";

import logo from "../assets/logo.png";
import "../styling/Register.css";

export default function Register({
  isOpen,
  onClose,
  onLogin,
}) {
  const dispatch = useDispatch();

  const {
    isLoading,
    error,
  } = useSelector((state) => state.auth);

  const [showPassword, setShowPassword] =
    useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] =
    useState("");

  useEffect(() => {
    if (!isOpen) return;

    dispatch(clearAuthError());

    setMessage("");
    setMessageType("");

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setMessage("");
        setMessageType("");
        setShowPassword(false);
        dispatch(clearAuthError());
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
  }, [isOpen, onClose, dispatch]);

  const handleClose = () => {
    setMessage("");
    setMessageType("");
    setShowPassword(false);

    dispatch(clearAuthError());

    onClose();
  };

  const handleLoginSwitch = () => {
    setMessage("");
    setMessageType("");
    setShowPassword(false);

    dispatch(clearAuthError());

    if (onLogin) {
      onLogin();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setMessage("");
    setMessageType("");

    dispatch(clearAuthError());

    const form = event.currentTarget;
    const formData = new FormData(form);

    const fullName = formData
      .get("fullName")
      ?.trim();

    const mobile = formData
      .get("mobile")
      ?.trim();

    const email = formData
      .get("email")
      ?.trim()
      .toLowerCase();

    const password = formData.get("password");

    const confirmPassword = formData.get(
      "confirmPassword"
    );

    const termsAccepted =
      formData.get("terms") === "on";

    if (
      !fullName ||
      !mobile ||
      !email ||
      !password ||
      !confirmPassword
    ) {
      setMessageType("error");

      setMessage(
        "Please complete all the required fields."
      );

      return;
    }

    if (!/^[0-9]{10}$/.test(mobile)) {
      setMessageType("error");

      setMessage(
        "Please enter a valid 10-digit mobile number."
      );

      return;
    }

    if (password.length < 6) {
      setMessageType("error");

      setMessage(
        "Password must contain at least 6 characters."
      );

      return;
    }

    if (password !== confirmPassword) {
      setMessageType("error");
      setMessage("Passwords do not match.");

      return;
    }

    if (!termsAccepted) {
      setMessageType("error");

      setMessage(
        "Please accept the Terms of Use and Privacy Policy."
      );

      return;
    }

    /*
     * These property names must match the
     * fields expected by your backend.
     */
    const registrationData = {
      userName: fullName,
      userMobile: mobile,
      userEmail: email,
      userPassword: password,
    };

    try {
      const response = await dispatch(
        registerUser(registrationData)
      ).unwrap();

      setMessageType("success");

      setMessage(
        response.message ||
        "Registration successful. You can now sign in."
      );

      form.reset();
      setShowPassword(false);

      window.setTimeout(() => {
        setMessage("");
        setMessageType("");

        if (onLogin) {
          onLogin();
        }
      }, 1500);
    } catch (registrationError) {
      setMessageType("error");

      setMessage(
        typeof registrationError === "string"
          ? registrationError
          : "Registration failed. Please try again."
      );
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="register-backdrop"
      role="presentation"
      onMouseDown={handleClose}
    >
      <section
        className="register-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="register-title"
        onMouseDown={(event) =>
          event.stopPropagation()
        }
      >
        <button
          type="button"
          className="register-close"
          onClick={handleClose}
          aria-label="Close registration popup"
          disabled={isLoading}
        >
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

            <h2>
              Start your shopping journey.
            </h2>

            <p>
              Create an account to save favourites,
              view orders and enjoy a faster checkout
              experience.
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

            <h2 id="register-title">
              Create your account
            </h2>

            <p>Add your details to get started.</p>
          </div>

          <form
            className="register-form"
            onSubmit={handleSubmit}
            noValidate
          >
            <div className="register-two-columns">
              <div className="register-field">
                <label htmlFor="register-name">
                  Full name
                </label>

                <div className="register-input-wrapper">
                  <UserRound size={18} />

                  <input
                    id="register-name"
                    name="fullName"
                    type="text"
                    placeholder="Your name"
                    autoComplete="name"
                    autoFocus
                    disabled={isLoading}
                    required
                  />
                </div>
              </div>

              <div className="register-field">
                <label htmlFor="register-mobile">
                  Mobile number
                </label>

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
                    disabled={isLoading}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="register-field">
              <label htmlFor="register-email">
                Email address
              </label>

              <div className="register-input-wrapper">
                <Mail size={18} />

                <input
                  id="register-email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  disabled={isLoading}
                  required
                />
              </div>
            </div>

            <div className="register-field">
              <label htmlFor="register-password">
                Password
              </label>

              <div className="register-input-wrapper">
                <LockKeyhole size={18} />

                <input
                  id="register-password"
                  name="password"
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  placeholder="Minimum 6 characters"
                  autoComplete="new-password"
                  minLength={6}
                  disabled={isLoading}
                  required
                />

                <button
                  type="button"
                  className="register-password-toggle"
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
                  disabled={isLoading}
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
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
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  placeholder="Enter password again"
                  autoComplete="new-password"
                  minLength={6}
                  disabled={isLoading}
                  required
                />
              </div>
            </div>

            <label className="register-terms">
              <input
                type="checkbox"
                name="terms"
                disabled={isLoading}
                required
              />

              <span>
                I agree to the Terms of Use and
                Privacy Policy
              </span>
            </label>

            <button
              type="submit"
              className="register-submit"
              disabled={isLoading}
            >
              {isLoading
                ? "Creating account..."
                : "Create account"}

              {!isLoading && <span>→</span>}
            </button>
          </form>

          {(message || error) && (
            <div
              className={`register-message ${
                messageType ||
                (error ? "error" : "")
              }`}
              role={
                messageType === "error" || error
                  ? "alert"
                  : "status"
              }
            >
              {message || error}
            </div>
          )}

          <div className="register-divider">
            <span>
              Already have an account?
            </span>
          </div>

          <button
            type="button"
            className="register-login-button"
            onClick={handleLoginSwitch}
            disabled={isLoading}
          >
            Sign in instead
          </button>
        </div>
      </section>
    </div>
  );
}