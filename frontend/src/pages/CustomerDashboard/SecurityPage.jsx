import { useOutletContext } from 'react-router';
import ChangePassword from '../../components/CustomerDashboard/ChangePassword';

// Route page: consume shared dashboard data without fetching it again.
export default function SecurityPage() {
    const { busy, onSavePassword } = useOutletContext();
    return <ChangePassword busy={busy} onSave={onSavePassword}/>;
}
