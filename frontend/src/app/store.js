import {configureStore} from "@reduxjs/toolkit";
import authReducer from "../features/auth/authSlice";
import adminAuthReducer from "../features/admin/auth/adminAuthSlice";
import adminUserReducer from "../features/admin/users/adminUserSlice";
import adminAttributeReducer from "../features/admin/attributes/adminAttributeSlice";

export const store = configureStore({
    reducer: {
        auth: authReducer,
        adminAuth: adminAuthReducer,
        adminUsers: adminUserReducer,
        adminAttribute: adminAttributeReducer,
    },
});