import mongoose from "mongoose";
import User, {
  assignableEmployeeRoles,
  isEmployeeRoleSet,
} from "../models/userModel.js";
import { ADMIN_PANEL_ROLES } from "../constants/roles.js";
import { normalizeMobile } from "../utils/normalizeMobile.js";

const managers = ["Admin", "SubAdmin"];
const adminOnly = ["Admin"];
const statuses = ["Active", "Inactive", "Suspended"];
const fields =
  "userName userEmail userMobile userRole userStatus userEmailVerified userMobileVerified createdAt updatedAt";
const allowedFields = fields.split(" ");

// Legacy staff may still have User. Exclude distributors and customer-only accounts.
const staffFilter = () => ({
  userRole: { $in: [...ADMIN_PANEL_ROLES], $nin: ["Distributor"] },
});

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function check(condition, message, status = 400) {
  if (!condition) throw new RequestError(status, message);
}

function publicEmployee(doc) {
  return Object.fromEntries(
    ["_id", ...allowedFields].map((key) => [key, doc[key]]),
  );
}

// Mount only after isAdminAuthenticated and the existing CSRF middleware.
function employeeAction(roles, handler) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      const actor = req.user;
      check(
        actor?._id && Number.isSafeInteger(actor.tokenVersion),
        "Please sign in again",
        401,
      );
      check(
        actor.userStatus === "Active" &&
          Array.isArray(actor.userRole) &&
          actor.userRole.some((role) => roles.includes(role)),
        "Access denied",
        403,
      );
      const result = await handler(req);
      return res.status(result.status || 200).json({
        success: true,
        message: result.message,
        data: result.data,
        ...(result.pagination && { pagination: result.pagination }),
      });
    } catch (error) {
      if (error instanceof RequestError) {
        return res
          .status(error.status)
          .json({ success: false, message: error.message });
      }
      if (error.code === 11000) {
        return res
          .status(409)
          .json({
            success: false,
            message: "Account already exists or a unique field conflicts",
          });
      }
      if (error.name === "ValidationError") {
        return res
          .status(400)
          .json({
            success: false,
            message: "Check employee details and roles",
          });
      }
      console.error("Employee operation failed", error.name, error.code);
      return res
        .status(500)
        .json({
          success: false,
          message: "Unable to complete employee operation",
        });
    }
  };
}

async function recheckActor(actor, roles) {
  const authorized = await User.exists({
    _id: actor._id,
    userStatus: "Active",
    tokenVersion: actor.tokenVersion,
    userRole: { $in: roles },
  });
  check(authorized, "Your permissions changed. Sign in again", 403);
}

function bodyOf(req, keys) {
  const body = req.body;
  check(
    body &&
      typeof body === "object" &&
      !Array.isArray(body) &&
      Object.keys(body).length &&
      Object.keys(body).every((key) => keys.includes(key)),
    "Missing or unsupported employee fields",
  );
  return body;
}

function validName(value) {
  check(
    typeof value === "string" &&
      value.trim().length >= 2 &&
      value.trim().length <= 30,
    "Name must contain 2 to 30 characters",
  );
  return value.trim();
}

function validateRoles(roles) {
  check(
    isEmployeeRoleSet(roles),
    "Choose one or more distinct assignable employee roles",
  );
  return roles;
}

function employeeId(req) {
  const id = req.params.employeeId;
  check(mongoose.isObjectIdOrHexString(id), "Invalid employee ID");
  return id;
}

export const createEmployee = employeeAction(adminOnly, async (req) => {
  const body = bodyOf(req, [
    "userName",
    "userEmail",
    "userMobile",
    "userPassword",
    "confirmPassword",
    "userRole",
  ]);
  const userName = validName(body.userName);
  const userRole = validateRoles(body.userRole);
  const userEmail =
    typeof body.userEmail === "string"
      ? body.userEmail.trim().toLowerCase()
      : "";
  check(
    userEmail.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail),
    "Invalid email",
  );
  let userMobile;
  try {
    userMobile = normalizeMobile(body.userMobile);
  } catch {
    throw new RequestError(400, "Invalid mobile number");
  }
  const { userPassword, confirmPassword } = body;
  check(
    typeof userPassword === "string" &&
      userPassword.length >= 8 &&
      userPassword.trim() &&
      Buffer.byteLength(userPassword, "utf8") <= 72,
    "Password must contain at least 8 characters and at most 72 bytes",
  );
  check(userPassword === confirmPassword, "Passwords do not match");

  // Check all accounts. Never reuse or promote an existing customer.
  const duplicate = await User.exists({ $or: [{ userEmail }, { userMobile }] });
  check(!duplicate, "Email or mobile number already registered", 409);
  await recheckActor(req.user, adminOnly);
  // The User model hashes the password once during save.
  const employee = await User.create({
    userName,
    userEmail,
    userMobile,
    userPassword,
    userRole,
  });
  return {
    status: 201,
    message: "Employee created",
    data: publicEmployee(employee),
  };
});

export const getAllEmployees = employeeAction(managers, async (req) => {
  const {
    search = "",
    role,
    status,
    sort = "latest",
    page = "1",
    limit = "20",
  } = req.query;
  check(
    [page, limit].every((v) => typeof v === "string" && /^[1-9]\d*$/.test(v)) &&
      Number(page) <= 100000 &&
      Number(limit) <= 100,
    "Invalid pagination",
  );
  check(typeof search === "string" && search.length <= 100, "Invalid search");
  check(["latest", "oldest"].includes(sort), "Invalid sort");
  const filter = staffFilter();
  if (role !== undefined && role !== "") {
    check(ADMIN_PANEL_ROLES.includes(role), "Invalid employee role");
    filter.userRole.$in = [role];
  }
  if (status !== undefined && status !== "") {
    check(statuses.includes(status), "Invalid status");
    filter.userStatus = status;
  }
  if (search.trim()) {
    const term = new RegExp(
      search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i",
    );
    filter.$or = [
      { userName: term },
      { userEmail: term },
      { userMobile: term },
    ];
  }
  const direction = sort === "latest" ? -1 : 1;
  const currentPage = Number(page);
  const size = Number(limit);
  const [items, totalEmployees] = await Promise.all([
    User.find(filter)
      .select(fields)
      .sort({ createdAt: direction, _id: direction })
      .skip((currentPage - 1) * size)
      .limit(size)
      .lean(),
    User.countDocuments(filter),
  ]);
  const totalPages = Math.ceil(totalEmployees / size);
  return {
    message: "Employees fetched",
    data: items,
    pagination: {
      currentPage,
      limit: size,
      totalEmployees,
      totalPages,
      hasNextPage: currentPage < totalPages,
      hasPreviousPage: currentPage > 1,
    },
  };
});

export const getEmployeeById = employeeAction(managers, async (req) => {
  const data = await User.findOne({ _id: employeeId(req), ...staffFilter() })
    .select(fields)
    .lean();
  check(data, "Employee not found", 404);
  return { message: "Employee details fetched", data };
});

async function writableTarget(req) {
  const id = employeeId(req);
  const target = await User.findOne({ _id: id, ...staffFilter() })
    .select("userRole updatedAt +tokenVersion")
    .lean();
  check(target, "Employee not found", 404);
  check(
    String(target._id) !== String(req.user._id),
    "You cannot modify your own account here",
    403,
  );
  check(
    !target.userRole.includes("Admin"),
    "Admin accounts are protected",
    403,
  );
  check(
    target.userRole.some((role) => assignableEmployeeRoles.includes(role)),
    "Employee role is unsupported",
    409,
  );
  check(
    Number.isSafeInteger(target.tokenVersion) &&
      target.tokenVersion >= 0 &&
      target.tokenVersion < Number.MAX_SAFE_INTEGER,
    "Invalid employee session version",
    409,
  );
  // Recheck roles and version in the write itself to guard against concurrent edits.
  return {
    _id: target._id,
    userRole: target.userRole,
    tokenVersion: target.tokenVersion,
    updatedAt: target.updatedAt,
  };
}

async function updateEmployee(req, changes, roles) {
  const filter = await writableTarget(req);
  await recheckActor(req.user, roles);
  const update = { $set: changes };
  if (changes.userRole || changes.userStatus) update.$inc = { tokenVersion: 1 };
  const data = await User.findOneAndUpdate(filter, update, {
    returnDocument: "after",
    runValidators: true,
  })
    .select(fields)
    .lean();
  check(data, "Employee changed. Reload and try again", 409);
  return { message: "Employee updated", data };
}

// Contact changes require their own verified flow. Never bypass OTP here.
export const editEmployeeById = employeeAction(managers, async (req) => {
  const body = bodyOf(req, ["userName", "userStatus"]);
  const changes = {};
  if (Object.hasOwn(body, "userName"))
    changes.userName = validName(body.userName);
  if (Object.hasOwn(body, "userStatus")) {
    check(statuses.includes(body.userStatus), "Invalid employee status");
    changes.userStatus = body.userStatus;
  }
  return updateEmployee(req, changes, managers);
});

export const editEmployeeRoleByAdmin = employeeAction(
  adminOnly,
  async (req) => {
    const body = bodyOf(req, ["userRole"]);
    return updateEmployee(
      req,
      { userRole: validateRoles(body.userRole) },
      adminOnly,
    );
  },
);

export const deleteEmployeeById = employeeAction(adminOnly, async (req) => {
  const filter = await writableTarget(req);
  await recheckActor(req.user, adminOnly);
  const result = await User.deleteOne(filter);
  check(
    result.deletedCount === 1,
    "Employee changed. Reload and try again",
    409,
  );
  return { message: "Employee permanently deleted", data: { _id: filter._id } };
});
