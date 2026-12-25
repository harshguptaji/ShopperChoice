
import "dotenv/config";

import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

import { connect_db } from "./db.js";

// ==========================================
// ROUTE IMPORTS
// ==========================================

import userRoutes from "./routes/userRoute.js";
import adminRoutes from "./routes/adminRoute.js";
import attributeRoute from "./routes/attributeRoute.js";
import categoryRoute from "./routes/categoryRoute.js";
import brandRoute from "./routes/brandRoute.js";
import productRoute from "./routes/productRoute.js";
import adminInventoryRoute from "./routes/adminInventoryRoute.js";
import customerProductRoute from "./routes/customerProductRoute.js";
import adminReviewRoute from "./routes/adminReviewRoute.js";
import reviewRoute from "./routes/reviewRoute.js";
import wishlistRoute from "./routes/wishlistRoute.js";
import cartRoute from "./routes/cartRoute.js";
import bannerRoute from "./routes/bannerRoute.js";
import employeeRoutes from "./routes/employeeRoute.js";

// ==========================================
// EXPRESS INITIALIZATION
// ==========================================

const app = express();

const PORT = process.env.PORT || 5000;

const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://localhost:5173";

// ==========================================
// GLOBAL MIDDLEWARE
// ==========================================

app.use(
  cors({
    origin: FRONTEND_URL,
    credentials: true,
  }),
);

app.use(express.json({ limit: "1mb" }));

app.use(cookieParser());

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/user", userRoutes);

app.use("/api/admin", adminRoutes);

app.use("/api/admin/attributes", attributeRoute);

app.use("/api/admin/categories", categoryRoute);

app.use("/api/admin/brands", brandRoute);

app.use("/api/admin/products", productRoute);

app.use("/api/admin/inventory", adminInventoryRoute);

app.use("/api/products", customerProductRoute);

app.use("/api/admin/reviews", adminReviewRoute);

app.use("/api/admin/employees", employeeRoutes);

app.use("/api/reviews", reviewRoute);

app.use("/api/wishlist", wishlistRoute);

 app.use("/api/cart", cartRoute);

 app.use("/api", bannerRoute);

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Server is running",
  });
});

// ==========================================
// ROUTE NOT FOUND
// ==========================================

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "API endpoint not found",
  });
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  console.error("Unhandled API error:", error);

  const statusCode =
    Number.isInteger(error.statusCode) &&
    error.statusCode >= 400 &&
    error.statusCode <= 599
      ? error.statusCode
      : 500;

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500
        ? "Internal server error"
        : error.message || "Invalid request",
  });
});

// ==========================================
// START SERVER
// ==========================================

const startServer = async () => {
  try {
    await connect_db();

    app.listen(PORT, () => {
      console.log(`Server is running on port - ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);

    process.exit(1);
  }
};

startServer();
