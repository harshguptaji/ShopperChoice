import { Router } from "express";
import { isAdminAuthenticated } from "../middleware/adminAuth.js";
import { authorizeRoles } from "../middleware/auth.js";
import { csrfProtection } from "../middleware/csrf.js";
import { uploadSingleImage } from "../middleware/uploadMiddleware.js";
import { publicBanners, adminBanners, saveBanner } from "../controllers/bannerController.js";

const router = Router();
const upload = uploadSingleImage("banner", "image");
router.get("/banners", publicBanners);
router.use("/admin/banners", isAdminAuthenticated, authorizeRoles("Admin", "SubAdmin"), csrfProtection);
router.get("/admin/banners", adminBanners);
router.post("/admin/banners", upload, saveBanner);
router.patch("/admin/banners/:id", upload, saveBanner);
router.delete("/admin/banners/:id", saveBanner);
export default router;
