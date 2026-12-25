import {configureStore} from "@reduxjs/toolkit";
import authReducer from "../features/auth/authSlice";
import adminAuthReducer from "../features/admin/auth/adminAuthSlice";
import adminUserReducer from "../features/admin/users/adminUserSlice";
import adminAttributeReducer from "../features/admin/attributes/adminAttributeSlice";
import adminCategoryReducer from "../features/admin/categories/adminCategorySlice";
import adminBrandReducer from "../features/admin/brands/adminBrandSlice";
import adminProductReducer from "../features/admin/products/adminProductSlice";
import adminInventoryReducer from "../features/admin/inventory/adminInventorySlice";
import customerProductReducer from "../features/products/customerProductSlice";
import customerReviewReducer from "../features/reviews/customerReviewSlice";
import adminReviewReducer from "../features/admin/review/adminReviewSlice";
import shoppingCartReducer from "../features/cart/cartSlice";
import wishlistReducer, { startWishlist } from "../features/wishlist/wishlistSlice";
import adminBannerReducer from "../features/admin/banners/adminBannerSlice";
import bannerReducer from "../features/banners/bannerSlice";
import employeeReducer from "../features/admin/employees/employeeSlice";

export const store = configureStore({
    reducer: {
        auth: authReducer,
        wishlist: wishlistReducer,
        adminAuth: adminAuthReducer,
        adminUsers: adminUserReducer,
        adminAttribute: adminAttributeReducer,
        adminCategory: adminCategoryReducer,
        adminBrand: adminBrandReducer,
        adminProduct: adminProductReducer,
        adminInventory: adminInventoryReducer,
        adminBanner: adminBannerReducer,
        customerProducts: customerProductReducer,
        customerReviews: customerReviewReducer,
        adminReviews: adminReviewReducer,
        cart: shoppingCartReducer,
        banners: bannerReducer,
        adminEmployees: employeeReducer,
    },
});

const stopWishlist = startWishlist(store);
if (import.meta.hot) import.meta.hot.dispose(stopWishlist);