import adminApi from "../auth/adminAuthAPI";

// ==================================================
// ERROR MESSAGE HELPER
// ==================================================

const getErrorMessage = (error) => {
  return (
    error.response?.data?.message ||
    error.message ||
    "Something went wrong"
  );
};

// ==================================================
// COMMON API ERROR HANDLER
// ==================================================

const handleAPIError = (error) => {
  const apiError = new Error(getErrorMessage(error));

  apiError.status = error.response?.status;
  apiError.code = error.response?.data?.code;

  throw apiError;
};

// ==================================================
// GET ALL USERS
// ==================================================

export const getAllUsersAPI = async (filters = {}) => {
  try {
    const params = Object.fromEntries(
      Object.entries(filters).filter(
        ([, value]) =>
          value !== "" &&
          value !== undefined &&
          value !== null
      )
    );

    const response = await adminApi.get("/users", {
      params,
    });

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==================================================
// GET USER BY ID
// ==================================================

export const getUserByIdAPI = async (userId) => {
  try {
    if (!userId) {
      throw new Error("User ID is required");
    }

    const response = await adminApi.get(
      `/users/${encodeURIComponent(userId)}`
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==================================================
// EDIT USER BY ID
// ==================================================

export const editUserByIdAPI = async (userId, userData) => {
  try {
    if (!userId) {
      throw new Error("User ID is required");
    }

    const response = await adminApi.patch(
      `/users/${encodeURIComponent(userId)}`,
      userData
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==================================================
// SEND EMAIL CHANGE OTP
// ==================================================

export const sendEmailChangeOTPAPI = async (
  userId,
  newEmail
) => {
  try {
    if (!userId) {
      throw new Error("User ID is required");
    }

    const response = await adminApi.post(
      `/users/${encodeURIComponent(userId)}/email/otp/send`,
      {
        newEmail,
      }
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==================================================
// VERIFY OTP AND UPDATE EMAIL
// ==================================================

export const editEmailByAdminAPI = async (
  userId,
  emailData
) => {
  try {
    if (!userId) {
      throw new Error("User ID is required");
    }

    const {
      newEmail,
      otp,
      challengeId,
      adminPassword,
    } = emailData;

    const response = await adminApi.patch(
      `/users/${encodeURIComponent(userId)}/email`,
      {
        newEmail,
        otp,
        challengeId,
        adminPassword,
      }
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==================================================
// SEND MOBILE CHANGE OTP
// ==================================================

export const sendMobileChangeOTPAPI = async (
  userId,
  newMobile
) => {
  try {
    if (!userId) {
      throw new Error("User ID is required");
    }

    const response = await adminApi.post(
      `/users/${encodeURIComponent(userId)}/mobile/otp/send`,
      {
        newMobile,
      }
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==================================================
// VERIFY OTP AND UPDATE MOBILE
// ==================================================

export const editMobileByAdminAPI = async (
  userId,
  mobileData
) => {
  try {
    if (!userId) {
      throw new Error("User ID is required");
    }

    const {
      newMobile,
      otp,
      challengeId,
      adminPassword,
    } = mobileData;

    const response = await adminApi.patch(
      `/users/${encodeURIComponent(userId)}/mobile`,
      {
        newMobile,
        otp,
        challengeId,
        adminPassword,
      }
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};

// ==================================================
// EDIT USER ROLES BY ADMIN
// ==================================================

export const editUserRoleByAdminAPI = async (
  userId,
  roleData
) => {
  try {
    if (!userId) {
      throw new Error("User ID is required");
    }

    const { userRole, adminPassword } = roleData;

    const response = await adminApi.patch(
      `/users/${encodeURIComponent(userId)}/roles`,
      {
        userRole,
        adminPassword,
      }
    );

    return response.data;
  } catch (error) {
    handleAPIError(error);
  }
};