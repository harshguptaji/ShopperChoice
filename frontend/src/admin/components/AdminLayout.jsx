// import { useState } from "react";

// import { NavLink, Outlet, useNavigate } from "react-router";

// import {
//   LayoutDashboard,
//   Users,
//   Package,
//   FolderTree,
//   SlidersHorizontal,
//   Tag,
//   Warehouse,
//   UserCircle,
//   Menu,
//   LogOut,
// } from "lucide-react";

// import { useAdmin } from "./AdminAuth";

// // ========================================
// // ROLE CONFIGURATION
// // ========================================

// export const catalogRoles = ["Admin", "SubAdmin", "ProductManager"];

// export const userRoles = ["Admin", "SubAdmin", "UserManager", "SupportManager"];

// // ========================================
// // SIDEBAR NAVIGATION
// // ========================================

// const nav = [
//   ["dashboard", "Overview", LayoutDashboard],

//   ["users", "All Users", Users, userRoles],

//   ["products", "Products", Package, catalogRoles],

//   ["categories", "Categories", FolderTree, catalogRoles],

//   ["attributes", "Attributes", SlidersHorizontal, catalogRoles],

//   ["brands", "Brands", Tag, catalogRoles],

//   ["inventory", "Inventory", Warehouse, catalogRoles],

//   ["profile", "My Profile", UserCircle],
// ];

// // ========================================
// // ADMIN LAYOUT
// // ========================================

// export default function AdminLayout() {
//   const { admin, logout } = useAdmin();

//   const navigate = useNavigate();

//   // ========================================
//   // LOCAL STATE
//   // ========================================

//   const [open, setOpen] = useState(false);

//   const [isLoggingOut, setIsLoggingOut] = useState(false);

//   const [logoutError, setLogoutError] = useState("");

//   // ========================================
//   // ADMIN ROLES
//   // ========================================

//   const adminRoles = Array.isArray(admin?.userRole) ? admin.userRole : [];

//   // ========================================
//   // FILTER SIDEBAR NAVIGATION
//   // ========================================

//   const allowedNavigation = nav.filter(([, , , allowedRoles]) => {
//     if (!allowedRoles) return true;

//     return adminRoles.some((role) => allowedRoles.includes(role));
//   });

//   // ========================================
//   // HANDLE LOGOUT
//   // ========================================

//   const handleLogout = async () => {
//     if (isLoggingOut) return;

//     setLogoutError("");

//     // LOGOUT API NOT INTEGRATED YET

//     if (typeof logout !== "function") {
//       setLogoutError("Logout functionality is not configured yet.");

//       return;
//     }

//     try {
//       setIsLoggingOut(true);

//       await logout();

//       setOpen(false);

//       navigate("/admin/login", {
//         replace: true,
//       });
//     } catch (error) {
//       setLogoutError(
//         typeof error === "string"
//           ? error
//           : error?.message || "Unable to logout",
//       );
//     } finally {
//       setIsLoggingOut(false);
//     }
//   };

//   // ========================================
//   // ADMIN LAYOUT UI
//   // ========================================

//   return (
//     <>
//       {/* ==================================
//           ADMIN HEADER
//       ================================== */}

//       <header className="ad-header">
//         {/* MOBILE MENU BUTTON */}

//         <button
//           type="button"
//           className="ad-menu"
//           aria-expanded={open}
//           aria-controls="admin-sidebar"
//           aria-label="Toggle menu"
//           onClick={() => setOpen((previous) => !previous)}>
//           <Menu />
//         </button>

//         {/* WEBSITE BRAND */}

//         <div className="ad-brand">
//           The<span>Shopers</span>Choice
//         </div>

//         {/* ADMIN ACCOUNT */}

//         <div className="ad-header-account">
//           <span>{admin?.userName || "Admin"}</span>

//           <button type="button" onClick={handleLogout} disabled={isLoggingOut}>
//             <LogOut size={16} />

//             {isLoggingOut ? "Logging out..." : "Logout"}
//           </button>
//         </div>
//       </header>

//       {/* ==================================
//           LOGOUT ERROR
//       ================================== */}

//       {logoutError && (
//         <div
//           role="alert"
//           className="ad-error"
//           style={{
//             padding: "12px 20px",
//           }}>
//           {logoutError}
//         </div>
//       )}

//       {/* ==================================
//           ADMIN WORKSPACE
//       ================================== */}

//       <div className="ad-layout">
//         {/* ==================================
//             SIDEBAR
//         ================================== */}

//         <aside
//           id="admin-sidebar"
//           className={`ad-sidebar ${open ? "open" : ""}`}>
//           <p className="ad-muted">ADMIN WORKSPACE</p>

//           {allowedNavigation.map(([path, label, Icon]) => (
//             <NavLink
//               key={path}
//               to={`/admin/${path}`}
//               onClick={() => setOpen(false)}>
//               <Icon size={19} />

//               {label}
//             </NavLink>
//           ))}
//         </aside>

//         {/* ==================================
//             MAIN PAGE CONTENT
//         ================================== */}

//         <main className="ad-main">
//           <Outlet />
//         </main>
//       </div>
//     </>
//   );
// }

// src/admin/components/AdminLayout.jsx

import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";

import {
  LayoutDashboard,
  Users,
  Package,
  FolderTree,
  SlidersHorizontal,
  Tag,
  Warehouse,
  Star,
  UserCircle,
  Menu,
  LogOut,
} from "lucide-react";

import { useAdmin } from "./AdminAuth";

// ========================================
// ROLE CONFIGURATION
// ========================================

export const catalogRoles = ["Admin", "SubAdmin", "ProductManager"];
export const userRoles = ["Admin", "SubAdmin", "UserManager", "SupportManager"];

// Must match REVIEW_ADMIN_ROLES on the backend.
export const reviewRoles = ["Admin", "SubAdmin"];

// ========================================
// SIDEBAR NAVIGATION
// ========================================

const nav = [
  ["dashboard", "Overview", LayoutDashboard],
  ["users", "All Users", Users, userRoles],
  ["products", "Products", Package, catalogRoles],
  ["categories", "Categories", FolderTree, catalogRoles],
  ["attributes", "Attributes", SlidersHorizontal, catalogRoles],
  ["brands", "Brands", Tag, catalogRoles],
  ["inventory", "Inventory", Warehouse, catalogRoles],
  ["reviews", "Product Reviews", Star, reviewRoles],
  ["profile", "My Profile", UserCircle],
];

// ========================================
// ADMIN LAYOUT
// ========================================

export default function AdminLayout() {
  const { admin, logout } = useAdmin();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const adminRoles = Array.isArray(admin?.userRole) ? admin.userRole : [];

  const allowedNavigation = nav.filter(([, , , allowedRoles]) => {
    if (!allowedRoles) return true;
    return adminRoles.some((role) => allowedRoles.includes(role));
  });

  // HANDLE LOGOUT

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setLogoutError("");

    if (typeof logout !== "function") {
      setLogoutError("Logout functionality is not configured yet.");
      return;
    }

    try {
      setIsLoggingOut(true);
      await logout();
      setOpen(false);
      navigate("/admin/login", { replace: true });
    } catch (error) {
      setLogoutError(
        typeof error === "string"
          ? error
          : error?.message || "Unable to logout",
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <>
      {/* ADMIN HEADER */}
      <header className="ad-header">
        <button
          type="button"
          className="ad-menu"
          aria-expanded={open}
          aria-controls="admin-sidebar"
          aria-label="Toggle menu"
          onClick={() => setOpen((previous) => !previous)}>
          <Menu />
        </button>

        <div className="ad-brand">
          The<span>Shopers</span>Choice
        </div>

        <div className="ad-header-account">
          <span>{admin?.userName || "Admin"}</span>
          <button type="button" onClick={handleLogout} disabled={isLoggingOut}>
            <LogOut size={16} />
            {isLoggingOut ? "Logging out..." : "Logout"}
          </button>
        </div>
      </header>

      {logoutError && (
        <div role="alert" className="ad-error" style={{ padding: "12px 20px" }}>
          {logoutError}
        </div>
      )}

      {/* ADMIN WORKSPACE */}
      <div className="ad-layout">
        <aside
          id="admin-sidebar"
          className={`ad-sidebar ${open ? "open" : ""}`}>
          <p className="ad-muted">ADMIN WORKSPACE</p>

          {allowedNavigation.map(([path, label, Icon]) => (
            <NavLink
              key={path}
              to={`/admin/${path}`}
              onClick={() => setOpen(false)}>
              <Icon size={19} />
              {label}
            </NavLink>
          ))}
        </aside>

        <main className="ad-main">
          <Outlet />
        </main>
      </div>
    </>
  );
}

