import {
  createAsyncThunk,
  createSlice,
} from "@reduxjs/toolkit";

import {
  getAllUsersAPI,
  getUserByIdAPI,
  editUserByIdAPI,
} from "./adminUserAPI";

// ========================================
// GET ALL USERS
// ========================================

export const getAllUsers = createAsyncThunk(
  "adminUsers/getAllUsers",

  async (filters, { rejectWithValue }) => {
    try {
      const response = await getAllUsersAPI(filters);

      if (!response.success) {
        return rejectWithValue(
          response.message || "Failed to fetch users"
        );
      }

      return response;
    } catch (error) {
      return rejectWithValue(
        error.message || "Failed to fetch users"
      );
    }
  }
);

// ========================================
// GET USER BY ID
// ========================================

export const getUserById = createAsyncThunk(
  "adminUsers/getUserById",

  async (userId, { rejectWithValue }) => {
    try {
      if (!userId) {
        return rejectWithValue("User ID is required");
      }

      const response = await getUserByIdAPI(userId);

      if (!response.success || !response.data) {
        return rejectWithValue(
          response.message || "Failed to fetch user details"
        );
      }

      return response;
    } catch (error) {
      return rejectWithValue(
        error.message || "Failed to fetch user details"
      );
    }
  }
);

// ========================================
// EDIT USER BY ID
// ========================================

export const editUserById = createAsyncThunk(
  "adminUsers/editUserById",

  async ({ userId, userData }, { rejectWithValue }) => {
    try {
      if (!userId) {
        return rejectWithValue("User ID is required");
      }

      const response = await editUserByIdAPI(
        userId,
        userData
      );

      if (!response.success || !response.data) {
        return rejectWithValue(
          response.message || "Failed to update user"
        );
      }

      return response;
    } catch (error) {
      return rejectWithValue(
        error.message || "Failed to update user"
      );
    }
  },

  {
    condition: ({ userId }, { getState }) => {
      const state = getState().adminUsers;

      return (
        !state.isUpdatingUser &&
        !state.isUserDetailsLoading &&
        state.selectedUser?._id === userId
      );
    },
  }
);

// ========================================
// INITIAL STATE
// ========================================

const initialState = {
  // ALL USERS

  users: [],

  pagination: {
    totalUsers: 0,
    totalPages: 0,
    currentPage: 1,
    limit: 20,
    hasNextPage: false,
    hasPreviousPage: false,
  },

  isLoading: false,
  error: null,
  currentRequestId: null,

  // USER DETAILS

  selectedUser: null,
  isUserDetailsLoading: false,
  userDetailsError: null,
  userDetailsRequestId: null,

  // UPDATE USER

  isUpdatingUser: false,
  updateUserError: null,
  updateUserMessage: null,
  updateUserRequestId: null,
};

// ========================================
// COMMON USER UPDATE HELPER
// ========================================

const mergeUpdatedUser = (state, updatedUser) => {
  if (!updatedUser?._id) return;

  // UPDATE SELECTED USER

  if (state.selectedUser?._id === updatedUser._id) {
    state.selectedUser = {
      ...state.selectedUser,
      ...updatedUser,
    };
  }

  // UPDATE USER IN EXISTING USERS LIST

  const userIndex = state.users.findIndex(
    (user) => user._id === updatedUser._id
  );

  if (userIndex !== -1) {
    state.users[userIndex] = {
      ...state.users[userIndex],
      ...updatedUser,
    };
  }
};

// ========================================
// ADMIN USER SLICE
// ========================================

const adminUserSlice = createSlice({
  name: "adminUsers",

  initialState,

  reducers: {
    // ========================================
    // CLEAR ERRORS
    // ========================================

    clearAdminUserError: (state) => {
      state.error = null;
    },

    clearUserDetailsError: (state) => {
      state.userDetailsError = null;
    },

    // ========================================
    // CLEAR SELECTED USER
    // ========================================

    clearSelectedUser: (state) => {
      state.selectedUser = null;
      state.isUserDetailsLoading = false;
      state.userDetailsError = null;
      state.userDetailsRequestId = null;

      state.updateUserError = null;
      state.updateUserMessage = null;
    },

    // ========================================
    // CLEAR UPDATE USER STATE
    // ========================================

    clearUpdateUserState: (state) => {
      if (state.isUpdatingUser) return;

      state.updateUserError = null;
      state.updateUserMessage = null;
    },

    // ========================================
    // APPLY VERIFIED CONTACT UPDATE
    // ========================================

    applyContactUpdate: (state, action) => {
      const { data, message } = action.payload || {};

      if (!data?._id) return;

      // ONLY ACCEPT CONTACT-RELATED FIELDS

      const updatedUser = {
        _id: data._id,
      };

      const allowedFields = [
        "userEmail",
        "userMobile",
        "userEmailVerified",
        "userMobileVerified",
        "updatedAt",
      ];

      allowedFields.forEach((field) => {
        if (data[field] !== undefined) {
          updatedUser[field] = data[field];
        }
      });

      // UPDATE SELECTED USER AND USERS LIST

      mergeUpdatedUser(state, updatedUser);

      // DISPLAY SUCCESS MESSAGE FOR CURRENT USER

      if (state.selectedUser?._id === updatedUser._id) {
        state.updateUserError = null;

        state.updateUserMessage =
          message ||
          "Contact information updated successfully";
      }
    },

    // ========================================
    // APPLY USER ROLE UPDATE
    // ========================================

    applyRoleUpdate: (state, action) => {
      const { data, message } = action.payload || {};

      // VALIDATE RESPONSE DATA

      if (
        !data?._id ||
        !Array.isArray(data.userRole) ||
        !data.userRole.every(
          (role) => typeof role === "string"
        )
      ) {
        return;
      }

      // ONLY ACCEPT ROLE-RELATED FIELDS

      const updatedUser = {
        _id: data._id,
        userRole: [...data.userRole],
      };

      // UPDATE LAST MODIFIED DATE

      if (data.updatedAt !== undefined) {
        updatedUser.updatedAt = data.updatedAt;
      }

      // UPDATE SELECTED USER AND USERS LIST

      mergeUpdatedUser(state, updatedUser);

      // DISPLAY SUCCESS MESSAGE FOR CURRENT USER

      if (state.selectedUser?._id === updatedUser._id) {
        state.updateUserError = null;

        state.updateUserMessage =
          message || "User roles updated successfully";
      }
    },

    // ========================================
    // RESET ADMIN USERS STATE
    // ========================================

    clearAdminUsers: () => initialState,
  },

  extraReducers: (builder) => {
    builder

      // ========================================
      // GET ALL USERS
      // ========================================

      .addCase(getAllUsers.pending, (state, action) => {
        state.isLoading = true;
        state.error = null;
        state.currentRequestId = action.meta.requestId;
      })

      .addCase(getAllUsers.fulfilled, (state, action) => {
        if (
          state.currentRequestId !== action.meta.requestId
        ) {
          return;
        }

        state.isLoading = false;
        state.users = action.payload.data;
        state.pagination = action.payload.pagination;
        state.error = null;
        state.currentRequestId = null;
      })

      .addCase(getAllUsers.rejected, (state, action) => {
        if (
          state.currentRequestId !== action.meta.requestId
        ) {
          return;
        }

        state.isLoading = false;
        state.currentRequestId = null;

        state.error =
          action.payload || "Failed to fetch users";
      })

      // ========================================
      // GET USER BY ID
      // ========================================

      .addCase(getUserById.pending, (state, action) => {
        state.isUserDetailsLoading = true;
        state.userDetailsError = null;
        state.selectedUser = null;

        state.userDetailsRequestId =
          action.meta.requestId;
      })

      .addCase(getUserById.fulfilled, (state, action) => {
        if (
          state.userDetailsRequestId !==
          action.meta.requestId
        ) {
          return;
        }

        state.isUserDetailsLoading = false;
        state.selectedUser = action.payload.data;
        state.userDetailsError = null;
        state.userDetailsRequestId = null;
      })

      .addCase(getUserById.rejected, (state, action) => {
        if (
          state.userDetailsRequestId !==
          action.meta.requestId
        ) {
          return;
        }

        state.isUserDetailsLoading = false;
        state.selectedUser = null;
        state.userDetailsRequestId = null;

        if (action.meta.aborted) {
          state.userDetailsError = null;
          return;
        }

        state.userDetailsError =
          action.payload || "Failed to fetch user details";
      })

      // ========================================
      // EDIT USER BY ID
      // ========================================

      .addCase(editUserById.pending, (state, action) => {
        state.isUpdatingUser = true;
        state.updateUserError = null;
        state.updateUserMessage = null;

        state.updateUserRequestId =
          action.meta.requestId;
      })

      .addCase(editUserById.fulfilled, (state, action) => {
        if (
          state.updateUserRequestId !==
          action.meta.requestId
        ) {
          return;
        }

        const updatedUser = action.payload.data;

        state.isUpdatingUser = false;
        state.updateUserError = null;
        state.updateUserRequestId = null;

        // UPDATE SELECTED USER AND USERS LIST

        mergeUpdatedUser(state, updatedUser);

        if (
          state.selectedUser?._id === updatedUser._id
        ) {
          state.updateUserMessage =
            action.payload.message ||
            "User information updated successfully";
        }
      })

      .addCase(editUserById.rejected, (state, action) => {
        if (
          state.updateUserRequestId !==
          action.meta.requestId
        ) {
          return;
        }

        state.isUpdatingUser = false;
        state.updateUserRequestId = null;

        if (
          state.selectedUser?._id ===
          action.meta.arg.userId
        ) {
          state.updateUserError =
            action.payload || "Failed to update user";
        }
      });
  },
});

// ========================================
// EXPORT ACTIONS
// ========================================

export const {
  clearAdminUserError,
  clearUserDetailsError,
  clearSelectedUser,
  clearUpdateUserState,
  applyContactUpdate,
  applyRoleUpdate,
  clearAdminUsers,
} = adminUserSlice.actions;

export default adminUserSlice.reducer;