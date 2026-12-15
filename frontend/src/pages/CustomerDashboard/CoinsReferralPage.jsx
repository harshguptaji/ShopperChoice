import { useOutletContext } from "react-router";
import CoinsSection from "../../components/CustomerDashboard/CoinsSection";

// Route page: consume shared dashboard data without fetching it again.
export default function CoinsReferralPage() {
  const { user } = useOutletContext();
  return <CoinsSection user={user} />;
}
