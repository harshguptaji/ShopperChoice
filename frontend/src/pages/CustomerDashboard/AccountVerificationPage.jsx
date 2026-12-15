import { useOutletContext } from "react-router";
import AccountVerification from "../../components/CustomerDashboard/AccountVerification";
// Route page: consume shared dashboard data without fetching it again.
export default function AccountVerificationPage() {
  const { user, busy, onSend, onVerify } = useOutletContext();
  return (
    <AccountVerification
      user={user}
      busy={busy}
      onSend={onSend}
      onVerify={onVerify}
    />
  );
}
