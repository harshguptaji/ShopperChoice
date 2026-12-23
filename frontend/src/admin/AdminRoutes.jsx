
// import { Routes, Route, Navigate } from "react-router";

// import {
//   AdminProvider,
//   AdminProtectedRoute,
//   RoleGuard,
// } from "./components/AdminAuth";

// import AdminLayout, {
//   catalogRoles,
//   userRoles,
// } from "./components/AdminLayout";

// // ==========================================
// // USER MANAGEMENT
// // ==========================================

// import AllUsers from "./pages/Users/AllUsers.jsx";
// import UserDetails from "./pages/Users/UserDetails.jsx";

// // ==========================================
// // ATTRIBUTE MANAGEMENT
// // ==========================================

// import AllAttributes from "./pages/Attributes/AllAttributes";
// import CreateAttribute from "./pages/Attributes/CreateAttribute";
// import AttributeDetails from "./pages/Attributes/AttributeDetails";

// // ==========================================
// // CATEGORY MANAGEMENT
// // ==========================================

// import AllCategories from "./pages/Categories/AllCategories";
// import CreateCategory from "./pages/Categories/CreateCategory";
// import CategoryDetails from "./pages/Categories/CategoryDetails";

// // ==========================================
// // BRAND MANAGEMENT
// // ==========================================

// import AllBrands from "./pages/Brands/AllBrands";
// import CreateBrand from "./pages/Brands/CreateBrand";
// import BrandDetails from "./pages/Brands/BrandDetails";

// // ==========================================
// // PRODUCT MANAGEMENT - REAL BACKEND
// // ==========================================

// import AllProducts from "./pages/Products/AllProducts";
// import CreateProduct from "./pages/Products/CreateProduct";
// import ProductDetails from "./pages/Products/ProductDetails";
// import EditProduct from "./pages/Products/EditProduct";

// // ==========================================
// // INVENTORY MANAGEMENT - REAL BACKEND
// // ==========================================

// import AllInventory from "./pages/Inventory/AllInventory";
// import InventoryHistory from "./pages/Inventory/InventoryHistory";

// // ==========================================
// // ADMIN PAGES
// // ==========================================

// import AdminLogin from "./pages/AdminLogin";
// import Overview from "./pages/Overview";
// import Profile from "./pages/Profile";

// // ==========================================
// // STYLING
// // ==========================================

// import "./styling/Admin.css";

// // ==========================================
// // ATTRIBUTE MANAGEMENT ROLES
// // ==========================================

// const attributeRoles = [
//   "Admin",
//   "SubAdmin",
//   "ProductManager",
// ];

// // ==========================================
// // CATEGORY MANAGEMENT ROLES
// // ==========================================

// const categoryRoles = [
//   "Admin",
//   "SubAdmin",
//   "ProductManager",
// ];

// // ==========================================
// // ADMIN ROUTES
// // ==========================================

// export default function AdminRoutes() {
//   return (
//     <div className="ad-root">
//       <AdminProvider>
//         <Routes>

//           {/* ADMIN LOGIN */}

//           <Route
//             path="login"
//             element={<AdminLogin />}
//           />

//           {/* PROTECTED ADMIN ROUTES */}

//           <Route element={<AdminProtectedRoute />}>
//             <Route element={<AdminLayout />}>

//               {/* DEFAULT ROUTE */}

//               <Route
//                 index
//                 element={
//                   <Navigate to="dashboard" replace />
//                 }
//               />

//               {/* DASHBOARD */}

//               <Route
//                 path="dashboard"
//                 element={<Overview />}
//               />

//               {/* ================================ */}
//               {/* USER MANAGEMENT - REAL BACKEND */}
//               {/* ================================ */}

//               <Route path="users">

//                 <Route
//                   index
//                   element={
//                     <RoleGuard allowed={userRoles}>
//                       <AllUsers />
//                     </RoleGuard>
//                   }
//                 />

//                 <Route
//                   path=":id"
//                   element={
//                     <RoleGuard allowed={userRoles}>
//                       <UserDetails />
//                     </RoleGuard>
//                   }
//                 />

//               </Route>

//               {/* ================================ */}
//               {/* ATTRIBUTE MANAGEMENT - REAL BACKEND */}
//               {/* ================================ */}

//               <Route path="attributes">

//                 <Route
//                   index
//                   element={
//                     <RoleGuard allowed={attributeRoles}>
//                       <AllAttributes />
//                     </RoleGuard>
//                   }
//                 />

//                 <Route
//                   path="create"
//                   element={
//                     <RoleGuard allowed={attributeRoles}>
//                       <CreateAttribute />
//                     </RoleGuard>
//                   }
//                 />

//                 <Route
//                   path=":id"
//                   element={
//                     <RoleGuard allowed={attributeRoles}>
//                       <AttributeDetails />
//                     </RoleGuard>
//                   }
//                 />

//               </Route>

//               {/* ================================ */}
//               {/* CATEGORY MANAGEMENT - REAL BACKEND */}
//               {/* ================================ */}

//               <Route path="categories">

//                 <Route
//                   index
//                   element={
//                     <RoleGuard allowed={categoryRoles}>
//                       <AllCategories />
//                     </RoleGuard>
//                   }
//                 />

//                 <Route
//                   path="create"
//                   element={
//                     <RoleGuard allowed={categoryRoles}>
//                       <CreateCategory />
//                     </RoleGuard>
//                   }
//                 />

//                 <Route
//                   path=":id"
//                   element={
//                     <RoleGuard allowed={categoryRoles}>
//                       <CategoryDetails />
//                     </RoleGuard>
//                   }
//                 />

//               </Route>

//               {/* ================================ */}
//               {/* BRAND MANAGEMENT - REAL BACKEND */}
//               {/* ================================ */}

//               <Route path="brands">

//                 <Route
//                   index
//                   element={
//                     <RoleGuard allowed={catalogRoles}>
//                       <AllBrands />
//                     </RoleGuard>
//                   }
//                 />

//                 <Route
//                   path="create"
//                   element={
//                     <RoleGuard allowed={catalogRoles}>
//                       <CreateBrand />
//                     </RoleGuard>
//                   }
//                 />

//                 <Route
//                   path=":id"
//                   element={
//                     <RoleGuard allowed={catalogRoles}>
//                       <BrandDetails />
//                     </RoleGuard>
//                   }
//                 />

//               </Route>

//               {/* ================================ */}
//               {/* PRODUCT MANAGEMENT - REAL BACKEND */}
//               {/* ================================ */}

//               <Route path="products">

//                 {/* ALL PRODUCTS */}

//                 <Route
//                   index
//                   element={
//                     <RoleGuard allowed={catalogRoles}>
//                       <AllProducts />
//                     </RoleGuard>
//                   }
//                 />

//                 {/* CREATE PRODUCT */}

//                 <Route
//                   path="create"
//                   element={
//                     <RoleGuard allowed={catalogRoles}>
//                       <CreateProduct />
//                     </RoleGuard>
//                   }
//                 />

//                 {/* EDIT PRODUCT */}

//                 <Route
//                   path=":id/edit"
//                   element={
//                     <RoleGuard allowed={catalogRoles}>
//                       <EditProduct />
//                     </RoleGuard>
//                   }
//                 />

//                 {/* PRODUCT DETAILS */}

//                 <Route
//                   path=":id"
//                   element={
//                     <RoleGuard allowed={catalogRoles}>
//                       <ProductDetails />
//                     </RoleGuard>
//                   }
//                 />

//               </Route>

//               {/* ================================ */}
//               {/* INVENTORY MANAGEMENT - REAL BACKEND */}
//               {/* ================================ */}

//               <Route path="inventory">

//                 {/* ALL INVENTORY */}

//                 <Route
//                   index
//                   element={
//                     <RoleGuard allowed={catalogRoles}>
//                       <AllInventory />
//                     </RoleGuard>
//                   }
//                 />

//                 {/* INVENTORY TRANSACTION HISTORY */}

//                 <Route
//                   path="history"
//                   element={
//                     <RoleGuard allowed={catalogRoles}>
//                       <InventoryHistory />
//                     </RoleGuard>
//                   }
//                 />

//               </Route>

//               {/* ADMIN PROFILE */}

//               <Route
//                 path="profile"
//                 element={<Profile />}
//               />

//             </Route>
//           </Route>

//           {/* FALLBACK ROUTE */}

//           <Route
//             path="*"
//             element={
//               <Navigate
//                 to="/admin/dashboard"
//                 replace
//               />
//             }
//           />

//         </Routes>
//       </AdminProvider>
//     </div>
//   );
// }



// src/admin/AdminRoutes.jsx

import { Routes, Route, Navigate } from "react-router";

import {
  AdminProvider,
  AdminProtectedRoute,
  RoleGuard,
} from "./components/AdminAuth";

import AdminLayout, {
  catalogRoles,
  userRoles,
  reviewRoles,
} from "./components/AdminLayout";

// ==========================================
// USER MANAGEMENT
// ==========================================

import AllUsers from "./pages/Users/AllUsers.jsx";
import UserDetails from "./pages/Users/UserDetails.jsx";

// ==========================================
// ATTRIBUTE MANAGEMENT
// ==========================================

import AllAttributes from "./pages/Attributes/AllAttributes";
import CreateAttribute from "./pages/Attributes/CreateAttribute";
import AttributeDetails from "./pages/Attributes/AttributeDetails";

// ==========================================
// CATEGORY MANAGEMENT
// ==========================================

import AllCategories from "./pages/Categories/AllCategories";
import CreateCategory from "./pages/Categories/CreateCategory";
import CategoryDetails from "./pages/Categories/CategoryDetails";

// ==========================================
// BRAND MANAGEMENT
// ==========================================

import AllBrands from "./pages/Brands/AllBrands";
import CreateBrand from "./pages/Brands/CreateBrand";
import BrandDetails from "./pages/Brands/BrandDetails";

// ==========================================
// PRODUCT MANAGEMENT - REAL BACKEND
// ==========================================

import AllProducts from "./pages/Products/AllProducts";
import CreateProduct from "./pages/Products/CreateProduct";
import ProductDetails from "./pages/Products/ProductDetails";
import EditProduct from "./pages/Products/EditProduct";

// ==========================================
// INVENTORY MANAGEMENT - REAL BACKEND
// ==========================================

import AllInventory from "./pages/Inventory/AllInventory";
import InventoryHistory from "./pages/Inventory/InventoryHistory";

// ==========================================
// REVIEW MANAGEMENT - REAL BACKEND
// ==========================================

import AllReviews from "./pages/Reviews/AllReviews";

// ==========================================
// ADMIN PAGES
// ==========================================

import AdminLogin from "./pages/AdminLogin";
import Overview from "./pages/Overview";
import Profile from "./pages/Profile";

// ==========================================
// STYLING
// ==========================================

import "./styling/Admin.css";

// ==========================================
// ATTRIBUTE MANAGEMENT ROLES
// ==========================================

const attributeRoles = [
  "Admin",
  "SubAdmin",
  "ProductManager",
];

// ==========================================
// CATEGORY MANAGEMENT ROLES
// ==========================================

const categoryRoles = [
  "Admin",
  "SubAdmin",
  "ProductManager",
];

// ==========================================
// ADMIN ROUTES
// ==========================================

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
                element={
                  <Navigate to="dashboard" replace />
                }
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
              {/* ATTRIBUTE MANAGEMENT - REAL BACKEND */}
              {/* ================================ */}

              <Route path="attributes">

                <Route
                  index
                  element={
                    <RoleGuard allowed={attributeRoles}>
                      <AllAttributes />
                    </RoleGuard>
                  }
                />

                <Route
                  path="create"
                  element={
                    <RoleGuard allowed={attributeRoles}>
                      <CreateAttribute />
                    </RoleGuard>
                  }
                />

                <Route
                  path=":id"
                  element={
                    <RoleGuard allowed={attributeRoles}>
                      <AttributeDetails />
                    </RoleGuard>
                  }
                />

              </Route>

              {/* ================================ */}
              {/* CATEGORY MANAGEMENT - REAL BACKEND */}
              {/* ================================ */}

              <Route path="categories">

                <Route
                  index
                  element={
                    <RoleGuard allowed={categoryRoles}>
                      <AllCategories />
                    </RoleGuard>
                  }
                />

                <Route
                  path="create"
                  element={
                    <RoleGuard allowed={categoryRoles}>
                      <CreateCategory />
                    </RoleGuard>
                  }
                />

                <Route
                  path=":id"
                  element={
                    <RoleGuard allowed={categoryRoles}>
                      <CategoryDetails />
                    </RoleGuard>
                  }
                />

              </Route>

              {/* ================================ */}
              {/* BRAND MANAGEMENT - REAL BACKEND */}
              {/* ================================ */}

              <Route path="brands">

                <Route
                  index
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <AllBrands />
                    </RoleGuard>
                  }
                />

                <Route
                  path="create"
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <CreateBrand />
                    </RoleGuard>
                  }
                />

                <Route
                  path=":id"
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <BrandDetails />
                    </RoleGuard>
                  }
                />

              </Route>

              {/* ================================ */}
              {/* PRODUCT MANAGEMENT - REAL BACKEND */}
              {/* ================================ */}

              <Route path="products">

                {/* ALL PRODUCTS */}

                <Route
                  index
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <AllProducts />
                    </RoleGuard>
                  }
                />

                {/* CREATE PRODUCT */}

                <Route
                  path="create"
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <CreateProduct />
                    </RoleGuard>
                  }
                />

                {/* EDIT PRODUCT */}

                <Route
                  path=":id/edit"
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <EditProduct />
                    </RoleGuard>
                  }
                />

                {/* PRODUCT DETAILS */}

                <Route
                  path=":id"
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <ProductDetails />
                    </RoleGuard>
                  }
                />

              </Route>

              {/* ================================ */}
              {/* INVENTORY MANAGEMENT - REAL BACKEND */}
              {/* ================================ */}

              <Route path="inventory">

                {/* ALL INVENTORY */}

                <Route
                  index
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <AllInventory />
                    </RoleGuard>
                  }
                />

                {/* INVENTORY TRANSACTION HISTORY */}

                <Route
                  path="history"
                  element={
                    <RoleGuard allowed={catalogRoles}>
                      <InventoryHistory />
                    </RoleGuard>
                  }
                />

              </Route>

              {/* ================================ */}
              {/* REVIEW MANAGEMENT - REAL BACKEND */}
              {/* ================================ */}

              <Route
                path="reviews"
                element={
                  <RoleGuard allowed={reviewRoles}>
                    <AllReviews />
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
