import express from "express";

import {registerUser,loginUser, logoutUser, getMe} from "../controllers/userController.js";

import { csrfProtection } from "../middleware/csrf.js";
import { isAuthenticated } from "../middleware/auth.js";

const router = express.Router();

// Public Routes
router.post("/register", csrfProtection, registerUser);
router.post("/login", csrfProtection, loginUser);
router.post("/logout", csrfProtection, isAuthenticated, logoutUser);
router.get("/me",csrfProtection, isAuthenticated, getMe);

export default router;