import { useState, useEffect } from "react";
import { NavLink, useLocation } from "react-router";
import { LayoutDashboard, ShoppingBag, UserRound, ShieldCheck, LockKeyhole, Coins, LogOut, Menu, ChevronDown, ChevronUp } from "lucide-react";

// Shared desktop and mobile account navigation.
const links = [
  ["/profile", "Overview", LayoutDashboard],
  ["/profile/purchase-history", "Purchase History", ShoppingBag],
  ["/profile/personal-information", "Personal Information", UserRound],
  ["/profile/verification", "Account Verification", ShieldCheck],
  ["/profile/security", "Password & Security", LockKeyhole],
  ["/profile/coins-referral", "Coins & Referral", Coins],
];

export default function DashboardSidebar({ user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  // Close mobile navigation after route changes, including browser back/forward.
  useEffect(() => { setMenuOpen(false); }, [pathname]);

  const initials = (user.userName || "User").trim().split(/\s+/)
    .slice(0, 2).map(name => name[0]).join("").toUpperCase();

  return (
    <aside className="cd-sidebar">
      {/* Account identity */}
      <div className="cd-person">
        <span className="cd-avatar">{initials}</span>
        <div><strong>{user.userName}</strong><div className="cd-muted">Choice Member</div></div>
      </div>

      {/* Mobile-only menu toggle; desktop navigation remains visible. */}
      <button type="button" className="cd-menu-toggle" aria-expanded={menuOpen}
        aria-controls="cd-account-navigation" onClick={() => setMenuOpen(open => !open)}>
        <span><Menu size={20} /> Account Menu</span>
        {menuOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
      </button>

      {/* React Router handles navigation and active route highlighting. */}
      <nav id="cd-account-navigation" aria-label="My account" className={menuOpen ? "cd-menu-open" : ""}>
        {links.map(([path, label, Icon]) => (
          <NavLink key={path} to={path} end={path === "/profile"}
            className={({ isActive }) => isActive ? "active" : ""}
            onClick={() => setMenuOpen(false)}>
            <Icon size={19} /> {label}
          </NavLink>
        ))}
        <button type="button" className="cd-danger" onClick={() => { setMenuOpen(false); onLogout(); }}>
          <LogOut size={19} /> Log out
        </button>
      </nav>
    </aside>
  );
}
