import express from "express";
import { csrfProtection } from "../middleware/csrf.js";
import { isAdminAuthenticated } from "../middleware/adminAuth.js";
import { authorizeRoles } from "../middleware/auth.js";
import { adminRoleUpdateLimiter } from "../middleware/adminRoleRateLimit.js";
import {
  createEmployee,
  getAllEmployees,
  getEmployeeById,
  editEmployeeById,
  editEmployeeRoleByAdmin,
  deleteEmployeeById,
} from "../controllers/employeeController.js";

const router = express.Router();
const managers = authorizeRoles("Admin", "SubAdmin");
const adminOnly = authorizeRoles("Admin");

router.use(csrfProtection, isAdminAuthenticated);

router.get("/", managers, getAllEmployees);
router.post("/", adminOnly, createEmployee);
router.get("/:employeeId", managers, getEmployeeById);
router.patch("/:employeeId", managers, editEmployeeById);
router.patch(
  "/:employeeId/roles",
  adminOnly,
  adminRoleUpdateLimiter,
  editEmployeeRoleByAdmin,
);
router.delete("/:employeeId", adminOnly, deleteEmployeeById);

export default router;
