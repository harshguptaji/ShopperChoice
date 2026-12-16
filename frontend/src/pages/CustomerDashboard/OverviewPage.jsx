import { useOutletContext } from "react-router";
import Overview from "../../components/CustomerDashboard/Overview";

// Route page: consume shared dashboard data without fetching it again.
export default function OverviewPage() {
  const { user, orders, onNavigate, ...actions } = useOutletContext();
  return (
    <Overview
      user={user}
      orders={orders}
      onNavigate={onNavigate}
      {...actions}
    />
  );
}
