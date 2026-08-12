import express from "express";
import dotenv from "dotenv";
dotenv.config();
import cors from "cors";
import mongooseConnection from "./databaseConfig.js/dbConnection.js";
import authRoutes from "./routes/authRoutes.js";
import leadRoutes from "./routes/leadRoutes.js";

const app = express();

app.use(express.json());
app.use(cors())

// DATABASE CONNECTION 
await mongooseConnection();

// ROUTES
app.use("/api/auth", authRoutes);
app.use("/api/leads", leadRoutes);

// HEALTH CHECK
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "LeadDesk API is running!",
    version: "1.0.0",
    endpoints: {
      auth: "/api/auth",
      leads: "/api/leads",
    },
  });
});

// 404 HANDLER
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found." });
});

// GLOBAL ERROR HANDLER
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: "Internal server error." });
});

// START SERVER
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`LeadDesk server running on port ${PORT}`);
});
