import { useEffect, useState } from "react";

import {
  Link,
  Routes,
  Route,
  Outlet,
  Navigate,
  useNavigate,
} from "react-router";

import { useDispatch, useSelector } from "react-redux";

import { logoutUser, getCurrentUser } from "../features/auth/authSlice";

import { customerDashboardService as api } from "../services/customerDashboardService";

import DashboardSidebar from "../components/CustomerDashboard/DashboardSidebar";
import OrderTracking from "../components/CustomerDashboard/OrderTracking";
import OrderPriceSummary from "../components/CustomerDashboard/OrderPriceSummary";
import { OrderItem } from "../components/CustomerDashboard/OrderCard";
import DashboardModal from "../components/CustomerDashboard/DashboardModal";

import OverviewPage from "./CustomerDashboard/OverviewPage";
import PurchaseHistoryPage from "./CustomerDashboard/PurchaseHistoryPage";
import PersonalInformationPage from "./CustomerDashboard/PersonalInformationPage";
import AccountVerificationPage from "./CustomerDashboard/AccountVerificationPage";
import SecurityPage from "./CustomerDashboard/SecurityPage";
import CoinsReferralPage from "./CustomerDashboard/CoinsReferralPage";
import OrderDetailsPage from "./CustomerDashboard/OrderDetailsPage";

import "../styling/CustomerDashboard.css";

// =============================================
// DASHBOARD ROUTES
// =============================================

const paths = {
  overview: "/profile",
  orders: "/profile/purchase-history",
  profile: "/profile/personal-information",
  verify: "/profile/verification",
  security: "/profile/security",
  coins: "/profile/coins-referral",
};

// =============================================
// CUSTOMER DASHBOARD
// =============================================

export default function CustomerDashboard() {
  const dispatch = useDispatch();
  const routerNavigate = useNavigate();

  // ===========================================
  // AUTHENTICATED USER FROM REDUX
  // ===========================================

  const {
    user,
    isAuthenticated,
    isAuthChecked,
    isSessionLoading,
    isLoggingOut,
    sessionError,
  } = useSelector((state) => state.auth);

  // ===========================================
  // LOCAL DASHBOARD STATE
  // ===========================================

  const [orders, setOrders] = useState([]);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [logoutError, setLogoutError] = useState("");

  // ===========================================
  // LOAD SAMPLE ORDERS TEMPORARILY
  // ===========================================

  useEffect(() => {
    if (!isAuthenticated || !user?._id) {
      setOrders([]);
      setLoading(false);
      return;
    }

    let live = true;

    setLoading(true);
    setOrders([]);
    setError("");

    api
      .getOrders()
      .then((response) => {
        if (!live) return;

        if (!response.success) {
          throw new Error(response.message || "Unable to load orders");
        }

        setOrders(response.data || []);
      })
      .catch((error) => {
        if (live) {
          setError(error.message);
        }
      })
      .finally(() => {
        if (live) {
          setLoading(false);
        }
      });

    return () => {
      live = false;
    };
  }, [isAuthenticated, user?._id]);

  // ===========================================
  // TEMPORARILY DISABLED ACCOUNT MUTATIONS
  // ===========================================

  async function pendingIntegration() {
    setError("");
    setMessage("");

    setError("This functionality will be available after API integration.");

    return false;
  }

  // ===========================================
  // DASHBOARD NAVIGATION
  // ===========================================

  function navigate(page) {
    if (!paths[page]) return;

    routerNavigate(paths[page]);

    setError("");
    setMessage("");
  }

  // ===========================================
  // ORDER ACTIONS
  // ===========================================

  const actions = {
    onDetails: (order) =>
      routerNavigate(paths.orders + "/" + encodeURIComponent(order._id)),

    onInvoice: (order) =>
      setModal({
        type: "invoice",
        order,
      }),

    onTrack: (order) =>
      setModal({
        type: "track",
        order,
      }),
  };

  // ===========================================
  // OPEN LOGOUT CONFIRMATION
  // ===========================================

  const openLogoutModal = () => {
    setLogoutError("");

    setModal({
      type: "logout",
    });
  };

  // ===========================================
  // ACTUAL LOGOUT
  // ===========================================

  const handleLogout = async () => {
    if (isLoggingOut) return;

    setLogoutError("");

    try {
      await dispatch(logoutUser()).unwrap();

      setModal(null);
      setOrders([]);
      setError("");
      setMessage("");

      routerNavigate("/", {
        replace: true,
      });
    } catch (error) {
      setLogoutError(
        typeof error === "string"
          ? error
          : error?.message || "Logout failed. Please try again.",
      );
    }
  };

  // ===========================================
  // CLOSE MODAL
  // ===========================================

  const closeModal = () => {
    if (isLoggingOut) return;

    setModal(null);
    setLogoutError("");
  };

  // ===========================================
  // WAIT FOR INITIAL AUTHENTICATION CHECK
  // ===========================================

  if (!isAuthChecked || isSessionLoading) {
    return (
      <div className="customer-dashboard">
        <div className="cd-container">
          <section className="cd-card">
            <p>Loading your account...</p>
          </section>
        </div>
      </div>
    );
  }

  // ===========================================
  // SESSION CHECK FAILED
  // ===========================================

  if (sessionError && !isAuthenticated) {
    return (
      <div className="customer-dashboard">
        <div className="cd-container">
          <section className="cd-card">
            <p className="cd-error" role="alert">
              {sessionError}
            </p>

            <button
              type="button"
              className="cd-primary"
              onClick={() => dispatch(getCurrentUser())}>
              Try again
            </button>
          </section>
        </div>
      </div>
    );
  }

  // ===========================================
  // PROTECT CUSTOMER DASHBOARD
  // ===========================================

  if (!isAuthenticated || !user) {
    return <Navigate to="/" replace />;
  }

  // ===========================================
  // DASHBOARD UI
  // ===========================================

  return (
    <div className="customer-dashboard">
      {/* Temporary sample order notice */}

      {/* <div className="cd-preview">
        PREVIEW MODE · Purchase history contains sample data
      </div> */}

      <div className="cd-container">
        {/* Breadcrumb */}

        <div className="cd-row cd-breadcrumb">
          <span>Home / My Account</span>

          <Link to="/">Continue shopping →</Link>
        </div>

        <div className="cd-layout">
          {/* Dashboard sidebar */}

          <DashboardSidebar user={user} onLogout={openLogoutModal} />

          {/* Main dashboard content */}

          <main className="cd-main">
            {error && (
              <p role="alert" className="cd-error">
                {error}
              </p>
            )}

            {message && (
              <p role="status" className="cd-notice">
                {message}
              </p>
            )}

            {loading ? (
              <p>Loading dashboard...</p>
            ) : (
              <Routes>
                <Route
                  element={
                    <Outlet
                      context={{
                        user,
                        orders,
                        busy,

                        onNavigate: navigate,

                        ...actions,

                        onSaveProfile: pendingIntegration,

                        onSend: pendingIntegration,

                        onVerify: pendingIntegration,

                        onSavePassword: pendingIntegration,
                      }}
                    />
                  }>
                  <Route index element={<OverviewPage />} />

                  <Route
                    path="purchase-history"
                    element={<PurchaseHistoryPage />}
                  />

                  <Route
                    path="purchase-history/:orderId"
                    element={<OrderDetailsPage />}
                  />

                  <Route
                    path="personal-information"
                    element={<PersonalInformationPage />}
                  />

                  <Route
                    path="verification"
                    element={<AccountVerificationPage />}
                  />

                  <Route path="security" element={<SecurityPage />} />

                  <Route
                    path="coins-referral"
                    element={<CoinsReferralPage />}
                  />

                  <Route
                    path="*"
                    element={<Navigate to="/profile" replace />}
                  />
                </Route>
              </Routes>
            )}
          </main>
        </div>
      </div>

      {/* Dashboard modals */}

      {modal && (
        <DashboardModal
          title={
            modal.type === "invoice"
              ? "Sample invoice"
              : modal.type === "track"
                ? "Track shipment"
                : "Log out?"
          }
          onClose={closeModal}>
          {modal.type === "invoice" ? (
            <>
              <p>Demo invoice — not a tax document.</p>

              {modal.order.items.map((item, index) => (
                <OrderItem key={index} item={item} />
              ))}

              <OrderPriceSummary order={modal.order} />
            </>
          ) : modal.type === "track" ? (
            <OrderTracking order={modal.order} />
          ) : (
            <>
              <p>Are you sure you want to log out of your account?</p>

              {logoutError && (
                <p className="cd-error" role="alert">
                  {logoutError}
                </p>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  flexWrap: "wrap",
                  gap: "12px",
                  marginTop: "20px",
                }}>
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isLoggingOut}
                  style={{
                    padding: "12px 20px",
                    border: "1px solid #e5e5e5",
                    borderRadius: "6px",
                    background: "#ffffff",
                    color: "#333333",
                    cursor: isLoggingOut ? "not-allowed" : "pointer",
                  }}>
                  Cancel
                </button>

                <button
                  type="button"
                  className="cd-primary"
                  disabled={isLoggingOut}
                  onClick={handleLogout}
                  aria-busy={isLoggingOut}>
                  {isLoggingOut ? "Signing out..." : "Confirm logout"}
                </button>
              </div>
            </>
          )}
        </DashboardModal>
      )}
    </div>
  );
}
