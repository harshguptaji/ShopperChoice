import express from "express";

import {
    registerUser,
    loginUser
} from "../controllers/userController.js";

import { csrfProtection } from "../middleware/csrf.js";

const router = express.Router();

// Public Routes
router.post("/register", csrfProtection, registerUser);
router.post("/login", csrfProtection, loginUser);

export default router;