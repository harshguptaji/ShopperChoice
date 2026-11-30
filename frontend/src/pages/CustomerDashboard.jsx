import { useState } from "react";
import DashboardLayout from "../components/DashboardLayout";
import SectionHeader from "../components/SectionHeader";
import Overview from "../components/Overview";
import OrdersSection from "../components/OrdersSection";
import CoinsSection from "../components/CoinsSection";
import SupportSection from "../components/SupportSection";
import ProfileSecurity from "../components/ProfileSecurity";
import LogoutModal from "../components/LogoutModal";
import "../styling/CustomerDashboard.css";
import Topnavbar from "../components/Topnavbar";
import Navbar from "../components/Navbar";
import NavbarCategory from "../components/NavbarCategory";
import Footer from "../components/Footer";

const titles = {
  overview: "Overview",
  orders: "Orders & Tracking",
  coins: "Coins & Referrals",
  support: "Support Request",
  profile: "Profile & Security",
};

export default function CustomerDashboard() {
  const [section, setSection] = useState("overview");
  const [message, setMessage] = useState("");
  const [logoutOpen, setLogoutOpen] = useState(false);
  const showMessage = (text) => {
    setMessage(text);
    window.setTimeout(() => setMessage(""), 2000);
  };
  const content = {
    overview: <Overview onNavigate={setSection} showMessage={showMessage} />,
    orders: <OrdersSection showMessage={showMessage} />,
    coins: <CoinsSection showMessage={showMessage} />,
    support: <SupportSection showMessage={showMessage} />,
    profile: (
      <ProfileSecurity
        showMessage={showMessage}
        onLogout={() => setLogoutOpen(true)}
      />
    ),
  };
  return (
    <>
      <Topnavbar/>
      <Navbar/>
      <NavbarCategory/>
      <DashboardLayout
        activeSection={section}
        onSectionChange={setSection}
        onLogout={() => setLogoutOpen(true)}>
        <SectionHeader title={titles[section]} />
        {content[section]}
        {message && <div className="dashboard-toast">✓ {message}</div>}
        {logoutOpen && (
          <LogoutModal
            onClose={() => setLogoutOpen(false)}
            onConfirm={() => {
              setLogoutOpen(false);
              showMessage("Connect logout to your API");
            }}
          />
        )}
    </DashboardLayout>
    <Footer/>
    </>
    
  );
}
