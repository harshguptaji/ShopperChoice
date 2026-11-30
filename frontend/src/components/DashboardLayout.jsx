import { Link } from "react-router";
import { Bell, CircleDollarSign, Headphones, LayoutDashboard, LogOut, Package, Search, ShieldCheck } from "lucide-react";
import { customer } from "../data/customerData";

const menu = [
  ["overview", "Overview", LayoutDashboard],
  ["orders", "Orders & Tracking", Package],
  ["coins", "Coins & Referrals", CircleDollarSign],
  ["support", "Support Request", Headphones],
  ["profile", "Profile & Security", ShieldCheck],
];

export default function DashboardLayout({ activeSection, onSectionChange, onLogout, children }) {
  return <main className="customer-dashboard">
    {/* <header className="dashboard-header">
      <Link to="/" className="dashboard-logo">The<strong>Shopers</strong>Choice</Link>
      <label className="dashboard-search"><Search size={18}/><input placeholder="Search your orders" /></label>
      <button className="notification-button" aria-label="Notifications"><Bell size={19}/><b>2</b></button>
      <Link className="store-link" to="/products">Continue shopping ↗</Link>
    </header> */}
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <div className="sidebar-user"><div>{customer.initials}</div><span><strong>{customer.name}</strong><small>Choice Member</small></span></div>
        <nav>{menu.map(([id,label,Icon]) => <button key={id} className={activeSection===id?"active":""} onClick={()=>onSectionChange(id)}><Icon size={18}/><span>{label}</span></button>)}</nav>
        <div className="sidebar-help"><b>Need assistance?</b><p>Create a support request and our team will help you.</p><button onClick={()=>onSectionChange("support")}>Get support</button></div>
        <button className="sidebar-logout" onClick={onLogout}><LogOut size={18}/>Log out</button>
      </aside>
      <section className="dashboard-content">{children}</section>
    </div>
  </main>;
}
