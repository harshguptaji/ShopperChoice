import { useOutletContext } from 'react-router';
import PurchaseHistory from '../../components/CustomerDashboard/PurchaseHistory';


// Route page: consume shared dashboard data without fetching it again.
export default function PurchaseHistoryPage() {
    const { orders, ...actions } = useOutletContext();
    return <PurchaseHistory orders={orders} {...actions}/>;
}
