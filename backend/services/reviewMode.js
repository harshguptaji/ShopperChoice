import mongoose from "mongoose";

// Samples are available only in a deliberately separate test database.
export function dummyReviewEnabled() {
  return (
    ["development", "test"].includes(process.env.NODE_ENV) &&
    process.env.REVIEW_TEST_MODE === "true" &&
    /_review_test$/i.test(mongoose.connection.name || "")
  );
}