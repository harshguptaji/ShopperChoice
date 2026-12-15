import { useOutletContext } from 'react-router';
import PersonalInformation from '../../components/CustomerDashboard/PersonalInformation';

// Route page: consume shared dashboard data without fetching it again.
export default function PersonalInformationPage() {
    const { user, busy, onSaveProfile } = useOutletContext();
    return <PersonalInformation user={user} busy={busy} onSave={onSaveProfile}/>;
}
