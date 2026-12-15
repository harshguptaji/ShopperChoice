import {
  Link,
  useOutletContext,
  useParams,
  useNavigate,
} from "react-router";

import OrderDetails from "../../components/CustomerDashboard/OrderDetails";

export default function OrderDetailsPage() {
  const navigate = useNavigate();

  // Get order ID from the current URL
  const { orderId } = useParams();

  // Get shared dashboard data and handlers
  const {
    orders = [],
    onInvoice,
    onTrack,
  } = useOutletContext();

  // Find the selected order using its database ID
  const order = orders.find(
    (item) => String(item._id) === String(orderId)
  );

  // Handle invalid or unavailable orders
  if (!order) {
    return (
      <section className="cd-card">
        <h1>Order not found</h1>

        <p>
          The requested order could not be found.
        </p>

        <Link to="/profile/purchase-history">
          Back to Purchase History
        </Link>
      </section>
    );
  }

  // Render the selected order details
  return (
    <OrderDetails
      order={order}
      onBack={() => navigate("/profile/purchase-history")}
      onInvoice={onInvoice}
      onTrack={onTrack}
    />
  );
}