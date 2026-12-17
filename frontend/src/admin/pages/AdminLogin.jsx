import { useState } from "react";
import { Navigate } from "react-router";
import { LockKeyhole, Eye, EyeOff } from "lucide-react";
import { useDispatch } from "react-redux";

import { useAdmin } from "../components/AdminAuth";

import {
  clearAdminAuthError,
} from "../../features/admin/auth/adminAuthSlice";

export default function AdminLogin() {
  const dispatch = useDispatch();

  const {
    admin,
    login,
    isAuthenticated,
    loading,
    error,
  } = useAdmin();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);

  // REDIRECT AUTHENTICATED ADMIN

  if (isAuthenticated && admin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  // HANDLE EMAIL CHANGE

  function handleEmailChange(e) {
    setEmail(e.target.value);

    if (error) {
      dispatch(clearAdminAuthError());
    }
  }

  // HANDLE PASSWORD CHANGE

  function handlePasswordChange(e) {
    setPassword(e.target.value);

    if (error) {
      dispatch(clearAdminAuthError());
    }
  }

  // HANDLE ADMIN LOGIN

  async function submit(e) {
    e.preventDefault();

    if (loading) return;

    try {
      await login({
        userEmail: email.trim().toLowerCase(),
        userPassword: password,
      });
    } catch {
      // Login errors are handled by adminAuthSlice.
    }
  }

  return (
    <main className="ad-login-page">
      <div className="ad-login-wrap">
        <div className="ad-brand">
          The<span>Shopers</span>Choice
        </div>

        <p className="ad-center-text ad-muted">
          ADMINISTRATION PORTAL
        </p>

        <form
          className="ad-card ad-login-card"
          onSubmit={submit}
          aria-busy={loading}
        >
          <div className="ad-lock">
            <LockKeyhole />
          </div>

          <h1>Admin Sign In</h1>

          <p className="ad-muted ad-center-text">
            Authorized personnel only
          </p>

          {/* EMAIL ADDRESS */}

          <label>
            Email address

            <input
              type="email"
              autoComplete="username"
              placeholder="Enter your email address"
              required
              maxLength={254}
              value={email}
              disabled={loading}
              onChange={handleEmailChange}
            />
          </label>

          {/* PASSWORD */}

          <label>
            Password

            <div className="ad-password">
              <input
                type={show ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                required
                value={password}
                disabled={loading}
                onChange={handlePasswordChange}
              />

              <button
                type="button"
                aria-label={
                  show ? "Hide password" : "Show password"
                }
                onClick={() => setShow((prev) => !prev)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>

          {/* ERROR MESSAGE */}

          {error && (
            <p role="alert" className="ad-error">
              {error}
            </p>
          )}

          {/* LOGIN BUTTON */}

          <button
            type="submit"
            className="ad-primary ad-full"
            disabled={
              loading ||
              !email.trim() ||
              !password
            }
          >
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>

        <p className="ad-muted ad-center-text">
          © {new Date().getFullYear()} The Shopper’s Choice
        </p>
      </div>
    </main>
  );
}