import { useEffect } from "react";

import {
  useDispatch,
  useSelector,
} from "react-redux";

import {
  Navigate,
  Outlet,
} from "react-router";

import {
  adminLogin,
  getCurrentAdmin,
} from "../../features/admin/auth/adminAuthSlice";

// ADMIN DASHBOARD ROLES

const ADMIN_PANEL_ROLES = [
  "Admin",
  "SubAdmin",
  "Financial",
  "OrderManager",
  "ProductManager",
  "UserManager",
  "DistributorManager",
  "SupportManager",
];

// ADMIN AUTH HOOK

export const useAdmin = () => {
  const dispatch = useDispatch();

  const {
    admin,
    isAuthenticated,
    isAuthChecked,
    isLoading,
    isSessionLoading,
    error,
    sessionError,
    successMessage,
  } = useSelector((state) => state.adminAuth);

  const login = async (loginData) => {
    return dispatch(adminLogin(loginData)).unwrap();
  };

  return {
    admin,
    isAuthenticated,
    isAuthChecked,
    isSessionLoading,
    loading: isLoading,
    error,
    sessionError,
    successMessage,
    login,
  };
};

// ADMIN PROVIDER

export function AdminProvider({ children }) {
  const dispatch = useDispatch();

  const {
    isAuthChecked,
    isSessionLoading,
    isLoading,
    sessionError,
  } = useSelector((state) => state.adminAuth);

  // RESTORE ADMIN SESSION ON PAGE LOAD

  useEffect(() => {
    if (!isAuthChecked) {
      dispatch(getCurrentAdmin());
    }
  }, [dispatch, isAuthChecked]);

  // WAIT FOR AUTHENTICATION CHECK

  if (
    !isAuthChecked ||
    isSessionLoading
  ) {
    return (
      <div className="ad-center">
        <div className="ad-session-loader">
          <div className="ad-session-spinner" />

          <h3>Verifying your session</h3>

          <p>Please wait...</p>
        </div>
      </div>
    );
  }

  // TEMPORARY NETWORK OR SERVER ERROR

  if (sessionError) {
    return (
      <div className="ad-center">
        <div className="ad-session-loader">
          <h3>Unable to verify your session</h3>

          <p>{sessionError}</p>

          <button
            type="button"
            className="ad-button"
            disabled={isLoading || isSessionLoading}
            onClick={() =>
              dispatch(getCurrentAdmin())
            }
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return children;
}

// PROTECTED ADMIN ROUTE

export function AdminProtectedRoute() {
  const {
    admin,
    isAuthenticated,
    isAuthChecked,
    isSessionLoading,
  } = useAdmin();

  if (!isAuthChecked || isSessionLoading) {
    return (
      <div className="ad-center">
        Verifying admin session...
      </div>
    );
  }

  const hasDashboardAccess =
    Array.isArray(admin?.userRole) &&
    admin.userRole.some((role) =>
      ADMIN_PANEL_ROLES.includes(role)
    );

  if (!isAuthenticated || !hasDashboardAccess) {
    return (
      <Navigate
        to="/admin/login"
        replace
      />
    );
  }

  return <Outlet />;
}

// ROLE-BASED ROUTE PROTECTION

export function RoleGuard({
  allowed = [],
  children,
}) {
  const {
    admin,
    isAuthenticated,
    isAuthChecked,
    isSessionLoading,
  } = useAdmin();

  if (!isAuthChecked || isSessionLoading) {
    return (
      <div className="ad-center">
        Checking permissions...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/admin/login"
        replace
      />
    );
  }

  const hasPermission =
    Array.isArray(admin?.userRole) &&
    admin.userRole.some((role) =>
      allowed.includes(role)
    );

  if (!hasPermission) {
    return (
      <div className="ad-center">
        <div>
          <h2>Access Denied</h2>

          <p>
            You do not have permission to
            access this page.
          </p>
        </div>
      </div>
    );
  }

  return children ?? <Outlet />;
}