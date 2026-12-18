
import mongoose from "mongoose";

// ==========================================
// DATABASE CONNECTION
// ==========================================

export const connect_db = async () => {
  try {
    const uri = process.env.MONGO_URI;

    // VALIDATE ENVIRONMENT VARIABLE

    if (typeof uri !== "string" || !uri.trim()) {
      throw new Error(
        "MONGO_URI is missing in environment variables",
      );
    }

    // CONNECT TO MONGODB

    await mongoose.connect(uri.trim(), {
      serverSelectionTimeoutMS: 10000,
    });

    console.log("Database is connected successfully");

    return mongoose.connection;
  } catch (error) {
    console.error(
      "Database connection failed:",
      error.message,
    );

    // PREVENT SERVER STARTUP ON DATABASE FAILURE

    throw error;
  }
};
