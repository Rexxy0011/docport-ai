import express from "express";
import cors from "cors";
import multer from "multer";
import "dotenv/config";
import { initFirebaseAdmin } from "./config/firebaseAdmin.js";
import connectCloudinary from "./config/cloudinary.js";
import adminRouter from "./routes/adminRoute.js";
import doctorRouter from "./routes/doctorRoute.js";
import userRouter from "./routes/userRoute.js";
import integrationRouter from "./routes/integrationRoute.js";

const app = express();
const port = process.env.PORT || 4000;

app.set("trust proxy", 1);

try {
  initFirebaseAdmin();
} catch (err) {
  console.error("Firebase Admin init deferred/failed:", err?.message || err);
}
connectCloudinary();

app.use(express.json());

const normalizeOrigin = (url) => String(url || "").trim().replace(/\/+$/, "");

const allowedOrigins = [
  ...(process.env.CORS_ORIGINS || "").split(","),
  process.env.FRONTEND_URL || "",
  process.env.ADMIN_URL || "",
]
  .map(normalizeOrigin)
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (
        allowedOrigins.length === 0 ||
        allowedOrigins.includes(normalizeOrigin(origin))
      ) {
        return cb(null, true);
      }
      return cb(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use("/api/admin", adminRouter);
app.use("/api/doctor", doctorRouter);
app.use("/api/user", userRouter);
app.use("/api/integrations", integrationRouter);

app.get("/", (req, res) => {
  res.send("API WORKING");
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ success: false, message: err.message });
  }
  if (err?.message === "Unsupported file type") {
    return res
      .status(400)
      .json({ success: false, message: "Unsupported file type" });
  }
  if (err?.message === "Not allowed by CORS") {
    return res.status(403).json({ success: false, message: "CORS blocked" });
  }
  console.log(err);
  return res
    .status(500)
    .json({ success: false, message: "Something went wrong" });
});

if (!process.env.VERCEL) {
  app.listen(port, () => console.log("Server Started", port));
}

export default app;
