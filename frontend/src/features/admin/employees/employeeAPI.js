// frontend/src/features/admin/employees/employeeAPI.js
import adminApi from "../auth/adminAuthAPI.js";

const endpoint = "/employees";

function employeePath(employeeId) {
  if (typeof employeeId !== "string" || !/^[a-f\d]{24}$/i.test(employeeId)) {
    throw new Error("Invalid employee ID");
  }
  return endpoint + "/" + employeeId;
}

async function request(config) {
  try {
    const response = await adminApi.request(config);
    if (response.data?.success !== true) {
      throw new Error(response.data?.message || "Unexpected employee response");
    }
    // Keep the full envelope, including list pagination.
    return response.data;
  } catch (error) {
    if (error.code === "ERR_CANCELED") throw error;
    const body = error.response?.data;
    const apiError = new Error(
      body?.message || error.message || "Employee request failed",
    );
    apiError.status = error.response?.status ?? null;
    apiError.code = body?.code || error.code || null;
    apiError.errors = Array.isArray(body?.errors) ? body.errors : [];
    throw apiError;
  }
}

// List and details — Admin and SubAdmin
export async function getAllEmployeesAPI(filters = {}, { signal } = {}) {
  const params = {};
  for (const key of ["page", "limit", "search", "role", "status", "sort"]) {
    const value = filters[key];
    if (value !== undefined && value !== null && value !== "") {
      params[key] = value;
    }
  }
  return request({ method: "get", url: endpoint, params, signal });
}

export async function getEmployeeByIdAPI(employeeId, { signal } = {}) {
  return request({ method: "get", url: employeePath(employeeId), signal });
}

// Create — Admin only. The server validates the role list and hashes the password.
export async function createEmployeeAPI({
  userName,
  userEmail,
  userMobile,
  userPassword,
  confirmPassword,
  userRole,
}) {
  return request({
    method: "post",
    url: endpoint,
    data: {
      userName,
      userEmail,
      userMobile,
      userPassword,
      confirmPassword,
      userRole,
    },
  });
}

// Name and status — Admin and SubAdmin
export async function editEmployeeAPI(employeeId, changes) {
  const data = {};
  for (const key of ["userName", "userStatus"]) {
    if (changes?.[key] !== undefined) data[key] = changes[key];
  }
  if (!Object.keys(data).length) throw new Error("Provide a name or status");
  return request({ method: "patch", url: employeePath(employeeId), data });
}

export async function updateEmployeeStatusAPI(employeeId, userStatus) {
  return editEmployeeAPI(employeeId, { userStatus });
}

// Role assignment and permanent deletion — Admin only
export async function updateEmployeeRolesAPI(employeeId, userRole) {
  return request({
    method: "patch",
    url: employeePath(employeeId) + "/roles",
    data: { userRole },
  });
}

export async function deleteEmployeeAPI(employeeId) {
  return request({ method: "delete", url: employeePath(employeeId) });
}
