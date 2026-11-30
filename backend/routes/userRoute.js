import express from "express";
import { registerUser, loginUser, getCurrentUser } from "../controllers/userController.js";
import { isAuthenticated } from "../middleware/auth.js"

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/me", isAuthenticated, getCurrentUser);



export default router;