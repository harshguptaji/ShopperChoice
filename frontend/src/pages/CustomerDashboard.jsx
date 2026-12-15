import { useEffect, useState } from "react";
import {
  Link,
  Routes,
  Route,
  Outlet,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router";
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
// Central route mapping shared by sidebar and overview shortcuts.
const paths = {
  overview: "/profile",
  orders: "/profile/purchase-history",
  profile: "/profile/personal-information",
  verify: "/profile/verification",
  security: "/profile/security",
  coins: "/profile/coins-referral",
};
// Shared dashboard shell: fetch mock data once and coordinate mutations and dialogs.
export default function CustomerDashboard() {
  const [user, setUser] = useState(null),
    [orders, setOrders] = useState([]),
    [modal, setModal] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true),
    [signedOut, setSignedOut] = useState(false);
  const routerNavigate = useNavigate();
  const { pathname } = useLocation();
  const page =
    Object.keys(paths)
      .filter((key) => key !== "overview")
      .find(
        (key) =>
          pathname === paths[key] || pathname.startsWith(paths[key] + "/"),
      ) || "overview";
  // Initial load: ignore stale responses after unmount.
  useEffect(() => {
    let live = true;
    Promise.all([api.getProfile(), api.getOrders()])
      .then(([u, o]) => {
        if (live) {
          setUser(u.data);
          setOrders(o.data);
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);
  // Shared mutation handler: normalize success, loading and error state.
  async function run(fn, update = false) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await fn();
      if (!r.success) throw new Error(r.message || "Request failed");
      if (update) setUser(r.data);
      setMessage(r.data?.message || "Updated in preview");
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  // Navigate using real URLs so browser history and deep links work.
  function navigate(p) {
    routerNavigate(paths[p]);
    setError("");
    setMessage("");
  }
  const actions = {
    onDetails: (o) =>
      routerNavigate(paths.orders + "/" + encodeURIComponent(o._id)),
    onInvoice: (o) => setModal({ type: "invoice", order: o }),
    onTrack: (o) => setModal({ type: "track", order: o }),
  };
  return (
    <div className="customer-dashboard">
      <div className="cd-preview">
        DEMO MODE · Sample account and purchase data
      </div>
      <div className="cd-container">
        <div className="cd-row cd-breadcrumb">
          <span>Home / My Account</span>
          <Link to="/">Continue shopping →</Link>
        </div>
        {loading ? (
          <p>Loading account…</p>
        ) : signedOut ? (
          <section className="cd-card">
            <h1>Signed out of preview</h1>
            <Link to="/">Return home</Link>
          </section>
        ) : !user ? (
          <p role="alert">{error || "Account unavailable"}</p>
        ) : (
          <div className="cd-layout">
            <DashboardSidebar
              user={user}
              page={page}
              onNavigate={navigate}
              onLogout={() => setModal({ type: "logout" })}
            />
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
                        onSaveProfile: (v) =>
                          run(() => api.updateProfile(v), true),
                        onSend: (c) => run(() => api.sendOTP(c)),
                        onVerify: (c, o) =>
                          run(() => api.verifyOTP(c, o), true),
                        onSavePassword: (v) => run(() => api.changePassword(v)),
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
            </main>
          </div>
        )}
      </div>
      {modal && (
        <DashboardModal
          title={
            modal.type === "invoice"
              ? "Sample invoice"
              : modal.type === "track"
                ? "Track shipment"
                : "Log out?"
          }
          onClose={() => setModal(null)}>
          {modal.type === "invoice" ? (
            <>
              <p>Demo invoice — not a tax document.</p>
              {modal.order.items.map((i, n) => (
                <OrderItem key={n} item={i} />
              ))}
              <OrderPriceSummary order={modal.order} />
            </>
          ) : modal.type === "track" ? (
            <OrderTracking order={modal.order} />
          ) : (
            <>
              <p>End your preview session?</p>
              <button
                className="cd-primary"
                disabled={busy}
                onClick={async () => {
                  if (await run(() => api.logout())) {
                    setSignedOut(true);
                    setModal(null);
                  }
                }}>
                Confirm logout
              </button>
            </>
          )}
        </DashboardModal>
      )}
    </div>
  );
}
