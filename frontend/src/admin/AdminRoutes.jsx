import { Routes, Route, Navigate } from "react-router";

import {
  AdminProvider,
  AdminProtectedRoute,
  RoleGuard,
} from "./components/AdminAuth";

import AdminLayout, {
  catalogRoles,
  userRoles,
} from "./components/AdminLayout";

// USER MANAGEMENT

import AllUsers from "./pages/Users/AllUsers.jsx";
import UserDetails from "./pages/Users/UserDetails.jsx";

// PRODUCT MANAGEMENT

import EditProduct from "./pages/EditProduct";
import CreateProduct from "./pages/CreateProduct";

// ADMIN PAGES

import AdminLogin from "./pages/AdminLogin";
import Overview from "./pages/Overview";
import { Management, RecordDetail } from "./pages/Management";
import Inventory from "./pages/Inventory";
import Profile from "./pages/Profile";

// STYLING

import "./styling/Admin.css";

export default function AdminRoutes() {
  return (
    <div className="ad-root">
      <AdminProvider>
        <Routes>

          {/* ADMIN LOGIN */}

          <Route
            path="login"
            element={<AdminLogin />}
          />

          {/* PROTECTED ADMIN ROUTES */}

          <Route element={<AdminProtectedRoute />}>
            <Route element={<AdminLayout />}>

              {/* DEFAULT ROUTE */}

              <Route
                index
                element={<Navigate to="dashboard" replace />}
              />

              {/* DASHBOARD */}

              <Route
                path="dashboard"
                element={<Overview />}
              />

              {/* ================================ */}
              {/* USER MANAGEMENT - REAL BACKEND */}
              {/* ================================ */}

              <Route path="users">

                <Route
                  index
                  element={
                    <RoleGuard allowed={userRoles}>
                      <AllUsers />
                    </RoleGuard>
                  }
                />

                <Route
                  path=":id"
                  element={
                    <RoleGuard allowed={userRoles}>
                      <UserDetails />
                    </RoleGuard>
                  }
                />

              </Route>

              {/* ================================ */}
              {/* PRODUCT MANAGEMENT */}
              {/* ================================ */}

              <Route path="products">

                <Route
                  index
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <Management module="products" />
                    </RoleGuard>
                  }
                />

                <Route
                  path="create"
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <CreateProduct />
                    </RoleGuard>
                  }
                />

                <Route
                  path=":id/edit"
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <EditProduct />
                    </RoleGuard>
                  }
                />

                <Route
                  path=":id"
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <RecordDetail module="products" />
                    </RoleGuard>
                  }
                />

              </Route>

              {/* ================================ */}
              {/* OTHER MANAGEMENT MODULES */}
              {/* ================================ */}

              {[
                "categories",
                "attributes",
                "brands",
              ].map((module) => (
                <Route key={module} path={module}>

                  <Route
                    index
                    element={
                      <RoleGuard allowed={catalogRoles}>
                        <Management
                          key={module}
                          module={module}
                        />
                      </RoleGuard>
                    }
                  />

                  <Route
                    path=":id"
                    element={
                      <RoleGuard allowed={catalogRoles}>
                        <RecordDetail
                          key={module}
                          module={module}
                        />
                      </RoleGuard>
                    }
                  />

                </Route>
              ))}

              {/* INVENTORY */}

              <Route
                path="inventory"
                element={
                  <RoleGuard allowed={catalogRoles}>
                    <Inventory />
                  </RoleGuard>
                }
              />

              {/* ADMIN PROFILE */}

              <Route
                path="profile"
                element={<Profile />}
              />

            </Route>
          </Route>

          {/* FALLBACK ROUTE */}

          <Route
            path="*"
            element={
              <Navigate
                to="/admin/dashboard"
                replace
              />
            }
          />

        </Routes>
      </AdminProvider>
    </div>
  );
}