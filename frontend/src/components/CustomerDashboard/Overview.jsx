// Account summary and recent purchase shortcuts.
import OrderCard from "./OrderCard";

export default function Overview({ user, orders, onNavigate, ...actions }) {
  return (
    <>
      <h1>My Account</h1>
      <p className="cd-muted">Manage your account and purchases.</p>
      <section className="cd-hero">
        <span className="cd-status delivered">{user.userStatus}</span>
        <h2>Welcome, {user.userName.split(" ")[0]}!</h2>
        <button className="cd-primary" onClick={() => onNavigate("profile")}>
          Edit profile
        </button>
      </section>
      <div className="cd-grid">
        {[
          ["Total orders", orders.length, "orders"],
          [
            "Verified contacts",
            `${+user.userEmailVerified + +user.userMobileVerified}/2`,
            "verify",
          ],
          ["Available coins", user.userCoin, "coins"],
        ].map(([label, value, id]) => (
          <div className="cd-card" key={id}>
            {label}
            <div className="cd-number">{value}</div>
            <button className="cd-link" onClick={() => onNavigate(id)}>
              View details →
            </button>
          </div>
        ))}
      </div>
      <div className="cd-row">
        <h2>Recent purchases</h2>
        <button className="cd-link" onClick={() => onNavigate("orders")}>
          View all
        </button>
      </div>
      {orders.slice(0, 2).map((order) => (
        <OrderCard key={order._id} order={order} {...actions} />
      ))}
    </>
  );
}
